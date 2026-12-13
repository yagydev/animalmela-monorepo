'use client';

import { useState, useEffect, useCallback } from 'react';
import Link from 'next/link';

type Listing = {
  _id: string;
  name: string;
  price: number;
  images: string[];
  location: string;
  status: 'pending' | 'approved' | 'rejected' | 'sold';
  category: string;
  createdAt: string;
  viewsCount?: number;
  leadsCount?: number;
};

const STATUS_LABEL: Record<string, string> = {
  pending: 'Pending Review',
  approved: 'Live',
  rejected: 'Rejected',
  sold: 'Sold',
};

const STATUS_COLOR: Record<string, string> = {
  pending: 'bg-yellow-100 text-yellow-800',
  approved: 'bg-green-100 text-green-800',
  rejected: 'bg-red-100 text-red-800',
  sold: 'bg-gray-100 text-gray-600',
};

function formatDate(iso: string) {
  return new Date(iso).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
}

function lakh(n: number) { return `₹${(n / 100000).toFixed(2)} L`; }

function ProgressBar({ status }: { status: string }) {
  const steps = ['pending', 'approved'];
  const idx = steps.indexOf(status);
  if (status === 'rejected') return null;
  return (
    <div className="flex items-center gap-1 mt-2">
      {steps.map((s, i) => (
        <div key={s} className={`flex-1 h-1.5 rounded-full transition-colors ${i <= idx ? 'bg-green-500' : 'bg-gray-200'}`} />
      ))}
      <span className="ml-2 text-xs text-gray-400 whitespace-nowrap">
        {status === 'pending' ? 'Under review' : 'Live ✓'}
      </span>
    </div>
  );
}

