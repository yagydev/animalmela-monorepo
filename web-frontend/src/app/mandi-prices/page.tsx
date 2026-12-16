import { countEvent } from '@/lib/usage';
import { Tracker, Watchlist } from './Tracking';
import { recordReports, seriesId, windowStart } from '@/lib/mandiStore';
import { benchmark, getPrices, indiaDay, mspSource, source } from '@/lib/mandi';

export const metadata = {
  title: 'Compare daily mandi prices | Kisaan Mela',
  alternates: { canonical: '/mandi-prices' }
};
export default async function Prices({
  searchParams
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const query = await searchParams;
  function read(key: string) {
    const v = query[key];
    return typeof v === 'string' ? v.trim().slice(0, 80) : '';
  }
  const today = indiaDay();
  const fields = ['commodity', 'state', 'district', 'market'];
  const filters = Object.fromEntries(fields.map(k => [k, read(k)]));
  const rows = filters.commodity ? await getPrices(filters, today) : undefined;
  let stored = true;
  if (rows?.length) {
    try { await recordReports(rows); }
    catch { stored = false; }
  }
  if (filters.commodity) await countEvent('mandiSearch');
  const msp = benchmark(filters.commodity);
  const qty = Number(read('quantity')),
    costs = Number(read('costs')),
    target = Number(read('target'));
  const money = (n: number) =>
    n.toLocaleString('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 2 });
  return (
    <main className="mx-auto max-w-6xl space-y-6 px-4 py-10 text-gray-900">
      <h1 className="text-3xl font-bold text-green-900">Compare mandi prices · मंडी भाव</h1>
      <p>
        Search by commodity in English. Compare the same variety, grade and arrival date across markets.
        Prices are reported per quintal, not guaranteed offers.
      </p>
      <form className="grid gap-4 rounded-xl bg-green-50 p-5 sm:grid-cols-2 lg:grid-cols-4">
        {fields.map(k => (
          <label key={k} className="capitalize">
            {k}
            {k === 'commodity' ? ' *' : ''}
            <input
              className="mt-1 w-full rounded border p-3"
              name={k}
              required={k === 'commodity'}
              maxLength={80}
              defaultValue={read(k)}
              placeholder={k === 'commodity' ? 'Wheat' : 'Any'}
            />
          </label>
        ))}
        {Object.entries({
          quantity: 'Quantity (quintals)',
          costs: 'Total transport and fees (₹)',
          target: 'Target per quintal (₹)'
        }).map(([k, label]) => (
          <label key={k}>
            {label}
            <input
              type="number"
              min="0"
              step="0.01"
              max="100000000"
              name={k}
              defaultValue={read(k)}
              className="mt-1 w-full rounded border p-3"
            />
          </label>
        ))}
        <button className="self-end rounded bg-green-800 p-3 font-semibold text-white">
          Compare prices
        </button>
      </form>
      <p>
        Source ·{' '}
        <a className="text-green-800 underline" href={source}>
          Government of India daily mandi dataset
        </a>
        . Up to 100 results per search. Earlier dates indicate historical reports.
      </p>
      {filters.commodity && <aside className="rounded-xl bg-amber-50 p-4">
        <a href={mspSource} className="font-semibold underline">Minimum support price · 2026–27</a>
        <p>{msp ? `${filters.commodity} · ${money(msp)} per quintal` : 'No exact benchmark for this search. Check the official table for your grade.'}</p>
        <p className="text-sm">Seasonal reference only. Procurement depends on quality and eligibility.</p>
      </aside>}
      {!stored && <p role="alert">History could not be updated. The reported prices are still shown below.</p>}
      {rows === null ? (
        <p role="alert">Prices are unavailable. Check the official dataset above.</p>
      ) : rows?.length === 0 ? (
        <p>No matching prices. Check spelling or remove a filter.</p>
      ) : null}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {rows?.map((r, i) => (
          <article key={i} className="space-y-2 rounded-xl border bg-white p-5 shadow-sm">
            <h2 className="text-xl font-bold">{r.market}</h2>
            <p>
              {r.district}, {r.state}
            </p>
            <p>
              {r.commodity} · {r.variety} {r.grade}
            </p>
            <p className={r.date < today ? 'text-amber-800' : ''}>
              {r.date < today ? 'Historical' : 'Arrival'} · {r.arrival_date}
            </p>
            <p className="text-xl font-semibold text-green-800">{money(r.modal_price)} modal</p>
            <p>
              Min {money(r.min_price)} · Max {money(r.max_price)}
            </p>
            {msp && benchmark(r.commodity) === msp && (
              <p>{r.modal_price === msp ? 'At' : `${money(Math.abs(r.modal_price - msp))} ${r.modal_price > msp ? 'above' : 'below'}`} 2026–27 MSP</p>
            )}
            {qty > 0 && qty <= 1e8 && costs >= 0 && costs <= 1e8 && (
              <p>Estimated net at modal price · {money(qty * r.modal_price - costs)}</p>
            )}
            {target > 0 && target <= 1e8 && (
              <p>{r.modal_price >= target ? 'At or above' : 'Below'} target on this date</p>
            )}
            {stored && r.date >= windowStart(today, 365) && <Tracker key={seriesId(r)} series={seriesId(r)} target={target} />}
          </article>
        ))}
      </div>
      <Watchlist />
    </main>
  );
}
