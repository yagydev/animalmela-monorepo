'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';

type AdminListing = {
  category: string;
  _id: string;
  name: string;
  price: number;
  images?: string[];
  location: string;
  sellerId: string;
  sellerName?: string;
  sellerPhone?: string;
  status: 'pending' | 'approved' | 'rejected';
  verificationStatus?: 'none' | 'requested' | 'verified' | 'rejected';
  specifications?: Record<string, unknown>;
  createdAt: string;
};

type ReportGroup = {
  listing: AdminListing | null;
  reports: { _id: string; reason: string; details: string; createdAt: string }[];
};

type AdminReview = {
  _id: string;
  sellerId: string;
  buyerName: string;
  rating: number;
  comment?: string;
  hidden: boolean;
  createdAt: string;
};

type Queue = {
  pendingListings: AdminListing[];
  verificationRequests: AdminListing[];
  reportedListings: ReportGroup[];
  recentReviews: AdminReview[];
};

const REASON_LABEL: Record<string, string> = {
  fraud: 'Scam / advance payment',
  wrong_info: 'Wrong details',
  animal_welfare: 'Animal welfare',
  already_sold: 'Already sold',
  duplicate: 'Duplicate',
  other: 'Other',
};

type Tab = 'pending' | 'verification' | 'reports' | 'reviews';

function money(n: number) {
  return `₹${Number(n).toLocaleString('en-IN')}`;
}

function ListingSummary({ l }: { l: AdminListing }) {
  const spec = l.specifications || {};
  return (
    <div className="flex gap-3">
      {l.images?.[0] && (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={l.images[0]} alt="" className="h-16 w-16 shrink-0 rounded-lg object-cover" />
      )}
      <div className="min-w-0">
        <p className="font-semibold text-gray-900">{l.name}</p>
        <p className="text-sm text-green-800">
          {money(l.price)} <span className="text-gray-500">· 📍 {l.location}</span>
        </p>
        <p className="text-xs text-gray-500">
          {[l.category, spec.variety, spec.grade, spec.animalType, spec.breed, spec.milkYieldPerDay != null ? `${spec.milkYieldPerDay} L/day` : null]
            .filter(Boolean)
            .join(' · ')}
        </p>
        <p className="text-xs text-gray-500">
          Seller: {l.sellerName || '—'} {l.sellerPhone ? `· ${l.sellerPhone}` : ''} · listed{' '}
          {new Date(l.createdAt).toLocaleDateString('en-IN')}
        </p>
        {l.status === 'approved' && (
          <Link href={`/marketplace/${l.category}/${l._id}`} target="_blank" className="text-xs text-green-700 underline">
            Open listing ↗
          </Link>
        )}
      </div>
    </div>
  );
}

