'use client';
import { useEffect, useState, FormEvent } from 'react';
import type { visible } from '@/lib/marketplace/requests';
type Item = ReturnType<typeof visible> & { id: string };
const api = '/api/marketplace/requests';
const input = 'rounded-lg border border-gray-300 p-3 w-full';
const button = 'rounded-lg bg-green-800 px-4 py-3 font-semibold text-white disabled:opacity-50';
function Consent() {
  return (
    <label className="block text-sm">
      <input name="consent" type="checkbox" required /> Share my account phone or email with the other
      party if a price is accepted.
    </label>
  );
}
function Amount({ name, label }: { name: string; label: string }) {
  return (
    <label>
      {label}
      <input
        required
        className={input}
        type="number"
        min="0.01"
        step="0.01"
        max="1000000000"
        name={name}
      />
    </label>
  );
}
export default function Board() {
  const [items, setItems] = useState<Item[]>([]);
  const [busy, setBusy] = useState(true);
  const [error, setError] = useState('');
  const [login, setLogin] = useState(false);
  const [filter, setFilter] = useState('');
  async function load(query: string, body?: Record<string, unknown>) {
    setBusy(true);
    setError('');
    const token = localStorage.getItem('token');
    const headers: Record<string, string> = token ? { Authorization: 'Bearer ' + token } : {};
    async function send(url: string, data?: Record<string, unknown>) {
      const res = await fetch(url, {
        cache: 'no-store',
        headers: { ...headers, 'Content-Type': 'application/json' },
        ...(data ? { method: 'POST', body: JSON.stringify(data) } : {})
      });
      if (res.status === 401) {
        setLogin(true);
        setItems([]);
        throw Error('Sign in to view requests and manage quotes.');
      }
      const json = await res.json();
      if (!res.ok) throw Error(json.error || 'Request failed');
      return json;
    }
    try {
      if (body) await send(api, body);
      const result = await send(api + '?' + query);
      setItems(result.items);
      setFilter(query);
      return true;
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Please try again.');
      return false;
    } finally {
      setBusy(false);
    }
  }
  useEffect(() => {
    void load('');
  }, []);
  function submit(action: string, id?: string, offer?: string) {
    return async (e: FormEvent<HTMLFormElement>) => {
      e.preventDefault();
      const form = e.currentTarget;
      const values = Object.fromEntries(new FormData(form)) as Record<string, unknown>;
      for (const key of ['budget', 'quantity', 'amount'])
        if (key in values) values[key] = Number(values[key]);
      if (values.consent) values.consent = true;
      if (await load(action === 'post' ? 'mine=1' : filter, { action, id, offer, ...values }))
        form.reset();
    };
  }
  return (
    <main className="mx-auto max-w-5xl space-y-5 px-4 py-10 text-gray-900">
      <h1 className="text-3xl font-bold">Buyer requests</h1>
      <p>
        Find produce, compare quotes and agree on a unit price. Confirm quality and delivery separately.
        No payment is collected here.
      </p>
      {error && (
        <p role="alert" className="sticky top-16 z-10 bg-amber-100 p-4">
          {error}{' '}
          {login && (
            <a className="underline" href="/login?redirect=%2Fmarketplace%2Frequests">
              Sign in
            </a>
          )}
        </p>
      )}
      {!login && (
        <fieldset disabled={busy} className="min-w-0 space-y-6">
          <details className="rounded-xl bg-green-50 p-5">
            <summary className="cursor-pointer font-bold text-green-900">Post a buyer request</summary>
            <form className="mt-4 grid gap-4 sm:grid-cols-2" onSubmit={submit('post')}>
              {['crop', 'grade', 'location'].map(k => (
                <label key={k} className="capitalize">
                  {k}
                  <input className={input} name={k} required maxLength={80} />
                </label>
              ))}
              <Amount name="quantity" label="Quantity" />
              <label>
                Unit
                <select className={input} name="unit">
                  {['kg', 'quintal', 'tonne', 'piece'].map(u => (
                    <option key={u}>{u}</option>
                  ))}
                </select>
              </label>
              <Amount name="budget" label="Budget (₹ per unit)" />
              <label>
                Deadline (IST, within 90 days)
                <input className={input} required type="date" name="deadline" />
              </label>
              <Consent />
              <button className={button}>Publish request</button>
            </form>
          </details>
          <form
            className="grid gap-3 sm:grid-cols-4"
            onSubmit={e => {
              e.preventDefault();
              const data = new FormData(e.currentTarget);
              void load(new URLSearchParams({
                crop: String(data.get('crop') || ''),
                location: String(data.get('location') || '')
              }).toString());
            }}
          >
            <input className={input} name="crop" placeholder="Crop" aria-label="Crop" />
            <input className={input} name="location" placeholder="Location" aria-label="Location" />
            <button className={button}>Search open requests</button>
            <button type="button" className="rounded-lg border p-3" onClick={() => load('mine=1')}>
              My requests and quotes
            </button>
          </form>
          <h2 className="text-xl font-bold">
            {filter === 'mine=1' ? 'My requests and quotes' : 'Open requests'} · Latest 50
          </h2>
          {busy ? (
            <p role="status">Loading…</p>
          ) : (
            !items.length && !error && <p>No matching requests.</p>
          )}
          {items.map(r => (
            <article key={r.id} className="space-y-3 rounded-xl border bg-white p-5 shadow-sm">
              <h3 className="text-xl font-semibold">
                {r.crop} · {r.grade} · {r.location}
              </h3>
              <p>
                {r.quantity} {r.unit} · Budget ₹{r.budget}/{r.unit} ·{' '}
                {r.closed ? 'Closed' : 'Until ' + r.deadline} {r.mine ? '· Your request' : ''}
              </p>
              {!r.closed && r.mine && (
                <a className="text-green-800 underline" href={`/marketplace?search=${encodeURIComponent(r.crop)}&location=${encodeURIComponent(r.location)}`}>
                  Find matching listings in {r.location}
                </a>
              )}
              {[...r.offers]
                .sort((a, b) => (a.counter ?? a.amount) - (b.counter ?? b.amount))
                .map((o, i) => (
                  <div key={o.key} className="space-y-3 rounded-lg bg-gray-50 p-4">
                    <p>
                      Quote {i + 1} · ₹{o.amount}/{r.unit} {o.counter && ' · Counter ₹' + o.counter} ·
                      Total ₹{((o.counter ?? o.amount) * r.quantity).toFixed(2)}
                    </p>
                    {o.accepted && (
                      <p className="font-bold text-green-800">Accepted · Contact {o.contact}</p>
                    )}
                    {!r.closed && ((r.mine && !o.counter) || (!r.mine && o.counter)) && (
                      <button
                        className={button}
                        onClick={() =>
                          load('mine=1', {
                            action: 'accept',
                            id: r.id,
                            offer: o.key,
                            amount: o.counter ?? o.amount
                          })
                        }
                      >
                        Accept ₹{o.counter ?? o.amount}/{r.unit} and share contact
                      </button>
                    )}
                    {!r.closed && r.mine && !o.counter && (
                      <form
                        onSubmit={submit('counter', r.id, o.key)}
                        className="flex flex-wrap items-end gap-3"
                      >
                        <Amount name="amount" label="Counter price (₹ per unit)" />
                        <button className="rounded border p-3">Send one counteroffer</button>
                      </form>
                    )}
                  </div>
                ))}
              {!r.closed && !r.mine && !r.offers.length && (
                <form onSubmit={submit('quote', r.id)} className="grid gap-3 sm:grid-cols-3">
                  <Amount name="amount" label="Quote (₹ per unit)" />
                  <Consent />
                  <button className={button}>Submit quote</button>
                </form>
              )}
              {!r.closed && r.mine && (
                <button
                  className="text-red-800 underline"
                  onClick={() => load('mine=1', { action: 'close', id: r.id })}
                >
                  Close request
                </button>
              )}
            </article>
          ))}
        </fieldset>
      )}
    </main>
  );
}
