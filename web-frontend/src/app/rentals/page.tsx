'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import type { available, myRentals } from '@/lib/rentals';
import type { Terms } from '@/lib/rentalTerms';

type Items = Awaited<ReturnType<typeof available>>;
type Bookings = Awaited<ReturnType<typeof myRentals>>;
const input = 'block w-full rounded-lg border bg-white p-3';
const button = 'rounded-lg bg-green-800 px-4 py-3 font-semibold text-white disabled:opacity-50';
function Details({ terms: t }: { terms: Terms }) {
  return (
    <>
      <p>
        ₹{t.dailyRate}/day · Within {t.radius} km
      </p>
      <p>
        Operator · {t.operator} · Fuel · {t.fuel}
      </p>
      <p className="text-sm">{t.terms}</p>
    </>
  );
}
function Consent() {
  return (
    <label className="block py-2 text-sm">
      <input required type="checkbox" /> Share my account phone or email with the other party while
      confirmed.
    </label>
  );
}

export default function Rentals() {
  const [dates, setDates] = useState({ from: '', until: '' });
  const [items, setItems] = useState<Items>();
  const [mine, setMine] = useState<Bookings>();
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [search, setSearch] = useState('');
  async function run(params?: URLSearchParams, body?: object) {
    setBusy(true);
    setError('');
    try {
      const res = await fetch('/api/rentals?' + (params?.toString() || 'mine=1'), {
        cache: 'no-store',
        ...(body
          ? {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify(body),
            }
          : {}),
      });
      if (res.status === 401) throw Error('Sign in to request or manage a booking.');
      const data = await res.json();
      if (!res.ok) throw Error(data.error);
      if (params) {
        setDates({ from: params.get('from')!, until: params.get('until')! });
        setItems(data.items);
        setMine(undefined);
      } else {
        setMine(data.items);
        setItems(undefined);
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Please retry.');
    } finally {
      setBusy(false);
    }
  }
  useEffect(() => {
    setSearch(new URLSearchParams(window.location.search).get('search') || '');
  }, []);
  return (
    <main className="mx-auto max-w-5xl space-y-5 px-4 py-10 text-gray-900">
      <h1 className="text-3xl font-bold">Machinery rentals · किराये पर मशीनें</h1>
      <p>
        Search approved equipment for 1–30 days. Compare the owner’s total quote before confirming.
        Arrange transport and payment directly.
      </p>
      <Link
        className="inline-block text-green-800 underline"
        href="/marketplace/sell?category=equipment&rent=1"
      >
        Offer equipment for sale and rent →
      </Link>
      {error && (
        <p role="alert" className="sticky top-16 z-10 bg-amber-100 p-3">
          {error}{' '}
          {error.startsWith('Sign in') && (
            <Link className="underline" href="/login?redirect=%2Frentals">
              Sign in
            </Link>
          )}
        </p>
      )}
      <fieldset disabled={busy} className="min-w-0 space-y-5">
        <form
          className="grid gap-3 rounded-xl bg-green-50 p-4 sm:grid-cols-2 lg:grid-cols-4"
          onSubmit={(e) => {
            e.preventDefault();
            const q = new URLSearchParams();
            new FormData(e.currentTarget).forEach((v, k) => q.set(k, String(v)));
            setItems(undefined);
            void run(q);
          }}
        >
          <label>
            Equipment
            <input
              name="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className={input}
            />
          </label>
          <label>
            Location
            <input name="location" className={input} />
          </label>
          <label>
            First day
            <input name="from" type="date" required className={input} />
          </label>
          <label>
            Last day
            <input name="until" type="date" required className={input} />
          </label>
          <button className={button}>Find available equipment</button>
          <button className="rounded border p-3" type="button" onClick={() => run()}>
            My bookings and requests
          </button>
        </form>
        {busy && <p role="status">Loading…</p>}
        {items && (
          <h2 className="font-bold">
            {dates.from} to {dates.until} · {items.length} available
          </h2>
        )}
        {items?.map((i) => (
          <article key={i.id} className="space-y-2 rounded-xl border p-5">
            <Link className="text-xl font-bold underline" href={'/marketplace/equipment/' + i.id}>
              {i.name} · {i.location}
            </Link>
            <Details terms={i.terms} />
            <strong>Estimated total ₹{i.estimate.toFixed(2)}</strong>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                void run(undefined, { action: 'request', id: i.id, ...dates, consent: true });
              }}
            >
              <Consent />
              <button className={button}>Request quote</button>
            </form>
          </article>
        ))}
        {mine && <h2 className="text-xl font-bold">My bookings and requests ({mine.length})</h2>}
        {mine?.map((b) => {
          const act = (action: string, extra: object = {}) =>
            run(undefined, { id: b.id, action, ...extra });
          return (
            <article key={b.id} className="space-y-3 rounded-xl border p-5">
              <h3 className="font-bold">
                {b.name} · {b.location} · {b.owner ? 'Owner' : 'Renter'} · {b.status}
              </h3>
              <p>
                {b.from} to {b.until}
              </p>
              <Details terms={b.terms} />
              {b.total && <p>Quoted total ₹{b.total}</p>}
              {b.contact && <p>Contact · {b.contact}</p>}
              {b.owner && b.status === 'requested' && (
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    void act('quote', {
                      amount: Number(new FormData(e.currentTarget).get('price')),
                      consent: true,
                    });
                  }}
                >
                  <label>
                    Total price (₹)
                    <input
                      name="price"
                      type="number"
                      min="0.01"
                      step="0.01"
                      required
                      className={input}
                    />
                  </label>
                  <Consent />
                  <button className={button}>Send quote</button>
                </form>
              )}
              {!b.owner && b.status === 'quoted' && (
                <button className={button} onClick={() => act('confirm', { amount: b.total })}>
                  Confirm for ₹{b.total}
                </button>
              )}
              {!b.owner && b.status === 'confirmed' && (
                <button className={button} onClick={() => act('complete')}>
                  Mark completed on or after final day
                </button>
              )}
              {['confirmed', 'quoted', 'requested'].includes(b.status) && (
                <button
                  className="ml-3 p-2 text-red-800 underline"
                  onClick={() => {
                    if (window.confirm('Cancel this booking?')) void act('cancel');
                  }}
                >
                  Cancel
                </button>
              )}
              {!b.owner && b.status === 'completed' && !b.rating && (
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    const f = new FormData(e.currentTarget);
                    void act('feedback', { rating: Number(f.get('rating')), comment: f.get('comment') });
                  }}
                >
                  <label>
                    Rating (1–5)
                    <input className={input} type="number" required min={1} max={5} name="rating" />
                  </label>
                  <label>
                    Feedback for owner
                    <textarea className={input} name="comment" maxLength={500} />
                  </label>
                  <button className={button}>Send feedback</button>
                </form>
              )}
              {b.rating && (
                <p>
                  Rating {b.rating}/5 · {b.comment}
                </p>
              )}
            </article>
          );
        })}
      </fieldset>
    </main>
  );
}
