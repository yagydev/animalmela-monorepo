import type { Embedder } from '../../../src/modules/ai/contracts';
import type { Reply } from '../../kisaan/respond';
import type { Corpus } from './corpus';
import { lexicalSearch, type Hit } from './lexical';
import type { KnowledgeStore } from './store';

/**
 * Hybrid retrieval (plan 07-RAG-Architecture): keyword search always, vector search when switched
 * on and the active published version has embeddings. Ranks are fused with reciprocal rank fusion.
 * Returns nothing (abstains) when neither finds enough evidence.
 */

/**
 * Vector-only results below this similarity are dropped. Uncalibrated until embeddings exist:
 * publishing with embeddings re-runs the labelled questions through hybrid search (see publish.ts).
 */
export const VECTOR_MIN = 0.45;
const RRF_K = 60;
/**
 * Keyword hits scoring under this share of the best one are dropped before fusion: on the labelled
 * questions the right document always ranked first, and unrelated second documents mostly scored
 * under 0.6 of it. Keeps loosely related guides out of the answer and its sources.
 */
export const RELATIVE_MIN = 0.6;

export type Vector = { store: KnowledgeStore; embedder: Embedder };

export async function hybridSearch(
  corpus: Corpus,
  q: string,
  vector?: Vector,
  limit = 5,
  signal?: AbortSignal,
): Promise<{ hits: Hit[]; tokens: number; usedVector: boolean }> {
  const all = lexicalSearch(corpus, q, 10);
  const lexical = all.filter((h) => h.score >= RELATIVE_MIN * all[0]?.score);
  let vectorHits: Hit[] = [];
  let tokens = 0;
  let usedVector = false;
  if (vector) {
    try {
      const active = await vector.store.active();
      if (active?.embedded) {
        const { vectors, tokens: used } = await vector.embedder.embed([q], signal);
        tokens += used;
        const byId = new Map(corpus.chunks.map((c) => [c.chunkId, c]));
        const docs = new Map(corpus.docs.map((d) => [d.docId, d]));
        // Only chunks that are also in the current corpus: expired or changed content never comes back.
        vectorHits = (await vector.store.vectorSearch(vectors[0], active.version, 10))
          .filter((r) => r.score >= VECTOR_MIN && byId.has(r.chunkId))
          .map((r) => {
            const chunk = byId.get(r.chunkId)!;
            return { chunk, doc: docs.get(chunk.docId)!, score: r.score };
          });
        usedVector = true;
      }
    } catch {
      if (signal?.aborted) throw Error('aborted');
      /* Vector search unavailable: keyword results only. */
    }
  }
  const fused = new Map<string, Hit & { rrf: number }>();
  for (const list of [lexical, vectorHits])
    list.forEach((h, rank) => {
      const prev = fused.get(h.chunk.chunkId);
      const rrf = 1 / (RRF_K + rank + 1);
      if (prev) prev.rrf += rrf;
      else fused.set(h.chunk.chunkId, { ...h, rrf });
    });
  const hits = Array.from(fused.values())
    .sort((a, b) => b.rrf - a.rrf)
    .slice(0, limit)
    .map(({ rrf: _rrf, ...h }) => h);
  return { hits, tokens, usedVector };
}

/**
 * Evidence for the answer: up to 3 documents, at most 2 sections each, in rank order.
 * Each becomes a reply with its page, source, and review date or edition, so every fact is cited.
 */
export function evidence(hits: Hit[], maxDocs = 3): Reply[] {
  const groups = new Map<string, Hit[]>();
  for (const h of hits) {
    const g = groups.get(h.doc.docId) ?? [];
    if (g.length < 2) g.push(h);
    groups.set(h.doc.docId, g);
  }
  return Array.from(groups.values())
    .slice(0, maxDocs)
    .map((group) => {
      const doc = group[0].doc;
      return {
        label: doc.title + ' · ' + group.map((h) => h.chunk.heading).join(', '),
        href: doc.href,
        source: doc.source,
        checked: doc.checkedOn ?? (doc.edition ? 'Edition ' + doc.edition : undefined),
        matched: true,
        text: group.map((h) => h.chunk.heading + ': ' + h.chunk.text).join('\n'),
      };
    });
}
