'use client';

import { useState, useEffect, useCallback } from 'react';
import Link from 'next/link';

type Lead = {
  _id: string;
  listingId: string;
  listingTitle: string;
  sellerId: string;
  sellerPhone: string;
  buyerName: string;
  status: 'new' | 'contacted' | 'closed' | 'spam';
  createdAt: string;
  canRate: boolean;
  myRating: number | null;
};

type FilterKey = 'all' | 'new' | 'contacted' | 'closed';

const FILTERS: { key: FilterKey; label: string }[] = [
  { key: 'all', label: 'All' },
  { key: 'new', label: 'Pending' },
  { key: 'contacted', label: 'In Progress' },
  { key: 'closed', label: 'Completed' },
];

const STATUS_LABEL: Record<string, { text: string; cls: string }> = {
  new: { text: 'Awaiting seller', cls: 'bg-yellow-100 text-yellow-800' },
  contacted: { text: 'Seller responded', cls: 'bg-blue-100 text-blue-800' },
  closed: { text: 'Completed', cls: 'bg-green-100 text-green-800' },
  spam: { text: 'Closed', cls: 'bg-gray-100 text-gray-500' },
};

function timeAgo(iso: string) {
  const diff = Date.now() - new Date(iso).getTime();
  const days = Math.floor(diff / 86400000);
  if (days === 0) return 'Today';
  if (days === 1) return 'Yesterday';
  if (days < 30) return `${days} days ago`;
  return new Date(iso).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });
}

function StarRating({ rating, onRate }: { rating: number; onRate: (r: number) => void }) {
  const [hover, setHover] = useState(0);
  return (
    <div className="flex gap-0.5">
      {[1, 2, 3, 4, 5].map((s) => (
        <button
          key={s}
          type="button"
          onMouseEnter={() => setHover(s)}
          onMouseLeave={() => setHover(0)}
          onClick={() => onRate(s)}
          className={`text-xl leading-none transition-colors ${(hover || rating) >= s ? 'text-amber-400' : 'text-gray-300'}`}
        >
          ★
        </button>
      ))}
    </div>
  );
}

function ReviewInline({
  lead,
  onDone,
}: {
  lead: Lead;
  onDone: (leadId: string, rating: number) => void;
}) {
  const [open, setOpen] = useState(false);
  const [rating, setRating] = useState(lead.myRating ?? 0);
  const [comment, setComment] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  if (lead.myRating) {
    return (
      <p className="text-xs text-amber-500 font-medium mt-1">
        {'★'.repeat(lead.myRating)}{'☆'.repeat(5 - lead.myRating)} Your rating
      </p>
    );
  }

  if (!open) {
    return (
      <button
        onClick={() => setOpen(true)}
        className="mt-1 text-xs font-semibold text-amber-600 hover:text-amber-700 underline"
      >
        ★ Leave a review
      </button>
    );
  }

  async function submit() {
    if (rating === 0) { setError('Pick a star rating'); return; }
    setSubmitting(true);
    setError('');
    try {
      const res = await fetch(`/api/marketplace/livestock/seller/${lead.sellerId}/reviews`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ listingId: lead.listingId, rating, comment: comment.trim() || undefined }),
      });
      const j = await res.json();
      if (!res.ok || !j.success) { setError(j.error || 'Could not submit review'); return; }
      onDone(lead._id, rating);
    } catch {
      setError('Could not submit review');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="mt-2 rounded-lg border border-amber-200 bg-amber-50 p-3 space-y-2">
      <StarRating rating={rating} onRate={setRating} />
      <textarea
        value={comment}
        onChange={(e) => setComment(e.target.value)}
        placeholder="Optional comment…"
        rows={2}
        className="w-full rounded border border-amber-200 px-2 py-1 text-xs text-gray-700 resize-none focus:outline-none focus:ring-1 focus:ring-amber-400"
      />
      {error && <p className="text-xs text-red-500">{error}</p>}
      <div className="flex gap-2">
        <button
          onClick={submit}
          disabled={submitting}
          className="rounded bg-amber-500 px-3 py-1 text-xs font-bold text-white hover:bg-amber-600 disabled:opacity-60"
        >
          {submitting ? 'Submitting…' : 'Submit'}
        </button>
        <button onClick={() => setOpen(false)} className="text-xs text-gray-500 hover:text-gray-700">Cancel</button>
      </div>
    </div>
  );
}

