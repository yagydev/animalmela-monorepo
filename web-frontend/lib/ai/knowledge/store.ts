import mongoose from 'mongoose';
import dbConnect from '../../dbConnect';
import type { Corpus, KnowledgeDoc } from './corpus';

/**
 * Published knowledge versions (plan ADR-018): sources and chunks with their embeddings, and an
 * `active` pointer that is switched in one write, so publish and rollback are atomic for readers.
 * A chunk's id includes its document's content hash, so a chunk is embedded once and shared by
 * every corpus version that contains it.
 */
export type ActiveVersion = { version: string; previous?: string; publishedAt: Date; embedded: boolean };

export interface KnowledgeStore {
  active(): Promise<ActiveVersion | null>;
  /** Chunk ids from the list that have no stored embedding yet. */
  missingVectors(chunkIds: string[]): Promise<string[]>;
  /** Stored embeddings for these chunks (chunks without one are left out). */
  vectorsOf(chunkIds: string[]): Promise<Map<string, number[]>>;
  publish(corpus: Corpus, vectors: Map<string, number[]>, embedded: boolean): Promise<ActiveVersion>;
  /** Makes the previous version active again. Null when there is none. */
  rollback(): Promise<ActiveVersion | null>;
  vectorSearch(vector: number[], version: string, limit: number): Promise<{ chunkId: string; score: number }[]>;
}

/** Name of the Atlas Vector Search index on ai_knowledge_chunks (see docs/KISAANMELA-AI-FOUNDATION.md). */
export const VECTOR_INDEX = 'ai_knowledge_vector';

type ChunkDoc = {
  _id: string;
  docId: string;
  docVersion: string;
  heading: string;
  text: string;
  versions: string[];
  embedding?: number[];
};
type SourceDoc = Omit<KnowledgeDoc, 'sections'> & { _id: string; docVersion: string; versions: string[] };
type MetaDoc = { _id: 'active' } & ActiveVersion;

async function db() {
  await dbConnect();
  const d = mongoose.connection.db!;
  return {
    chunks: d.collection<ChunkDoc>('ai_knowledge_chunks'),
    sources: d.collection<SourceDoc>('ai_knowledge_sources'),
    meta: d.collection<MetaDoc>('ai_knowledge_meta'),
  };
}