export default function MyListingsPage() {
  const [listings, setListings] = useState<Listing[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState<'all' | 'livestock'>('all');
  const [confirmDelete, setConfirmDelete] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [deleting, setDeleting] = useState<string | null>(null);
  const [markingSold, setMarkingSold] = useState<string | null>(null);

  const reload = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch('/api/marketplace/livestock/mine');
      if (res.status === 401) { setError('Sign in to manage your listings.'); return; }
      if (!res.ok) throw new Error('Failed to load');
      const j = await res.json();
      setListings(j.success ? (j.data ?? []) : []);
    } catch {
      setError('Could not load listings. Please try again.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { reload(); }, [reload]);

  async function handleDelete(id: string) {
    setDeleting(id);
    try {
      const res = await fetch(`/api/marketplace/livestock/${id}`, { method: 'DELETE' });
      if (res.ok) {
        setListings((prev) => prev.filter((l) => l._id !== id));
      } else {
        const j = await res.json().catch(() => ({}));
        setError(j.error || 'Delete failed');
      }
    } catch {
      setError('Delete failed');
    }
    setConfirmDelete(null);
    setDeleting(null);
  }

  async function handleMarkSold(id: string) {
    setMarkingSold(id);
    try {
      const res = await fetch(`/api/marketplace/livestock/${id}/sold`, { method: 'POST' });
      if (res.ok) {
        setListings((prev) => prev.map((l) => l._id === id ? { ...l, status: 'sold' } : l));
      } else {
        const j = await res.json().catch(() => ({}));
        setError(j.error || 'Could not mark as sold');
      }
    } catch {
      setError('Could not mark as sold');
    }
    setMarkingSold(null);
  }

  const visible = listings.filter((l) => filter === 'all' || l.category === filter);

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Header */}
      <div className="bg-white border-b border-gray-200">
        <div className="mx-auto max-w-3xl px-4 py-8 sm:px-6">
          <Link href="/marketplace/livestock" className="text-sm font-medium text-green-800 hover:underline">
            ← Livestock marketplace
          </Link>
          <h1 className="mt-3 text-3xl font-extrabold text-gray-900">📋 My Listings</h1>
          <p className="mt-1 text-sm text-gray-500">Track the status of your livestock listings.</p>

          <div className="mt-4 flex gap-2">
            {(['all', 'livestock'] as const).map((f) => {
              const count = f === 'all' ? listings.length : listings.filter(l => l.category === f).length;
              return (
                <button key={f} onClick={() => setFilter(f)}
                  className={`rounded-full px-4 py-1.5 text-sm font-semibold transition ${filter === f ? 'bg-green-600 text-white' : 'bg-gray-100 text-gray-600 hover:bg-gray-200'}`}>
                  {f === 'all' ? `All (${count})` : `🐄 Livestock (${count})`}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      <div className="mx-auto max-w-3xl px-4 py-8 sm:px-6 space-y-4">

        {error && (
          <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700 flex items-center justify-between">
            <span>{error}</span>
            <button onClick={() => setError(null)} className="ml-4 text-red-400 hover:text-red-600">✕</button>
          </div>
        )}

        {loading ? (
          <div className="text-center py-16 text-gray-400">Loading your listings…</div>
        ) : visible.length === 0 ? (
          <div className="rounded-2xl bg-white border border-dashed border-gray-300 p-12 text-center">
            <p className="text-4xl mb-3">📭</p>
            <p className="font-semibold text-gray-700">No listings yet</p>
            <p className="text-sm text-gray-500 mt-1">Post your first livestock listing and track its approval here.</p>
            <div className="mt-6 flex justify-center">
              <Link href="/marketplace/livestock/sell"
                className="rounded-xl bg-green-600 px-6 py-2.5 text-sm font-bold text-white hover:bg-green-700 transition">
                🐄 List Livestock
              </Link>
            </div>
          </div>
        ) : (
          <>
            {visible.map((item) => (
              <div key={item._id} className="rounded-2xl bg-white border border-gray-200 overflow-hidden">
                <div className="p-5">
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="text-xs font-bold uppercase text-gray-400">🐄 {item.category}</span>
                        <span className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold ${STATUS_COLOR[item.status] ?? 'bg-gray-100 text-gray-700'}`}>
                          {item.status === 'approved' && <span className="mr-1 h-1.5 w-1.5 rounded-full bg-green-500 animate-pulse" />}
                          {STATUS_LABEL[item.status] ?? item.status}
                        </span>
                      </div>
                      <h3 className="mt-1 font-bold text-gray-900 truncate">{item.name}</h3>
                      <p className="text-sm text-gray-500">{item.location} · {lakh(item.price)} · {formatDate(item.createdAt)}</p>
                      {(item.status === 'approved' || item.status === 'sold') && (
                        <div className="mt-1.5 flex items-center gap-3 text-xs text-gray-400">
                          <span title="Total views">👁 {item.viewsCount ?? 0} views</span>
                          <span title="Buyer enquiries">💬 {item.leadsCount ?? 0} enquiries</span>
                        </div>
                      )}
                    </div>
                    <div className="text-right flex-shrink-0">
                      <p className="text-lg font-extrabold text-green-700">{lakh(item.price)}</p>
                    </div>
                  </div>

                  <ProgressBar status={item.status} />

                  <div className="mt-4 flex flex-wrap gap-2">
                    {item.status === 'approved' && (
                      <Link href={`/marketplace/livestock/${item._id}`}
                        className="rounded-lg border border-green-200 bg-green-50 px-3 py-1.5 text-xs font-semibold text-green-700 hover:bg-green-100 transition">
                        👁 View Live Listing
                      </Link>
                    )}
                    {item.status !== 'sold' && (
                      <Link href={`/marketplace/livestock/sell?edit=${item._id}`}
                        className="rounded-lg border border-gray-200 px-3 py-1.5 text-xs font-semibold text-gray-700 hover:bg-gray-50 transition">
                        ✏️ Edit
                      </Link>
                    )}
                    {item.status === 'approved' && (
                      <button
                        onClick={() => handleMarkSold(item._id)}
                        disabled={markingSold === item._id}
                        className="rounded-lg border border-blue-200 bg-blue-50 px-3 py-1.5 text-xs font-semibold text-blue-700 hover:bg-blue-100 transition disabled:opacity-60">
                        {markingSold === item._id ? 'Marking…' : '✅ Mark as Sold'}
                      </button>
                    )}
                    {confirmDelete === item._id ? (
                      <div className="flex items-center gap-2">
                        <span className="text-xs text-red-600 font-semibold">Delete this listing?</span>
                        <button
                          onClick={() => handleDelete(item._id)}
                          disabled={deleting === item._id}
                          className="rounded-lg bg-red-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-red-700 transition disabled:opacity-60">
                          {deleting === item._id ? 'Deleting…' : 'Yes, delete'}
                        </button>
                        <button onClick={() => setConfirmDelete(null)} className="rounded-lg border border-gray-200 px-3 py-1.5 text-xs font-semibold text-gray-600 hover:bg-gray-50 transition">Cancel</button>
                      </div>
                    ) : (
                      <button onClick={() => setConfirmDelete(item._id)}
                        className="rounded-lg border border-red-100 px-3 py-1.5 text-xs font-semibold text-red-500 hover:bg-red-50 transition">
                        🗑 Delete
                      </button>
                    )}
                  </div>
                </div>
              </div>
            ))}

            <div className="flex justify-center pt-4">
              <Link href="/marketplace/livestock/sell"
                className="rounded-xl border border-green-200 bg-green-50 px-5 py-2.5 text-sm font-bold text-green-700 hover:bg-green-100 transition">
                + List More Livestock
              </Link>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
