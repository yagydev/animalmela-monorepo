import { z } from 'zod';

const resource = '9ef84268-d588-465a-a308-a864a43d0070';
export const source = 'https://data.gov.in/apis/' + resource;
const field = z
  .string()
  .trim()
  .min(1)
  .max(100);
const price = z.coerce
  .number()
  .positive()
  .finite()
  .max(1e8);
const record = z.object({
  state: field,
  district: field,
  market: field,
  commodity: field,
  variety: field,
  grade: field.optional(),
  min_price: price,
  max_price: price,
  modal_price: price,
  arrival_date: z.string().regex(/^\d{2}\/\d{2}\/\d{4}$/)
});
export function marketRows(data: unknown, today: string) {
  if (!Array.isArray(data)) throw Error('Invalid feed');
  const rows = data.flatMap(item => {
    const result = record.safeParse(item);
    if (!result.success) return [];
    const r = result.data;
    const date = r.arrival_date
      .split('/')
      .reverse()
      .join('-');
    const d = new Date(date);
    if (
      !Number.isFinite(d.getTime()) ||
      d.toISOString().slice(0, 10) !== date ||
      date > today ||
      r.min_price > r.modal_price ||
      r.modal_price > r.max_price
    )
      return [];
    return [{ ...r, date }];
  });
  if (data.length && !rows.length) throw Error('No valid records');
  return rows.sort((a, b) => b.date.localeCompare(a.date) || b.modal_price - a.modal_price);
}
export async function getPrices(filters: Record<string, string>, today: string) {
  const key = process.env.DATA_GOV_IN_API_KEY;
  if (!key) return null;
  const url = new URL('https://api.data.gov.in/resource/' + resource);
  url.search = new URLSearchParams({ 'api-key': key, format: 'json', limit: '100' }).toString();
  for (const k of ['commodity', 'state', 'district', 'market'])
    if (filters[k]) url.searchParams.set('filters[' + k + ']', filters[k]);
  try {
    const response = await fetch(url, { cache: 'no-store', signal: AbortSignal.timeout(8000) });
    if (!response.ok) return null;
    return marketRows((await response.json()).records, today);
  } catch {
    return null;
  }
}