export const mongoKnowledgeStore: KnowledgeStore = {
  async active() {
    const { meta } = await db();
    const doc = await meta.findOne({ _id: 'active' });
    return doc ? { version: doc.version, previous: doc.previous, publishedAt: doc.publishedAt, embedded: doc.embedded } : null;
  },
  async missingVectors(chunkIds) {
    const { chunks } = await db();
    const have = await chunks
      .find({ _id: { $in: chunkIds }, embedding: { $exists: true } }, { projection: { _id: 1 } })
      .toArray();
    const set = new Set(have.map((c) => c._id));
    return chunkIds.filter((id) => !set.has(id));
  },
  async vectorsOf(chunkIds) {
    const { chunks } = await db();
    const rows = await chunks
      .find({ _id: { $in: chunkIds }, embedding: { $exists: true } }, { projection: { embedding: 1 } })
      .toArray();
    return new Map(rows.map((r) => [r._id, r.embedding!]));
  },
  async publish(corpus, vectors, embedded) {
    const { chunks, sources, meta } = await db();
    const docVersions = new Map(corpus.chunks.map((c) => [c.docId, c.docVersion]));
    if (corpus.chunks.length)
      await chunks.bulkWrite(
        corpus.chunks.map((c) => ({
          updateOne: {
            filter: { _id: c.chunkId },
            update: {
              $set: { docId: c.docId, docVersion: c.docVersion, heading: c.heading, text: c.text, ...(vectors.has(c.chunkId) ? { embedding: vectors.get(c.chunkId) } : {}) },
              $addToSet: { versions: corpus.version },
            },
            upsert: true,
          },
        })),
      );
    if (corpus.docs.length)
      await sources.bulkWrite(
        corpus.docs.map((d) => {
          const { sections: _sections, ...meta } = d;
          const docVersion = docVersions.get(d.docId)!;
          return {
            updateOne: {
              filter: { _id: d.docId + '@' + docVersion },
              update: { $set: { ...meta, docVersion }, $addToSet: { versions: corpus.version } },
              upsert: true,
            },
          };
        }),
      );
    const current = await meta.findOne({ _id: 'active' });
    const next: ActiveVersion = {
      version: corpus.version,
      previous: current && current.version !== corpus.version ? current.version : current?.previous,
      publishedAt: new Date(),
      embedded,
    };
    await meta.updateOne({ _id: 'active' }, { $set: next }, { upsert: true });
    return next;
  },
  async rollback() {
    const { meta } = await db();
    const current = await meta.findOne({ _id: 'active' });
    if (!current?.previous) return null;
    const next: ActiveVersion = { version: current.previous, previous: current.version, publishedAt: new Date(), embedded: current.embedded };
    await meta.updateOne({ _id: 'active', version: current.version }, { $set: next });
    return next;
  },
  async vectorSearch(vector, version, limit) {
    const { chunks } = await db();
    const rows = await chunks
      .aggregate<{ _id: string; score: number }>([
        {
          $vectorSearch: {
            index: VECTOR_INDEX,
            path: 'embedding',
            queryVector: vector,
            numCandidates: limit * 10,
            limit,
            filter: { versions: version },
          },
        },
        { $project: { _id: 1, score: { $meta: 'vectorSearchScore' } } },
      ])
      .toArray();
    return rows.map((r) => ({ chunkId: r._id, score: r.score }));
  },
};

/** Same behaviour in memory, with cosine similarity, for tests. */
export function memoryKnowledgeStore() {
  const chunks = new Map<string, { versions: Set<string>; embedding?: number[] }>();
  let meta: ActiveVersion | null = null;
  const cosine = (a: number[], b: number[]) => {
    let dot = 0, na = 0, nb = 0;
    for (let i = 0; i < a.length; i++) {
      dot += a[i] * b[i];
      na += a[i] * a[i];
      nb += b[i] * b[i];
    }
    return dot / (Math.sqrt(na * nb) || 1);
  };
  const store: KnowledgeStore & { chunks: typeof chunks } = {
    chunks,
    async active() {
      return meta;
    },
    async missingVectors(ids) {
      return ids.filter((id) => !chunks.get(id)?.embedding);
    },
    async vectorsOf(ids) {
      return new Map(ids.flatMap((id) => (chunks.get(id)?.embedding ? [[id, chunks.get(id)!.embedding!] as [string, number[]]] : [])));
    },
    async publish(corpus, vectors, embedded) {
      for (const c of corpus.chunks) {
        const row = chunks.get(c.chunkId) ?? { versions: new Set<string>() };
        row.versions.add(corpus.version);
        if (vectors.has(c.chunkId)) row.embedding = vectors.get(c.chunkId);
        chunks.set(c.chunkId, row);
      }
      meta = {
        version: corpus.version,
        previous: meta && meta.version !== corpus.version ? meta.version : meta?.previous,
        publishedAt: new Date(),
        embedded,
      };
      return meta;
    },
    async rollback() {
      if (!meta?.previous) return null;
      meta = { ...meta, version: meta.previous, previous: meta.version, publishedAt: new Date() };
      return meta;
    },
    async vectorSearch(vector, version, limit) {
      return Array.from(chunks.entries())
        .filter(([, c]) => c.embedding && c.versions.has(version))
        .map(([chunkId, c]) => ({ chunkId, score: cosine(vector, c.embedding!) }))
        .sort((a, b) => b.score - a.score)
        .slice(0, limit);
    },
  };
  return store;
}
