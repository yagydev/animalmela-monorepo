'use client';

import React, { useState, useEffect, useCallback } from 'react';
import Link from 'next/link';

type SavedListing = {
  _id: string;
  name: string;
  price: number;
  images: string[];
  location: string;
  category: string;
  specifications?: { animalType?: string; breed?: string; age?: number; ageUnit?: string };
  sellerId?: { name: string; rating?: number; ratingCount?: number };
  createdAt: string;
};

function lakh(n: number) {
  if (n >= 100000) return `₹${(n / 100000).toFixed(2)}L`;
  if (n >= 1000) return `₹${(n / 1000).toFixed(0)}K`;
  return `₹${n}`;
}

export default function FavoritesPage() {
  const [listings, setListings] = useState<SavedListing[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [unsaving, setUnsaving] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch('/api/marketplace/livestock/saved');
      if (res.status === 401) { setError('Sign in to view your saved listings.'); return; }
      if (!res.ok) throw new Error('Failed to load');
      const j = await res.json();
      setListings(j.success ? (j.data ?? []) : []);
    } catch {
      setError('Could not load saved listings.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  const handleUnsave = async (id: string) => {
    setUnsaving(id);
    try {
      const res = await fetch(`/api/marketplace/livestock/${id}/save`, { method: 'POST' });
      if (res.ok) {
        setListings((prev) => prev.filter((l) => l._id !== id));
      }
    } catch {
      // silent
    }
    setUnsaving(null);
  };

  return (
    <div className="min-h-screen bg-gray-50">
      <div className="bg-white border-b border-gray-200">
        <div className="mx-auto max-w-5xl px-4 py-8 sm:px-6">
          <Link href="/marketplace/livestock" className="text-sm font-medium text-green-800 hover:underline">
            ← Livestock marketplace
          </Link>
          <h1 className="mt-3 text-3xl font-extrabold text-gray-900">❤️ Saved Listings</h1>
          <p className="mt-1 text-sm text-gray-500">
            Livestock you saved to compare or revisit.
          </p>
        </div>
      </div>

      <div className="mx-auto max-w-5xl px-4 py-8 sm:px-6">
        {error && (
          <div className="mb-6 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
            {error}
            {error.includes('Sign in') && (
              <Link href="/auth/login" className="ml-2 font-semibold underline">Sign in</Link>
            )}
          </div>
        )}

        {loading ? (
          <div className="text-center py-16 text-gray-400">Loading saved listings…</div>
        ) : listings.length === 0 && !error ? (
          <div className="rounded-2xl bg-white border border-dashed border-gray-300 p-14 text-center">
            <p className="text-5xl mb-3">🤍</p>
            <p className="font-semibold text-gray-700 text-lg">No saved listings</p>
            <p className="text-sm text-gray-500 mt-1">
              Tap the ❤️ heart on any livestock listing to save it here.
            </p>
            <div className="mt-6">
              <Link href="/marketplace/livestock"
                className="rounded-xl bg-green-600 px-6 py-2.5 text-sm font-bold text-white hover:bg-green-700 transition">
                Browse Livestock
              </Link>
            </div>
          </div>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {listings.map((item) => (
              <div key={item._id} className="rounded-2xl bg-white border border-gray-200 overflow-hidden flex flex-col">
                {/* Image */}
                <div className="relative aspect-[4/3] bg-gray-100">
                  {item.images?.[0] ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={item.images[0]}
                      alt={item.name}
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    <div className="h-full w-full flex items-center justify-center text-5xl">🐄</div>
                  )}
                  <button
                    onClick={() => handleUnsave(item._id)}
                    disabled={unsaving === item._id}
                    className="absolute top-2 right-2 rounded-full bg-white/90 p-1.5 shadow hover:bg-red-50 transition"
                    title="Remove from saved"
                  >
                    {unsaving === item._id ? (
                      <span className="text-xs text-gray-400">…</span>
                    ) : (
                      <span className="text-lg">❤️</span>
                    )}
                  </button>
                </div>

                {/* Info */}
                <div className="p-4 flex-1 flex flex-col">
                  <p className="text-xs font-bold uppercase text-gray-400 mb-1">
                    🐄 {item.specifications?.animalType ?? item.category}
                    {item.specifications?.breed ? ` · ${item.specifications.breed}` : ''}
                  </p>
                  <h3 className="font-bold text-gray-900 leading-snug">{item.name}</h3>
                  <p className="text-sm text-gray-500 mt-0.5">📍 {item.location}</p>

                  <div className="mt-auto pt-4 flex items-center justify-between">
                    <span className="text-lg font-extrabold text-green-700">{lakh(item.price)}</span>
                    <Link
                      href={`/marketplace/livestock/${item._id}`}
                      className="rounded-lg bg-green-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-green-700 transition"
                    >
                      View →
                    </Link>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
