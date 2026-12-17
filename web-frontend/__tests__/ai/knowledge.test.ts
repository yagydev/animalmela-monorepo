import { admit, buildCorpus, calendarDocs, cropGuideDocs, schemeDocs, type KnowledgeDoc } from '../../lib/ai/knowledge/corpus';
import { GOLDEN, HELD_OUT, OFF_TOPIC, RECALL_TARGET } from '../../lib/ai/knowledge/golden';
import { lexicalSearch } from '../../lib/ai/knowledge/lexical';
import { evaluate, publishCorpus } from '../../lib/ai/knowledge/publish';
import { evidence, hybridSearch } from '../../lib/ai/knowledge/search';
import { memoryKnowledgeStore } from '../../lib/ai/knowledge/store';
import type { Embedder } from '../../src/modules/ai/contracts';

const NOW = new Date('2026-12-17T06:00:00Z');
const corpus = () => buildCorpus([...schemeDocs(NOW), ...calendarDocs()]);
const doc = (over: Partial<KnowledgeDoc> = {}): KnowledgeDoc => ({
  docId: 'test:doc',
  domain: 'scheme',
  title: 'Test',
  href: '/x',
  source: 'https://example.gov.in/',
  rights: 'site',
  reviewedBy: 'team',
  checkedOn: '2026-12-01',
  sections: [{ heading: 'A', text: 'Alpha text.' }],
  ...over,
});

describe('corpus', () => {
  test('only content with rights, an https source, a reviewer and a date or edition is admitted', () => {
    expect(admit(doc())).toBeUndefined();
    expect(admit(doc({ rights: '' }))).toBe('no rights statement');
    expect(admit(doc({ source: 'http://example.com' }))).toBe('no https source');
    expect(admit(doc({ reviewedBy: '' }))).toBe('no reviewer');
    expect(admit(doc({ checkedOn: undefined }))).toBe('no review date or edition');
    expect(admit(doc({ checkedOn: undefined, edition: '2024–25' }))).toBeUndefined();
    const c = buildCorpus([doc(), doc(), doc({ docId: 'test:bad', rights: '' })]);
    expect(c.docs).toHaveLength(1);
    expect(c.rejected).toEqual(['test:doc: duplicate', 'test:bad: no rights statement']);
  });

  test('scheme guides past their review date are left out', () => {
    expect(schemeDocs(NOW).length).toBeGreaterThan(5);
    expect(schemeDocs(new Date('2028-01-01'))).toEqual([]);
  });

  test('chunk ids and the corpus version change only when content changes; long sections are split', () => {
    const a = buildCorpus([doc()]);
    expect(buildCorpus([doc()])).toEqual(a);
    const b = buildCorpus([doc({ sections: [{ heading: 'A', text: 'Changed.' }] })]);
    expect(b.version).not.toBe(a.version);
    expect(b.chunks[0].chunkId).not.toBe(a.chunks[0].chunkId);
    const long = Array.from({ length: 200 }, (_, i) => 'Line ' + i + ' of a long reviewed section.').join('\n');
    const parts = buildCorpus([doc({ sections: [{ heading: 'Long', text: long }] })]).chunks;
    expect(parts.length).toBeGreaterThan(1);
    expect(parts.every((p) => p.text.length <= 3100)).toBe(true);
  });

  test('published crop guides keep the agronomist as reviewer', () => {
    const section = 'Reviewed text.';
    const [g] = cropGuideDocs([
      {
        kind: 'crop', slug: 'wheat', title: 'Wheat in Punjab', source: 'https://pau.edu/', checkedOn: '2026-11-01',
        expiresAt: '2027-11-01T00:00:00.000Z', publishedAt: '2026-11-02T00:00:00.000Z', region: 'Punjab',
        agronomist: 'Dr. A', credentials: 'PhD Agronomy', description: section, climate: section, varieties: section,
        sowing: section, water: section, health: section, harvest: section, economics: section,
      },
    ]);
    expect(g).toMatchObject({ docId: 'crop-guide:wheat', reviewedBy: 'Dr. A, PhD Agronomy', crop: 'wheat' });
    expect(admit(g)).toBeUndefined();
  });
});