export default function AdminLivestockTrustPage() {
  const [tab, setTab] = useState<Tab>('pending');
  const [queue, setQueue] = useState<Queue | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [notes, setNotes] = useState<Record<string, string>>({});

  const load = useCallback(async () => {
    setError(null);
    try {
      const res = await fetch('/api/admin/livestock/trust');
      if (res.status === 401) return setError('Please sign in.');
      if (res.status === 403) return setError('This page is for admins only.');
      const j = await res.json();
      if (!j.success) return setError(j.error || 'Failed to load');
      setQueue(j.data as Queue);
    } catch {
      setError('Failed to load');
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const act = async (key: string, url: string, body: Record<string, unknown>) => {
    setBusy(key);
    try {
      const res = await fetch(url, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });
      const j = await res.json();
      if (!j.success) alert(j.error || 'Action failed');
      await load();
    } catch {
      alert('Action failed');
    } finally {
      setBusy(null);
    }
  };

  const listingAction = (id: string, action: string) =>
    act(`${id}:${action}`, `/api/admin/livestock/listings/${id}`, { action, note: notes[id] || undefined });

  const noteInput = (id: string, placeholder: string) => (
    <input
      value={notes[id] || ''}
      onChange={(e) => setNotes((p) => ({ ...p, [id]: e.target.value }))}
      maxLength={500}
      placeholder={placeholder}
      className="w-full rounded-lg border px-3 py-1.5 text-sm sm:w-64"
    />
  );

  const btn = (label: string, onClick: () => void, tone: 'green' | 'red' | 'gray', key: string) => (
    <button
      type="button"
      disabled={busy === key}
      onClick={onClick}
      className={`rounded-lg px-3 py-1.5 text-sm font-semibold disabled:opacity-50 ${
        tone === 'green'
          ? 'bg-green-600 text-white hover:bg-green-700'
          : tone === 'red'
            ? 'bg-red-600 text-white hover:bg-red-700'
            : 'border border-gray-300 text-gray-700 hover:bg-gray-50'
      }`}
    >
      {label}
    </button>
  );

  const counts = {
    pending: queue?.pendingListings.length ?? 0,
    verification: queue?.verificationRequests.length ?? 0,
    reports: queue?.reportedListings.length ?? 0,
    reviews: queue?.recentReviews.length ?? 0,
  };

  return (
    <div className="mx-auto max-w-5xl px-4 py-8">
      <h1 className="text-2xl font-bold text-gray-900">Marketplace moderation</h1>
      <Link href="/vendors/book-stall?review=1" className="mr-5 text-green-800 underline">Review exhibitors</Link>
      <Link href="/admin/insights" className="mr-5 text-green-800 underline">Service metrics</Link>
      <Link href="/admin/editorial" className="text-green-800 underline">Manage news and workshops</Link>
      <p className="mt-1 text-sm text-gray-600">
        Approve listings, grant the ✓ Verified badge, handle reports and hide abusive reviews.
      </p>

      {error && <div className="mt-6 rounded-xl border border-red-200 bg-red-50 p-4 text-red-800">{error}</div>}

      {queue && (
        <>
          <div className="mt-6 flex flex-wrap gap-2 border-b border-gray-200">
            {(
              [
                ['pending', 'Pending listings'],
                ['verification', 'Verification requests'],
                ['reports', 'Reports'],
                ['reviews', 'Recent reviews'],
              ] as [Tab, string][]
            ).map(([t, label]) => (
              <button
                key={t}
                type="button"
                onClick={() => setTab(t)}
                className={`-mb-px border-b-2 px-3 py-2 text-sm font-medium ${
                  tab === t ? 'border-green-600 text-green-800' : 'border-transparent text-gray-500 hover:text-gray-800'
                }`}
              >
                {label} ({counts[t]})
              </button>
            ))}
          </div>

          <div className="mt-6 space-y-4">
            {tab === 'pending' &&
              (queue.pendingListings.length === 0 ? (
                <p className="text-gray-500">No listings waiting for approval.</p>
              ) : (
                queue.pendingListings.map((l) => (
                  <div key={l._id} className="rounded-xl border border-gray-200 bg-white p-4">
                    <ListingSummary l={l} />
                    {l.verificationStatus === 'requested' && (
                      <p className="mt-2 text-xs text-amber-700">Seller also asked for verification.</p>
                    )}
                    <div className="mt-3 flex flex-wrap items-center gap-2">
                      {btn('Approve', () => listingAction(l._id, 'approve'), 'green', `${l._id}:approve`)}
                      {noteInput(l._id, 'Reason (shown to seller if rejected)')}
                      {btn('Reject', () => listingAction(l._id, 'reject'), 'red', `${l._id}:reject`)}
                    </div>
                  </div>
                ))
              ))}

            {tab === 'verification' &&
              (queue.verificationRequests.length === 0 ? (
                <p className="text-gray-500">No verification requests.</p>
              ) : (
                queue.verificationRequests.map((l) => (
                  <div key={l._id} className="rounded-xl border border-gray-200 bg-white p-4">
                    <ListingSummary l={l} />
                    <p className="mt-2 text-xs text-gray-500">
                      Check the photos, breed, age and milk yield match; call the seller if needed. Listing status:{' '}
                      <strong>{l.status}</strong>
                    </p>
                    <div className="mt-3 flex flex-wrap items-center gap-2">
                      {btn('Grant ✓ Verified', () => listingAction(l._id, 'verify'), 'green', `${l._id}:verify`)}
                      {noteInput(l._id, 'Reason (shown to seller if declined)')}
                      {btn('Decline', () => listingAction(l._id, 'reject_verification'), 'red', `${l._id}:reject_verification`)}
                    </div>
                  </div>
                ))
              ))}

            {tab === 'reports' &&
              (queue.reportedListings.length === 0 ? (
                <p className="text-gray-500">No open reports.</p>
              ) : (
                queue.reportedListings.map((g, i) => (
                  <div key={g.listing?._id || i} className="rounded-xl border border-red-100 bg-white p-4">
                    {g.listing ? <ListingSummary l={g.listing} /> : <p className="text-gray-500">Listing deleted</p>}
                    <ul className="mt-3 space-y-1 text-sm">
                      {g.reports.map((r) => (
                        <li key={r._id} className="flex flex-wrap items-center justify-between gap-2 rounded bg-red-50 px-3 py-1.5">
                          <span>
                            <strong>{REASON_LABEL[r.reason] || r.reason}</strong>
                            {r.details ? ` — ${r.details}` : ''}{' '}
                            <span className="text-xs text-gray-500">{new Date(r.createdAt).toLocaleDateString('en-IN')}</span>
                          </span>
                          {btn(
                            'Dismiss',
                            () => act(`${r._id}:dismiss`, `/api/admin/livestock/reports/${r._id}`, { action: 'dismiss' }),
                            'gray',
                            `${r._id}:dismiss`
                          )}
                        </li>
                      ))}
                    </ul>
                    {g.listing && (
                      <div className="mt-3 flex flex-wrap items-center gap-2">
                        {noteInput(g.listing._id, 'Note (shown to seller)')}
                        {btn(
                          'Take listing down',
                          () => listingAction(g.listing!._id, 'reject'),
                          'red',
                          `${g.listing._id}:reject`
                        )}
                        {g.listing.verificationStatus === 'verified' &&
                          btn('Remove ✓ badge', () => listingAction(g.listing!._id, 'unverify'), 'gray', `${g.listing._id}:unverify`)}
                      </div>
                    )}
                  </div>
                ))
              ))}

            {tab === 'reviews' &&
              (queue.recentReviews.length === 0 ? (
                <p className="text-gray-500">No reviews yet.</p>
              ) : (
                queue.recentReviews.map((r) => (
                  <div
                    key={r._id}
                    className={`flex flex-wrap items-start justify-between gap-3 rounded-xl border p-4 ${
                      r.hidden ? 'border-gray-200 bg-gray-50 opacity-70' : 'border-gray-200 bg-white'
                    }`}
                  >
                    <div className="text-sm">
                      <p>
                        <span className="text-amber-500">{'★'.repeat(r.rating)}</span>
                        <span className="text-gray-300">{'★'.repeat(5 - r.rating)}</span>{' '}
                        <span className="text-gray-500">
                          by {r.buyerName} for seller {r.sellerId} · {new Date(r.createdAt).toLocaleDateString('en-IN')}
                        </span>
                      </p>
                      {r.comment && <p className="mt-1 text-gray-700">{r.comment}</p>}
                      {r.hidden && <p className="mt-1 text-xs text-gray-500">Hidden from the public average</p>}
                    </div>
                    {btn(
                      r.hidden ? 'Show' : 'Hide',
                      () => act(`${r._id}:hide`, `/api/admin/livestock/reviews/${r._id}`, { hidden: !r.hidden }),
                      'gray',
                      `${r._id}:hide`
                    )}
                  </div>
                ))
              ))}
          </div>
        </>
      )}
    </div>
  );
}
