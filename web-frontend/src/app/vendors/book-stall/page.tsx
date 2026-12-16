'use client';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import type { applications, openMelas } from '@/lib/events/exhibitors';
type Data = {
  rows: Awaited<ReturnType<typeof applications>>;
  events: Awaited<ReturnType<typeof openMelas>>;
};
const field = 'block w-full rounded-lg border border-gray-400 bg-white p-3';
const button = 'rounded-lg bg-green-800 px-4 py-3 text-white disabled:opacity-50';
export default function Stalls() {
  const [data, setData] = useState<Data>();
  const [review, setReview] = useState(false);
  const [event, setEvent] = useState('');
  const [login, setLogin] = useState('');
  const [busy, setBusy] = useState(true);
  const [message, setMessage] = useState('');
  async function load(admin: boolean, body?: object) {
    setBusy(true);
    setMessage('');
    try {
      const res = await fetch('/api/exhibitors' + (admin ? '?review=1' : ''), {
        cache: 'no-store',
        ...(body
          ? {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify(body),
            }
          : {}),
      });
      if (res.status === 401) {
        setData(undefined);
        setLogin('/login?redirect=' + encodeURIComponent(location.pathname + location.search));
        return;
      }
      const result = await res.json();
      if (!res.ok) throw Error(result.error || 'Unable to access applications.');
      setData(result);
      if (body) setMessage('Saved. See the updated application list below.');
    } catch (e) {
      setMessage(e instanceof Error ? e.message : 'Could not load applications.');
    } finally {
      setBusy(false);
    }
  }
  useEffect(() => {
    const params = new URLSearchParams(location.search);
    const admin = params.get('review') === '1';
    setReview(admin);
    setEvent(params.get('event') || '');
    void load(admin);
  }, []);
  const selected = data?.events.find((m) => m.id === event);
  return (
    <main className="mx-auto max-w-3xl px-4 py-10 text-gray-900">
      <Link href="/events" className="text-green-800 underline">
        ← Mela calendar
      </Link>
      <h1 className="mt-4 text-3xl font-bold">{review ? 'Exhibitor review' : 'Exhibit at a mela'}</h1>
      <p className="my-3">
        {review
          ? 'Verify space and terms with the organiser first. Each offer reserves its stall until declined or cancelled.'
          : 'Apply for a stall at a confirmed mela. Check back here for a stall number and fee. Confirm only after reviewing the terms. Arrange payment directly with the organiser.'}
      </p>
      {login && (
        <Link href={login} className="inline-block rounded-lg bg-green-800 p-3 text-white">
          Sign in to continue
        </Link>
      )}
      <p role="status" className="my-3 font-medium">
        {busy ? 'Loading…' : message}
      </p>
      {!busy && !login && (
        <button className="underline" onClick={() => load(review)}>
          Refresh
        </button>
      )}
      {data &&
        !review &&
        (data.events.length ? (
          <form
            className="my-6 space-y-4 rounded-2xl bg-green-50 p-5"
            onSubmit={(e) => {
              e.preventDefault();
              if (!selected) return;
              const form = new FormData(e.currentTarget);
              void load(false, {
                action: 'apply',
                event,
                schedule: selected.schedule,
                business: form.get('business'),
                exhibit: form.get('exhibit'),
                consent: form.has('consent'),
              });
            }}
          >
            <label className="block">
              Mela
              <select
                className={field}
                required
                value={selected?.id || ''}
                onChange={(e) => setEvent(e.target.value)}
              >
                <option value="">Select an event</option>
                {data.events.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.title}
                  </option>
                ))}
              </select>
            </label>
            <label className="block">
              Business or exhibitor name
              <input className={field} name="business" required minLength={2} maxLength={120} />
            </label>
            <label className="block">
              Products, space and power requirements
              <textarea className={field} name="exhibit" required minLength={3} maxLength={700} />
            </label>
            <label className="block">
              <input name="consent" type="checkbox" required /> Share my account phone or email with the
              review team for this application.
            </label>
            {data.rows.some((r) => r.active && r.event === event) ? (
              <p>You already have a request for this mela. See below.</p>
            ) : (
              <button disabled={busy || !selected} className={button}>
                Request a stall
              </button>
            )}
          </form>
        ) : (
          <p className="my-5">No confirmed melas are open for applications.</p>
        ))}
      {data && (
        <h2 className="mt-6 text-xl font-bold">
          {review ? 'Active applications' : 'My applications'} ({data.rows.length})
        </h2>
      )}
      {data?.rows.map((r) => {
        const current = data.events.some((m) => m.id === r.event && m.schedule === r.schedule);
        return (
          <article key={r.id} className="my-4 space-y-3 rounded-2xl border p-5 break-words">
            <p className="font-semibold text-green-800 uppercase">{r.status}</p>
            <h3 className="text-lg font-bold">{r.title}</h3>
            <p>
              {r.business} · {r.exhibit}
            </p>
            {review && <p>Account contact · {r.contact}</p>}
            <p className="text-sm">Reference · {r.id}</p>
            {r.stall && (
              <>
                <p className="font-bold">
                  Stall {r.stall} · ₹{r.fee?.toLocaleString('en-IN')} total
                </p>
                <p>{r.terms}</p>
              </>
            )}
            {!current && r.active && (
              <p role="alert">
                The event has changed or closed. Check with the organiser before travelling.
              </p>
            )}
            {review && !r.own && current && r.status === 'pending' && (
              <form
                className="space-y-3"
                onSubmit={(e) => {
                  e.preventDefault();
                  const f = new FormData(e.currentTarget);
                  void load(true, {
                    action: 'offer',
                    id: r.id,
                    stall: f.get('stall'),
                    fee: Number(f.get('fee')),
                    terms: f.get('terms'),
                  });
                }}
              >
                <label className="block">
                  Stall ID (letters, digits and hyphens)
                  <input
                    className={field}
                    name="stall"
                    required
                    pattern="[A-Za-z0-9]+(?:-[A-Za-z0-9]+)*"
                    maxLength={30}
                  />
                </label>
                <label className="block">
                  Total fee in ₹
                  <input className={field} name="fee" type="number" min={0} max={10000000} required />
                </label>
                <label className="block">
                  Size, facilities, organiser contact and terms
                  <textarea className={field} name="terms" minLength={3} maxLength={600} required />
                </label>
                <button disabled={busy} className={button}>
                  Reserve and send offer
                </button>
              </form>
            )}
            {!review && current && r.status === 'offered' && (
              <button
                className={button}
                disabled={busy}
                onClick={() => load(false, { action: 'accept', id: r.id, stall: r.stall, fee: r.fee })}
              >
                Accept and confirm stall
              </button>
            )}
            {r.active && (!review || (!r.own && r.status !== 'confirmed')) && (
              <button
                className="block text-red-800 underline"
                disabled={busy}
                onClick={() => {
                  if (window.confirm('Close this application and release any reserved stall?'))
                    void load(review, { action: review ? 'decline' : 'cancel', id: r.id });
                }}
              >
                {review
                  ? 'Decline application'
                  : r.status === 'confirmed'
                    ? 'Cancel booking'
                    : 'Withdraw application'}
              </button>
            )}
          </article>
        );
      })}
    </main>
  );
}
