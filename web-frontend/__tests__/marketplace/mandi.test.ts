import { marketRows } from '../../lib/mandi';
const price = {
  commodity: 'Wheat',
  state: 'UP',
  market: 'Mathura',
  district: 'Mathura',
  variety: 'Local',
  min_price: '2100',
  modal_price: '2300',
  max_price: '2400',
  arrival_date: '15/12/2026'
};
test('retains arrival dates and excludes future, impossible and inconsistent prices', () => {
  const rows = marketRows(
    [
      price,
      { ...price, arrival_date: '16/12/2026' },
      { ...price, arrival_date: '17/12/2026' },
      { ...price, arrival_date: '31/11/2026' },
      { ...price, min_price: '2500' }
    ],
    '2026-12-16'
  );
  expect(rows.map(r => r.date)).toEqual(['2026-12-16', '2026-12-15']);
  expect(rows[0].modal_price).toBe(2300);
  expect(() => marketRows([{}], '2026-12-16')).toThrow();
  expect(marketRows([], '2026-12-16')).toEqual([]);
});
