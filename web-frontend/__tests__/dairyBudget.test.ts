import { dairyBudget } from '../lib/livestock/dairyBudget';

const budget = { days: '30', salesDays: '25', litres: '10', price: '40', feed: '200', other: '1000' };
test('counts every feed day and deducts monthly costs once', () => {
  expect(dairyBudget(budget)).toEqual({
    litres: 250,
    revenue: 10000,
    feed: 6000,
    costs: 7000,
    balance: 3000,
    breakEven: 28,
  });
});
test('shows losses without a break-even price when no milk sells', () => {
  expect(dairyBudget({ ...budget, salesDays: '0' })).toMatchObject({ balance: -7000, breakEven: null });
});
test('calculates paise and rounds the break-even rate up', () => {
  expect(
    dairyBudget({ ...budget, litres: '1.50', price: '40.25', salesDays: '2', feed: '0', other: '100' }),
  ).toMatchObject({ balance: 20.75, breakEven: 33.34 });
});
test.each([
  { days: '27' },
  { salesDays: '31' },
  { salesDays: '2.5' },
  { litres: '-1' },
  { price: 'NaN' },
  { feed: '1.123' },
  { other: '' },
])('rejects invalid inputs %j', (change) => {
  expect(dairyBudget({ ...budget, ...change })).toBeNull();
});
