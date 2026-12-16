export const limits = {
  days: 31,
  salesDays: 31,
  litres: 100000,
  price: 10000,
  feed: 10000000,
  other: 100000000,
};
export type Budget = Record<keyof typeof limits, string>;

// Whole-herd inputs. Convert decimals to hundredths before multiplication.
export function dairyBudget(input: Budget) {
  for (const key of Object.keys(limits) as (keyof Budget)[]) {
    const whole = key === 'days' || key === 'salesDays';
    if (!(whole ? /^\d+$/ : /^\d+(\.\d{1,2})?$/).test(input[key]) || Number(input[key]) > limits[key])
      return null;
  }
  const days = Number(input.days),
    salesDays = Number(input.salesDays);
  if (days < 28 || salesDays > days) return null;
  const hundredths = (value: string) => Math.round(Number(value) * 100);
  const volume = hundredths(input.litres) * salesDays;
  const revenue = Math.round((volume * hundredths(input.price)) / 100);
  const feed = hundredths(input.feed) * days;
  const costs = feed + hundredths(input.other);
  return {
    litres: volume / 100,
    revenue: revenue / 100,
    feed: feed / 100,
    costs: costs / 100,
    balance: (revenue - costs) / 100,
    breakEven: volume ? Math.ceil((costs * 100) / volume) / 100 : null,
  };
}