export default function MyEnquiriesPage() {
  const [leads, setLeads] = useState<Lead[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState<FilterKey>('all');
  const [error, setError] = useState<string | null>(null);

  const reload = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch('/api/marketplace/livestock/leads/mine?role=buyer');
      if (res.status === 401) { setError('Sign in to see your enquiries.'); return; }
      if (!res.ok) throw new Error('Failed to load');
      const j = await res.json();
      setLeads(j.success ? (j.data ?? []) : []);
    } catch {
      setError('Could not load enquiries. Please try again.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { reload(); }, [reload]);

  function handleReviewDone(leadId: string, rating: number) {
    setLeads((prev) =>
      prev.map((l) =>
        l._id === leadId ? { ...l, myRating: rating, canRate: false } : l
      )
    );
  }

  const visible = leads.filter((l) => filter === 'all' || l.status === filter || (filter === 'closed' && l.status === 'spam'));

  return (
    <div className="min-h-screen bg-gray-50">
      <div className="bg-white border-b border-gray-200">
        <div className="mx-auto max-w-2xl px-4 py-8 sm:px-6">
          <div className="flex items-center gap-2 mb-1">
            <Link href="/dashboard" className="text-sm text-gray-400 hover:text-gray-600">← Dashboard</Link>
          </div>
          <h1 className="text-2xl font-bold text-gray-900">My Enquiries</h1>
          <p className="mt-1 text-sm text-gray-500">Track your livestock enquiries and seller responses.</p>
        </div>
      </div>

      <div className="mx-auto max-w-2xl px-4 py-6 sm:px-6">
        {/* Filter chips */}
        <div className="flex gap-2 mb-6 flex-wrap">
          {FILTERS.map((f) => (
            <button
              key={f.key}
              onClick={() => setFilter(f.key)}
              className={`rounded-full px-4 py-1.5 text-sm font-medium transition-colors ${
                filter === f.key
                  ? 'bg-green-600 text-white'
                  : 'bg-white border border-gray-200 text-gray-600 hover:bg-gray-50'
              }`}
            >
              {f.label}
              {f.key !== 'all' && (
                <span className={`ml-1.5 text-xs ${filter === f.key ? 'text-green-100' : 'text-gray-400'}`}>
                  {leads.filter((l) => l.status === f.key || (f.key === 'closed' && l.status === 'spam')).length}
                </span>
              )}
            </button>
          ))}
        </div>

        {error && (
          <div className="rounded-lg bg-red-50 border border-red-200 px-4 py-3 text-sm text-red-700 mb-4 flex items-center justify-between">
            {error}
            <button onClick={() => setError(null)} className="ml-4 text-red-400 hover:text-red-600">✕</button>
          </div>
        )}

        {loading ? (
          <div className="flex justify-center py-16">
            <div className="h-8 w-8 animate-spin rounded-full border-4 border-green-500 border-t-transparent" />
          </div>
        ) : visible.length === 0 ? (
          <div className="rounded-2xl bg-white border border-gray-100 p-12 text-center shadow-sm">
            <p className="text-4xl mb-3">📋</p>
            <p className="font-semibold text-gray-700">No enquiries here</p>
            <p className="text-sm text-gray-400 mt-1">
              {filter === 'all'
                ? "You haven't enquired about any livestock yet."
                : `No ${FILTERS.find((f) => f.key === filter)?.label.toLowerCase()} enquiries.`}
            </p>
            {filter === 'all' && (
              <Link
                href="/marketplace/livestock"
                className="mt-4 inline-block rounded-lg bg-green-600 px-5 py-2 text-sm font-semibold text-white hover:bg-green-700 transition"
              >
                Browse livestock
              </Link>
            )}
          </div>
        ) : (
          <ul className="space-y-3">
            {visible.map((lead) => {
              const s = STATUS_LABEL[lead.status] ?? { text: lead.status, cls: 'bg-gray-100 text-gray-500' };
              return (
                <li key={lead._id} className="rounded-xl bg-white border border-gray-100 shadow-sm p-4">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0 flex-1">
                      <Link
                        href={`/marketplace/livestock/${lead.listingId}`}
                        className="font-semibold text-gray-800 hover:text-green-700 transition text-sm leading-tight block truncate"
                      >
                        {lead.listingTitle}
                      </Link>
                      <p className="text-xs text-gray-400 mt-0.5">{timeAgo(lead.createdAt)}</p>
                    </div>
                    <span className={`shrink-0 rounded-full px-2.5 py-0.5 text-xs font-semibold ${s.cls}`}>
                      {s.text}
                    </span>
                  </div>

                  {/* Call / WhatsApp */}
                  {lead.sellerPhone && (
                    <div className="mt-3 flex gap-2">
                      <a
                        href={`tel:${lead.sellerPhone}`}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-gray-200 px-3 py-1.5 text-xs font-semibold text-gray-700 hover:bg-gray-50 transition"
                      >
                        📞 Call Seller
                      </a>
                      <a
                        href={`https://wa.me/91${lead.sellerPhone.replace(/\D/g, '').slice(-10)}?text=${encodeURIComponent(`Hi, I'm interested in ${lead.listingTitle} listed on KisaanMela.`)}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 rounded-lg border border-green-200 bg-green-50 px-3 py-1.5 text-xs font-semibold text-green-700 hover:bg-green-100 transition"
                      >
                        💬 WhatsApp
                      </a>
                      <Link
                        href={`/marketplace/livestock/${lead.listingId}`}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-gray-200 px-3 py-1.5 text-xs font-semibold text-gray-500 hover:bg-gray-50 transition"
                      >
                        👁 View
                      </Link>
                    </div>
                  )}

                  {/* Review */}
                  {lead.canRate && (
                    <ReviewInline lead={lead} onDone={handleReviewDone} />
                  )}
                  {!lead.canRate && lead.myRating && (
                    <p className="text-xs text-amber-500 font-medium mt-2">
                      {'★'.repeat(lead.myRating)}{'☆'.repeat(5 - lead.myRating)} Your rating
                    </p>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </div>
  );
}
