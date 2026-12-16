import { hospitalSearch, tasks } from '../lib/livestock/support';
test.each(['  ', '!!!', 'a'.repeat(81)])('rejects unusable search %s', (area) => {
  expect(hospitalSearch(area)).toBeNull();
});
test.each(['पटना', 'ਲੁਧਿਆਣਾ', '141001', 'A & B?x=1'])('encodes %s as a single search term', (area) => {
  const url = new URL(hospitalSearch(' ' + area + ' ')!);
  expect(url.origin).toBe('https://www.google.com');
  expect(Array.from(url.searchParams.keys())).toEqual(['api', 'query']);
  expect(url.searchParams.get('query')).toBe('Government veterinary hospital, ' + area + ', India');
});
test('both insurance checklists include three languages', () => {
  for (const list of Object.values(tasks)) {
    expect(list.length).toBeGreaterThan(0);
    for (const row of list) expect(row.filter(Boolean)).toHaveLength(3);
  }
});
