import { breedGuides, listingsFor } from '../lib/livestock/breedGuides';

test.each(breedGuides)('$id has localized buyer questions, a source and a matching search', (b) => {
  for (const labels of [b.name, b.traits, b.question]) {
    expect(labels).toHaveLength(3);
    expect(labels.every((text) => text.trim().length > 0)).toBe(true);
  }
  expect(new URL(b.source).protocol).toBe('https:');
  const url = new URL(listingsFor(b), 'https://www.kisaanmela.com');
  expect(url.pathname).toBe('/marketplace/livestock');
  expect(url.searchParams.get('animalType')).toBe(b.id === 'murrah' ? 'buffalo' : 'cow');
  expect(url.searchParams.get('breed')?.toLowerCase()).toBe(b.id);
});
