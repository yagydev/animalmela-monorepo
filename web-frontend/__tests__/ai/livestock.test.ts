import { buildCorpus, livestockGuideDocs, schemeDocs } from '../../lib/ai/knowledge/corpus';
import { isLivestockCare, livestockFacts, speciesIn } from '../../lib/ai/livestock';
import { draft, livestockGuide, type LivestockGuide } from '../../lib/editorial';

// SYNTHETIC TEST FIXTURE, not real veterinary advice.
const guide: LivestockGuide = {
  kind: 'livestock',
  title: 'Buffalo care in Haryana (fixture)',
  slug: 'buffalo-care-haryana',
  species: 'buffalo',
  region: 'Haryana',
  veterinarian: 'Dr Fixture',
  credentials: 'MVSc (fixture)',
  source: 'https://example.gov.in/fixture/buffalo',
  checkedOn: '2026-12-01',
  publishedAt: '2026-12-02T00:00:00.000Z',
  expiresAt: '2027-12-01T00:00:00.000Z',
  description: 'Fixture overview of buffalo care.',
  feeding: 'Fixture: give the buffalo green and dry fodder with clean water.',
  housing: 'Fixture: a dry shed with shade.',
  hygiene: 'Fixture: clean the udder before milking.',
  health: 'Fixture: follow the vaccination schedule your veterinarian gives.',
  seasonal: 'Fixture: in summer let the buffalo wallow.',
};

test('a livestock care guide needs a species, a named veterinarian and every section', () => {
  expect(livestockGuide.safeParse(guide).success).toBe(true);
  expect(draft.safeParse(guide).success).toBe(true);
  expect(livestockGuide.safeParse({ ...guide, veterinarian: '' }).success).toBe(false);
  expect(livestockGuide.safeParse({ ...guide, species: 'camel' }).success).toBe(false);
  expect(livestockGuide.safeParse({ ...guide, source: 'http://example.com' }).success).toBe(false);
});

test('published guides enter the knowledge base with species, region, reviewer and page', () => {
  const [doc] = livestockGuideDocs([guide]);
  expect(doc).toMatchObject({
    domain: 'livestock-guide',
    species: 'buffalo',
    region: 'Haryana',
    href: '/livestock-care/buffalo-care-haryana',
    reviewedBy: 'Dr Fixture, MVSc (fixture)',
  });
  const corpus = buildCorpus([doc]);
  expect(corpus.rejected).toEqual([]);
  expect(corpus.chunks.map((c) => c.heading)).toEqual(
    expect.arrayContaining(['Feeding and water', 'Seasonal care', 'Overview · Haryana']),
  );
});

test.each([
  ['How should I feed my cow in winter?', 'cow'],
  ['भैंस को गर्मी में कैसे रखें', 'buffalo'],
  ['ਮੱਝ ਨੂੰ ਸਰਦੀ ਵਿੱਚ ਕੀ ਚਾਰਾ ਦੇਈਏ', 'buffalo'],
  ['bakri ki dekhbhal sardi mein, chara', 'goat'],
  ['poultry shed cleaning', 'poultry'],
])('%s is a care question about %s', (q, species) => {
  expect(isLivestockCare(q)).toBe(true);
  expect(speciesIn(q)).toBe(species);
});

test('urgent signs, buying, prices and crops are not care questions', () => {
  for (const q of [
    'My buffalo has severe breathing difficulty',
    'my cow cannot stand',
    'buy a murrah buffalo in Karnal',
    'buffalo price in Haryana mandi',
    'wheat sowing time in Punjab',
    'water for my wheat crop',
  ])
    expect([q, isLivestockCare(q)]).toEqual([q, false]);
});

test('only guides for the species asked about; none means a free referral', () => {
  const corpus = buildCorpus([...schemeDocs(new Date()), ...livestockGuideDocs([guide])]);
  const facts = livestockFacts('summer care for my buffalo, wallow and water', corpus, 'HR', 'en');
  expect(facts[0].matched).toBe(true);
  expect(facts[0].text).toMatch(/wallow/);
  expect(facts[0].text).toMatch(/does not diagnose or prescribe/);
  const cow = livestockFacts('summer care for my cow', corpus, 'HR', 'en');
  expect(cow).toHaveLength(1);
  expect(cow[0]).toMatchObject({ matched: false, href: '/marketplace/livestock/support' });
  expect(cow[0].text).toMatch(/No veterinarian-reviewed guide/);
});

test('a guide for another region says so', () => {
  const corpus = buildCorpus([...schemeDocs(new Date()), ...livestockGuideDocs([guide])]);
  const [fact] = livestockFacts('buffalo summer care wallow', corpus, 'PB', 'en');
  expect(fact.text).toMatch(/written for Haryana, not Punjab/);
});
