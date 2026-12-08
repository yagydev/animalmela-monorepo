'use client';

import { useState, useEffect, useCallback } from 'react';
import Link from 'next/link';
import {
  getListings, deleteListing, updateListingStatus, simulateReview,
  type LocalListing, STATUS_LABEL, STATUS_COLOR,
} from '@/lib/localListings';

function formatDate(iso: string) {
  return new Date(iso).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
}

function lakh(n: number) { return `₹${(n / 100000).toFixed(2)} L`; }

function StatusBadge({ status }: { status: LocalListing['status'] }) {
  return (
    <span className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold ${STATUS_COLOR[status]}`}>
      {status === 'approved' && <span className="mr-1 h-1.5 w-1.5 rounded-full bg-green-500 animate-pulse" />}
      {STATUS_LABEL[status]}
    </span>
  );
}

function ProgressBar({ status }: { status: LocalListing['status'] }) {
  const steps: LocalListing['status'][] = ['pending', 'under_review', 'approved'];
  const idx = steps.indexOf(status);
  if (status === 'rejected' || status === 'draft') return null;
  return (
    <div className="flex items-center gap-1 mt-2">
      {steps.map((s, i) => (
        <div key={s} className={`flex-1 h-1.5 rounded-full transition-colors ${i <= idx ? 'bg-green-500' : 'bg-gray-200'}`} />
      ))}
      <span className="ml-2 text-xs text-gray-400 whitespace-nowrap">
        {status === 'pending' ? 'Step 1/3' : status === 'under_review' ? 'Step 2/3' : 'Live ✓'}
      </span>
    </div>
  );
}

export default function MyListingsPage() {
  const [listings, setListings] = useState<LocalListing[]>([]);
  const [filter, setFilter] = useState<'all' | 'equipment' | 'livestock'>('all');
  const [confirmDelete, setConfirmDelete] = useState<string | null>(null);

  const reload = useCallback(() => setListings(getListings()), []);

  useEffect(() => {
    reload();
    // Poll every 2s to pick up simulateReview status changes
    const interval = setInterval(reload, 2000);
    return () => clearInterval(interval);
  }, [reload]);

  function handleDelete(id: string) {
    deleteListing(id);
    setConfirmDelete(null);
    reload();
  }

  function handleDemoApprove(id: string) {
    updateListingStatus(id, 'approved', 'Approved by admin — listing is now live.');
    reload();
  }

  function handleDemoReject(id: string) {
    updateListingStatus(id, 'rejected', 'Please add more details and clearer photos.');
    reload();
  }

  function handleResubmit(id: string) {
    updateListingStatus(id, 'pending');
    simulateReview(id);
    reload();
  }

  const visible = listings.filter((l) => filter === 'all' || l.type === filter);

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Header */}
      <div className="bg-white border-b border-gray-200">
        <div className="mx-auto max-w-3xl px-4 py-8 sm:px-6">
          <h1 className="text-3xl font-extrabold text-gray-900">📋 My Listings</h1>
          <p className="mt-1 text-sm text-gray-500">Track the status of your posted equipment and livestock.</p>

          <div className="mt-4 flex gap-2">
            {(['all', 'equipment', 'livestock'] as const).map((f) => (
              <button key={f} onClick={() => setFilter(f)}
                className={`rounded-full px-4 py-1.5 text-sm font-semibold transition ${filter === f ? 'bg-green-600 text-white' : 'bg-gray-100 text-gray-600 hover:bg-gray-200'}`}>
                {f === 'all' ? `All (${listings.length})` : f === 'equipment' ? `🚜 Equipment (${listings.filter(l => l.type === 'equipment').length})` : `🐄 Livestock (${listings.filter(l => l.type === 'livestock').length})`}
              </button>
            ))}
          </div>
        </div>
      </div>

      <div className="mx-auto max-w-3xl px-4 py-8 sm:px-6 space-y-4">

        {visible.length === 0 && (
          <div className="rounded-2xl bg-white border border-dashed border-gray-300 p-12 text-center">
            <p className="text-4xl mb-3">📭</p>
            <p className="font-semibold text-gray-700">No listings yet</p>
            <p className="text-sm text-gray-500 mt-1">Post equipment or livestock and track approval here.</p>
            <div className="mt-6 flex justify-center gap-3">
              <Link href="/marketplace/equipment/sell"
                className="rounded-xl bg-green-600 px-5 py-2.5 text-sm font-bold text-white hover:bg-green-700 transition">
                🚜 List Equipment
              </Link>
              <Link href="/marketplace/livestock/sell"
                className="rounded-xl border border-green-600 px-5 py-2.5 text-sm font-bold text-green-700 hover:bg-green-50 transition">
                🐄 List Livestock
              </Link>
            </div>
          </div>
        )}

        {visible.map((item) => (
          <div key={item.id} className="rounded-2xl bg-white border border-gray-200 overflow-hidden">
            <div className="p-5">
              {/* Top row */}
              <div className="flex items-start justify-between gap-3">
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="text-xs font-bold uppercase text-gray-400">{item.type === 'equipment' ? '🚜' : '🐄'} {item.type}</span>
                    <StatusBadge status={item.status} />
                  </div>
                  <h3 className="mt-1 font-bold text-gray-900 truncate">{item.name}</h3>
                  <p className="text-sm text-gray-500">{item.location}, {item.state} · {lakh(item.price)} · {formatDate(item.submittedAt)}</p>
                </div>
                <div className="text-right flex flex-col items-end gap-1">
                  <p className="text-lg font-extrabold text-green-700">{lakh(item.price)}</p>
                  <p className="text-xs text-gray-400">{item.condition}</p>
                </div>
              </div>

              {/* Progress bar */}
              <ProgressBar status={item.status} />

              {/* Review note */}
              {item.reviewNote && (
                <div className={`mt-3 rounded-xl px-3 py-2 text-xs ${item.status === 'rejected' ? 'bg-red-50 text-red-700' : 'bg-blue-50 text-blue-700'}`}>
                  <span className="font-semibold">Note:</span> {item.reviewNote}
                </div>
              )}

              {/* Action buttons */}
              <div className="mt-4 flex flex-wrap gap-2">
                {/* View */}
                {item.status === 'approved' && (
                  <Link href={`/marketplace/${item.type}/${item.id}`}
                    className="rounded-lg border border-green-200 bg-green-50 px-3 py-1.5 text-xs font-semibold text-green-700 hover:bg-green-100 transition">
                    👁 View Live Listing
                  </Link>
                )}

                {/* Edit */}
                {(item.status === 'draft' || item.status === 'rejected') && (
                  <Link href={`/marketplace/${item.type}/sell?edit=${item.id}`}
                    className="rounded-lg border border-gray-200 px-3 py-1.5 text-xs font-semibold text-gray-700 hover:bg-gray-50 transition">
                    ✏️ Edit
                  </Link>
                )}

                {/* Resubmit after rejection */}
                {item.status === 'rejected' && (
                  <button onClick={() => handleResubmit(item.id)}
                    className="rounded-lg border border-blue-200 bg-blue-50 px-3 py-1.5 text-xs font-semibold text-blue-700 hover:bg-blue-100 transition">
                    🔄 Resubmit
                  </button>
                )}

                {/* Delete */}
                {confirmDelete === item.id ? (
                  <div className="flex items-center gap-2">
                    <span className="text-xs text-red-600 font-semibold">Delete this listing?</span>
                    <button onClick={() => handleDelete(item.id)} className="rounded-lg bg-red-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-red-700 transition">Yes, delete</button>
                    <button onClick={() => setConfirmDelete(null)} className="rounded-lg border border-gray-200 px-3 py-1.5 text-xs font-semibold text-gray-600 hover:bg-gray-50 transition">Cancel</button>
                  </div>
                ) : (
                  <button onClick={() => setConfirmDelete(item.id)}
                    className="rounded-lg border border-red-100 px-3 py-1.5 text-xs font-semibold text-red-500 hover:bg-red-50 transition">
                    🗑 Delete
                  </button>
                )}

                {/* Demo admin controls */}
                {(item.status === 'pending' || item.status === 'under_review') && (
                  <div className="ml-auto flex gap-2 border-l pl-2">
                    <span className="text-xs text-gray-300 self-center">Demo:</span>
                    <button onClick={() => handleDemoApprove(item.id)}
                      className="rounded-lg bg-green-100 px-2 py-1 text-xs font-semibold text-green-700 hover:bg-green-200 transition">
                      ✓ Approve
                    </button>
                    <button onClick={() => handleDemoReject(item.id)}
                      className="rounded-lg bg-red-100 px-2 py-1 text-xs font-semibold text-red-600 hover:bg-red-200 transition">
                      ✗ Reject
                    </button>
                  </div>
                )}
              </div>
            </div>
          </div>
        ))}

        {visible.length > 0 && (
          <div className="flex justify-center gap-3 pt-4">
            <Link href="/marketplace/equipment/sell"
              className="rounded-xl border border-green-200 bg-green-50 px-5 py-2.5 text-sm font-bold text-green-700 hover:bg-green-100 transition">
              + List More Equipment
            </Link>
            <Link href="/marketplace/livestock/sell"
              className="rounded-xl border border-green-200 bg-green-50 px-5 py-2.5 text-sm font-bold text-green-700 hover:bg-green-100 transition">
              + List More Livestock
            </Link>
          </div>
        )}
      </div>
    </div>
  );
}
