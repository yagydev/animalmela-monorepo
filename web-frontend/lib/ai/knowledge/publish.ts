import type { Embedder } from '../../../src/modules/ai/contracts';
import type { Corpus } from './corpus';
import { GOLDEN, OFF_TOPIC, RECALL_TARGET } from './golden';
import { lexicalSearch } from './lexical';
import { VECTOR_MIN } from './search';
import type { ActiveVersion, KnowledgeStore } from './store';

export type Evaluation = { recall: number; cases: number; misses: string[]; leaks: string[] };

/** Recall@5 over the labelled questions whose document is in this corpus, and off-topic leaks. */
export function evaluate(corpus: Corpus, search = (q: string) => lexicalSearch(corpus, q, 50).map((h) => h.doc.docId)): Evaluation {
  const present = new Set(corpus.docs.map((d) => d.docId));
  const cases = GOLDEN.filter((g) => present.has(g.doc));
  const misses = cases.filter((g) => !Array.from(new Set(search(g.q))).slice(0, 5).includes(g.doc)).map((g) => g.q);
  const leaks = OFF_TOPIC.filter((q) => search(q).length > 0);
  return { recall: cases.length ? (cases.length - misses.length) / cases.length : 0, cases: cases.length, misses, leaks };
}

export type PublishReport = {
  version: string;
  docs: number;
  chunks: number;
  rejected: string[];
  keyword: Evaluation;
  vector?: Evaluation;
  embeddedChunks: number;
  embeddingTokens: number;
  active?: ActiveVersion;
  refused?: string;
};

/**
 * Publishes a corpus version after evaluation (plan ADR-018: evaluate, then promote atomically).
 * With an embedder (a paid call), missing chunk embeddings are created first and vector retrieval is
 * evaluated too. The version is refused if recall is below RECALL_TARGET or an off-topic question
 * returns results; the active version is then left as it was.
 */
export async function publishCorpus(corpus: Corpus, store: KnowledgeStore, embedder?: Embedder): Promise<PublishReport> {
  const keyword = evaluate(corpus);
  const report: PublishReport = {
    version: corpus.version,
    docs: corpus.docs.length,
    chunks: corpus.chunks.length,
    rejected: corpus.rejected,
    keyword,
    embeddedChunks: 0,
    embeddingTokens: 0,
  };
  if (keyword.recall < RECALL_TARGET || keyword.leaks.length)
    return { ...report, refused: 'Keyword retrieval below target or off-topic leak' };

  const vectors = new Map<string, number[]>();
  if (embedder) {
    const missing = new Set(await store.missingVectors(corpus.chunks.map((c) => c.chunkId)));
    const todo = corpus.chunks.filter((c) => missing.has(c.chunkId));
    const docs = new Map(corpus.docs.map((d) => [d.docId, d]));
    if (todo.length) {
      const { vectors: made, tokens } = await embedder.embed(
        todo.map((c) => [docs.get(c.docId)!.title, c.heading, c.text].join('\n')),
      );
      todo.forEach((c, i) => vectors.set(c.chunkId, made[i]));
      report.embeddedChunks = todo.length;
      report.embeddingTokens += tokens;
    }
    // Score what visitors get: keyword and vector ranks fused, on the same questions. Off-topic
    // questions must still return nothing, which tests VECTOR_MIN against this embedding model.
    const questions = Array.from(new Set([...GOLDEN.map((g) => g.q), ...OFF_TOPIC]));
    const { vectors: qv, tokens } = await embedder.embed(questions);
    report.embeddingTokens += tokens;
    const qVec = new Map(questions.map((q, i) => [q, qv[i]]));
    const stored = await storedVectors(store, corpus, vectors);
    report.vector = evaluate(corpus, (q) => fuse(lexicalSearch(corpus, q, 10).map((h) => h.doc.docId), rank(qVec.get(q)!, stored).map((r) => r.docId)));
    if (report.vector.recall < RECALL_TARGET || report.vector.leaks.length)
      return { ...report, refused: 'Hybrid retrieval below target or off-topic leak: check VECTOR_MIN and the model' };
  }
  report.active = await store.publish(corpus, vectors, !!embedder);
  return report;
}

async function storedVectors(store: KnowledgeStore, corpus: Corpus, fresh: Map<string, number[]>) {
  // Chunks embedded in an earlier publish are already stored; fresh ones are not yet.
  const old = await store.vectorsOf(corpus.chunks.filter((c) => !fresh.has(c.chunkId)).map((c) => c.chunkId));
  return corpus.chunks.flatMap((c) => {
    const vector = fresh.get(c.chunkId) ?? old.get(c.chunkId);
    return vector ? [{ docId: c.docId, vector }] : [];
  });
}
/** Reciprocal rank fusion of two ranked lists of document ids. */
function fuse(a: string[], b: string[]) {
  const score = new Map<string, number>();
  for (const list of [a, b]) list.forEach((id, i) => score.set(id, (score.get(id) ?? 0) + 1 / (61 + i)));
  return Array.from(score.entries()).sort((x, y) => y[1] - x[1]).map(([id]) => id);
}
function rank(q: number[], rows: { docId: string; vector: number[] }[]) {
  const cos = (a: number[], b: number[]) => {
    let dot = 0, na = 0, nb = 0;
    for (let i = 0; i < a.length; i++) {
      dot += a[i] * b[i];
      na += a[i] * a[i];
      nb += b[i] * b[i];
    }
    return dot / (Math.sqrt(na * nb) || 1);
  };
  return rows
    .map((r) => ({ docId: r.docId, score: cos(q, r.vector) }))
    .filter((r) => r.score >= VECTOR_MIN)
    .sort((a, b) => b.score - a.score)
    .slice(0, 10);
}
