'use client';

import { useEffect, useState } from 'react';

type Point = { date: string; modal_price: number; min_price: number; max_price: number; fetchedAt: string };
type Watch = { series: string; market: string; district: string; state: string; commodity: string;
  variety: string; grade?: string; target: number; checkedAt: string; failed?: boolean; hit?: { date: string; price: number } };

function History({ series }: { series: string }) {
  const [days, setDays] = useState(30);
  const [rows, setRows] = useState<Point[] | null>();
  useEffect(() => {
    const controller = new AbortController();
    setRows(undefined);
    fetch(`/api/mandi/history?series=${series}&days=${days}`, { signal: controller.signal })
      .then(async res => res.ok ? (await res.json()).rows : null)
      .then(data => { if (!controller.signal.aborted) setRows(data); })
      .catch(() => { if (!controller.signal.aborted) setRows(null); });
    return () => controller.abort();
  }, [series, days]);
  const peak = Math.max(1, ...(rows || []).map(r => r.modal_price));
  return <section className="space-y-2">
    <label className="block text-sm font-semibold">Price history
      <select value={days} onChange={e => setDays(Number(e.target.value))} className="ml-3 rounded border p-2">
        {[7, 30, 90, 365].map(n => <option key={n} value={n}>{n} days</option>)}
      </select>
    </label>
    {rows === undefined ? <p>Loading…</p> : rows === null ? <p>History unavailable.</p> :
      !rows.length ? <p>No observations in this period.</p> : <>
        <p className="text-xs text-gray-600">{rows.length} of {days} days recorded. Missing dates have no saved prices.</p>
        <div className="max-h-60 overflow-auto">
          <table className="w-full text-left text-sm">
            <caption className="sr-only">Daily prices in rupees per quintal</caption>
            <thead><tr><th>Date</th><th>Min</th><th>Modal</th><th>Max</th></tr></thead>
            <tbody>{rows.slice().reverse().map(r => <tr key={r.date} className="border-t">
              <td className="py-2">{r.date}</td><td>{r.min_price}</td>
              <td className="font-semibold">{r.modal_price}
                <div className="h-1 rounded bg-emerald-600" style={{ width: (100 * r.modal_price / peak) + '%' }} />
              </td><td>{r.max_price}</td>
            </tr>)}</tbody>
          </table>
        </div>
        <p className="text-xs">Latest report fetched {new Date(rows[rows.length - 1].fetchedAt).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' })} IST</p>
      </>}
  </section>;
}

async function alerts(body?: { series: string; target: number | null }): Promise<Watch[]> {
  const res = await fetch('/api/mandi/alerts', { cache: 'no-store', ...(body ? {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body)
  } : {}) });
  if (res.status === 401) throw new Error('Sign in to manage price alerts.');
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || 'Could not update alerts.');
  return data.items;
}

export function Watchlist() {
  const [items, setItems] = useState<Watch[]>([]);
  const [error, setError] = useState('');
  useEffect(() => {
    let active = true;
    const refresh = () => alerts().then(list => {
      if (active) { setItems(list); setError(''); }
    }).catch(e => { if (active) { setItems([]); setError(e.message); } });
    void refresh();
    window.addEventListener('mandi-change', refresh);
    return () => { active = false; window.removeEventListener('mandi-change', refresh); };
  }, []);
  return <section className="space-y-3 rounded-xl border p-5">
    <h2 className="text-xl font-semibold">My price alerts</h2>
    <p className="text-sm">Save a target from a price report. Matches appear here when a same-day modal price reaches your target. Checks depend on feed availability. No SMS or email is sent.</p>
    {error && <p role="status">{error} {error.startsWith('Sign in') &&
      <a className="underline" href="/login?redirect=%2Fmandi-prices">Sign in</a>}</p>}
    {items.map(w => <div className="space-y-2 border-t pt-3" key={w.series}>
      <strong>{w.commodity} · {w.variety} {w.grade} · {w.market}, {w.district}, {w.state}</strong>
      <p>Target ₹{w.target}/quintal</p>
      {w.hit ? <p className="font-semibold text-green-800">Last match · ₹{w.hit.price} on {w.hit.date}</p> : <p>No match recorded yet.</p>}
      <p className="text-sm text-gray-600">{w.failed && 'Last scheduled request failed. '}
        Last successful feed check · {new Date(w.checkedAt).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' })} IST
      </p>
      <Tracker series={w.series} target={w.target} saved />
      <button className="text-sm text-red-800 underline" onClick={async () => {
        try { setItems(await alerts({ series: w.series, target: null })); setError(''); }
        catch (e) { setError(e instanceof Error ? e.message : 'Removal failed.'); }
      }}>Remove alert</button>
    </div>)}
  </section>;
}

export function Tracker({ series, target, saved }: { series: string; target: number; saved?: boolean }) {
  const [open, setOpen] = useState(false);
  const [message, setMessage] = useState('');
  return <div className="space-y-3">
    <button className="py-2 font-semibold text-green-800 underline" aria-expanded={open}
      onClick={() => setOpen(!open)}>{open ? 'Hide details' : 'History and price alerts'}</button>
    {open && <>
      <History series={series} />
      <form className="space-y-2 border-t pt-3" onSubmit={async e => {
        e.preventDefault();
        const amount = Number(new FormData(e.currentTarget).get('amount'));
        try {
          await alerts({ series, target: amount });
          window.dispatchEvent(new Event('mandi-change'));
          setMessage('Target saved. Check My price alerts for matches.');
        } catch (err) { setMessage(err instanceof Error ? err.message : 'Save failed.'); }
      }}>
        <label className="block text-sm">Target per quintal (₹)
          <input className="mt-1 w-full rounded border p-2" type="number" name="amount" required min="0.01"
            step="0.01" max="100000000" defaultValue={target > 0 && target <= 1e8 ? target : ''} />
        </label>
        <button className="rounded bg-green-800 px-4 py-2 text-white">{saved ? 'Update' : 'Save'} alert</button>
        <p role="status">{message}</p>
      </form>
    </>}
  </div>;
}