describe('retrieval on labelled questions (AC-22, AC-23)', () => {
  const top5 = (q: string) => Array.from(new Set(lexicalSearch(corpus(), q, 50).map((h) => h.doc.docId))).slice(0, 5);
  test(`Recall@5 ≥ ${RECALL_TARGET} on the calibration set and every off-topic question abstains`, () => {
    const e = evaluate(corpus());
    expect(e.cases).toBe(GOLDEN.length);
    expect(e.recall).toBeGreaterThanOrEqual(RECALL_TARGET);
    expect(e.leaks).toEqual([]);
    for (const q of OFF_TOPIC) expect(lexicalSearch(corpus(), q)).toEqual([]);
  });
  test('held-out questions (not tuned against) stay at or above the target', () => {
    const found = HELD_OUT.filter((g) => top5(g.q).includes(g.doc)).length;
    expect(found / HELD_OUT.length).toBeGreaterThanOrEqual(RECALL_TARGET);
  });
  test('evidence cites the page, source and review date or edition of each document', () => {
    const [scheme] = evidence(lexicalSearch(corpus(), 'documents for crop insurance'));
    expect(scheme).toMatchObject({ href: '/schemes/pmfby', checked: '2026-12-16', matched: true });
    expect(scheme.source).toMatch(/^https:/);
    expect(scheme.label).toMatch(/Documents/);
    const [cal] = evidence(lexicalSearch(corpus(), 'When should I sow wheat in Punjab?'));
    expect(cal).toMatchObject({ href: '/crops/wheat', checked: 'Edition 2024–25' });
    expect(cal.text).toMatch(/Punjab/);
  });
});

// Fake embeddings: one dimension per concept, so similarity is predictable.
const CONCEPTS = [/organic|जैविक|cluster/i, /insurance|बीमा/i, /wheat|गेहूँ/i, /solar|सोलर/i];
const fakeEmbedder = (): Embedder & { calls: number; texts: number } => {
  const e = {
    calls: 0,
    texts: 0,
    async embed(texts: string[]) {
      e.calls++;
      e.texts += texts.length;
      return {
        vectors: texts.map((t) => CONCEPTS.map((c) => (c.test(t) ? 1 : 0))),
        tokens: texts.length * 10,
      };
    },
  };
  return e;
};

describe('hybrid search and publishing (ADR-018)', () => {
  test('vector search finds what keywords miss, fused with keyword ranks', async () => {
    const c = corpus();
    const q = 'रसायन मुक्त जैविक उपज'; // "chemical-free organic produce": no keyword match
    expect(lexicalSearch(c, q)).toEqual([]);
    const store = memoryKnowledgeStore();
    const embedder = fakeEmbedder();
    const report = await publishCorpus(c, store, embedder);
    expect(report.refused).toBeUndefined();
    const { hits, tokens, usedVector } = await hybridSearch(c, q, { store, embedder });
    expect(usedVector).toBe(true);
    expect(hits[0].doc.docId).toBe('scheme:pkvy');
    expect(tokens).toBe(10);
  });

  test('without published embeddings, or when vector search fails, keyword results are used', async () => {
    const c = corpus();
    const store = memoryKnowledgeStore();
    const embedder = fakeEmbedder();
    expect((await hybridSearch(c, 'solar pump subsidy', { store, embedder })).usedVector).toBe(false);
    await publishCorpus(c, store, embedder);
    store.vectorSearch = async () => {
      throw Error('index missing');
    };
    const r = await hybridSearch(c, 'solar pump subsidy', { store, embedder });
    expect(r.hits[0].doc.docId).toBe('scheme:pm-kusum');
  });

  test('a corpus below the recall target is refused and the active version stays', async () => {
    const store = memoryKnowledgeStore();
    const good = corpus();
    await publishCorpus(good, store);
    // Keep only the calendars: scheme questions can no longer be answered.
    const bad = buildCorpus(calendarDocs().map((d) => ({ ...d, sections: [{ heading: 'x', text: 'nothing useful' }] })));
    const report = await publishCorpus(bad, store);
    expect(report.refused).toMatch(/below target/);
    expect((await store.active())!.version).toBe(good.version);
  });

  test('publish is versioned: only new chunks are embedded, and rollback restores the previous version', async () => {
    const store = memoryKnowledgeStore();
    const embedder = fakeEmbedder();
    const v1 = corpus();
    const first = await publishCorpus(v1, store, embedder);
    expect(first.embeddedChunks).toBe(v1.chunks.length);
    const v2 = buildCorpus([...schemeDocs(NOW), ...calendarDocs(), doc({ docId: 'test:new' })]);
    const second = await publishCorpus(v2, store, embedder);
    expect(second.embeddedChunks).toBe(1);
    expect(second.active).toMatchObject({ version: v2.version, previous: v1.version, embedded: true });
    expect(await store.rollback()).toMatchObject({ version: v1.version, previous: v2.version });
  });

  test('embeddings that retrieve badly are refused before they go live', async () => {
    const store = memoryKnowledgeStore();
    // Every text gets the same vector, so every off-topic question "matches" everything.
    const constant: Embedder = { embed: async (t) => ({ vectors: t.map(() => [1, 0, 0]), tokens: 0 }) };
    const report = await publishCorpus(corpus(), store, constant);
    expect(report.refused).toMatch(/Hybrid retrieval/);
    expect(report.vector!.leaks.length).toBeGreaterThan(0);
    expect(await store.active()).toBeNull();
  });
});
