'use client';

import { useState, useMemo } from 'react';
import Link from 'next/link';
import { STATIC_NEWS_ARTICLES } from '@/data/staticNews';

const FARMER_STORIES = STATIC_NEWS_ARTICLES.filter((a) => a.category === 'farmer-stories');

function unique(arr: string[]) {
  const seen: Record<string, boolean> = {};
  return arr.filter((x) => { if (seen[x]) return false; seen[x] = true; return true; }).sort();
}

const STATES = unique(
  FARMER_STORIES.flatMap((a) => a.tags.filter((t) =>
    ['Rajasthan', 'Maharashtra', 'Madhya Pradesh', 'Telangana', 'Uttar Pradesh', 'Karnataka', 'Punjab', 'Haryana', 'Gujarat'].includes(t)
  ))
);

const CROPS = unique(
  FARMER_STORIES.flatMap((a) => a.tags.filter((t) =>
    ['Tomato', 'Grapes', 'Soybean', 'Millets', 'Wheat', 'Groundnut', 'Dairy', 'Organic', 'Drip Irrigation'].includes(t)
  ))
);

function getImage(a: (typeof FARMER_STORIES)[0]): string {
  if (!a.image) return 'https://images.unsplash.com/photo-1574943320219-553eb213f72d?w=800&h=500&fit=crop';
  if (typeof a.image === 'string') return a.image;
  return (a.image as { url: string }).url || '';
}

function getKey(a: (typeof FARMER_STORIES)[0]) { return a.slug || a.id || ''; }

const STAT_CARDS = [
  { value: '150+', label: 'Farmer stories' },
  { value: '24', label: 'States covered' },
  { value: '3×', label: 'Avg income increase' },
  { value: '₹2L+', label: 'Avg annual income' },
];

export default function FarmerStoriesPage() {
  const [search, setSearch] = useState('');
  const [state, setState] = useState('');
  const [crop, setCrop] = useState('');

  const featured = FARMER_STORIES.find((a) => a.featured) ?? FARMER_STORIES[0];

  const filtered = useMemo(() => {
    const q = search.toLowerCase();
    return FARMER_STORIES.filter((a) => {
      if (state && !a.tags.includes(state)) return false;
      if (crop && !a.tags.includes(crop)) return false;
      if (q && !a.title.toLowerCase().includes(q) && !a.excerpt.toLowerCase().includes(q) && !a.tags.some((t) => t.toLowerCase().includes(q))) return false;
      return true;
    });
  }, [search, state, crop]);

  return (
    <div className="min-h-screen bg-gradient-to-b from-green-50/60 to-gray-50">
      {/* Header */}
      <div className="bg-white border-b border-green-100">
        <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
          <p className="text-sm font-semibold uppercase tracking-wide text-green-700">👨‍🌾 KisaanMela</p>
          <h1 className="mt-2 text-3xl font-extrabold text-gray-900 sm:text-4xl">Farmer Success Stories</h1>
          <p className="mt-3 max-w-2xl text-gray-600">
            Real farmers, real transformations. Discover how growers across India are doubling and tripling their incomes through new techniques, government schemes, and community support.
          </p>

          {/* Stats */}
          <div className="mt-8 grid grid-cols-2 gap-4 sm:grid-cols-4">
            {STAT_CARDS.map((s) => (
              <div key={s.label} className="rounded-2xl bg-green-50 border border-green-100 px-5 py-4 text-center">
                <p className="text-2xl font-extrabold text-green-700">{s.value}</p>
                <p className="mt-1 text-xs text-gray-500">{s.label}</p>
              </div>
            ))}
          </div>
        </div>
      </div>

      <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
        {/* Featured story hero */}
        {featured && (
          <Link href={`/news/${getKey(featured)}`} className="group mb-10 flex flex-col overflow-hidden rounded-3xl bg-white shadow-sm ring-1 ring-gray-200 hover:shadow-md transition sm:flex-row">
            <div className="relative h-56 shrink-0 overflow-hidden sm:h-auto sm:w-2/5">
              <img
                src={getImage(featured)}
                alt=""
                className="h-full w-full object-cover transition group-hover:scale-[1.02]"
                onError={(e) => { (e.currentTarget as HTMLImageElement).src = 'https://images.unsplash.com/photo-1574943320219-553eb213f72d?w=800&h=500&fit=crop'; }}
              />
              <span className="absolute left-3 top-3 rounded-full bg-green-600 px-3 py-1 text-xs font-bold text-white">⭐ Featured Story</span>
            </div>
            <div className="flex flex-col justify-center p-6 sm:p-10">
              <div className="flex flex-wrap gap-2 mb-3">
                {featured.tags.slice(0, 4).map((tag) => (
                  <span key={tag} className="rounded-full bg-green-100 px-2 py-0.5 text-xs font-medium text-green-800">{tag}</span>
                ))}
              </div>
              <h2 className="text-xl font-bold text-gray-900 group-hover:text-green-700 transition sm:text-2xl">{featured.title}</h2>
              <p className="mt-3 text-gray-600 leading-relaxed">{featured.excerpt}</p>
              <div className="mt-4 flex items-center gap-3 text-sm text-gray-500">
                <span>{featured.readTime}</span>
                <span>·</span>
                <span>{new Date(featured.publishedAt).toLocaleDateString('en-IN', { day: 'numeric', month: 'long', year: 'numeric' })}</span>
              </div>
              <span className="mt-5 inline-flex items-center text-sm font-semibold text-green-700 group-hover:underline">Read the full story →</span>
            </div>
          </Link>
        )}

        {/* Search + filters */}
        <div className="mb-8 flex flex-col gap-3 sm:flex-row sm:items-center">
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search stories, crops, techniques…"
            className="flex-1 rounded-xl border border-gray-300 px-4 py-3 text-sm focus:border-green-500 focus:outline-none focus:ring-2 focus:ring-green-500/30"
          />
          <select
            value={state}
            onChange={(e) => setState(e.target.value)}
            className="rounded-xl border border-gray-300 px-4 py-3 text-sm focus:border-green-500 focus:outline-none"
          >
            <option value="">All states</option>
            {STATES.map((s) => <option key={s} value={s}>{s}</option>)}
          </select>
          <select
            value={crop}
            onChange={(e) => setCrop(e.target.value)}
            className="rounded-xl border border-gray-300 px-4 py-3 text-sm focus:border-green-500 focus:outline-none"
          >
            <option value="">All topics</option>
            {CROPS.map((c) => <option key={c} value={c}>{c}</option>)}
          </select>
          {(search || state || crop) && (
            <button
              onClick={() => { setSearch(''); setState(''); setCrop(''); }}
              className="rounded-xl border border-gray-300 px-4 py-3 text-sm font-medium text-gray-600 hover:bg-gray-50"
            >
              Clear
            </button>
          )}
        </div>

        {/* Count */}
        <p className="mb-5 text-sm text-gray-500">
          {filtered.length === FARMER_STORIES.length
            ? `${FARMER_STORIES.length} stories`
            : `${filtered.length} of ${FARMER_STORIES.length} stories`}
        </p>

        {/* Story grid */}
        {filtered.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-gray-300 bg-white p-12 text-center text-gray-500">
            <p className="text-lg font-medium text-gray-800">No stories match your filters</p>
            <button onClick={() => { setSearch(''); setState(''); setCrop(''); }} className="mt-3 text-sm text-green-700 hover:underline">Clear filters</button>
          </div>
        ) : (
          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {filtered.map((story) => (
              <Link
                key={getKey(story)}
                href={`/news/${getKey(story)}`}
                className="group flex flex-col overflow-hidden rounded-2xl bg-white shadow-sm ring-1 ring-gray-200 hover:shadow-md hover:ring-green-200 transition"
              >
                <div className="relative h-48 overflow-hidden bg-gray-100">
                  <img
                    src={getImage(story)}
                    alt=""
                    className="h-full w-full object-cover transition group-hover:scale-[1.03] duration-300"
                    onError={(e) => { (e.currentTarget as HTMLImageElement).src = 'https://images.unsplash.com/photo-1574943320219-553eb213f72d?w=800&h=500&fit=crop'; }}
                  />
                  {story.featured && (
                    <span className="absolute left-2 top-2 rounded-full bg-amber-500 px-2 py-0.5 text-xs font-bold text-white">⭐ Featured</span>
                  )}
                  {story.views && story.views > 20000 && (
                    <span className="absolute right-2 top-2 rounded-full bg-black/60 px-2 py-0.5 text-xs font-semibold text-white">
                      🔥 {(story.views / 1000).toFixed(0)}k reads
                    </span>
                  )}
                </div>
                <div className="flex flex-1 flex-col p-5">
                  <div className="flex flex-wrap gap-1.5 mb-3">
                    {story.tags.slice(0, 3).map((tag) => (
                      <span key={tag} className="rounded-full bg-green-50 px-2 py-0.5 text-xs font-medium text-green-700 ring-1 ring-green-200">{tag}</span>
                    ))}
                  </div>
                  <h3 className="text-base font-bold text-gray-900 leading-snug group-hover:text-green-700 transition line-clamp-2">
                    {story.title}
                  </h3>
                  <p className="mt-2 text-sm text-gray-500 leading-relaxed line-clamp-3 flex-1">{story.excerpt}</p>
                  <div className="mt-4 flex items-center justify-between text-xs text-gray-400">
                    <span>{story.readTime}</span>
                    <span>{new Date(story.publishedAt).toLocaleDateString('en-IN', { month: 'short', year: 'numeric' })}</span>
                  </div>
                </div>
              </Link>
            ))}
          </div>
        )}

        {/* CTA */}
        <div className="mt-12 rounded-2xl bg-green-700 px-8 py-10 text-center text-white">
          <h2 className="text-2xl font-bold">Share your farming story</h2>
          <p className="mt-2 text-green-100 max-w-xl mx-auto">Inspire thousands of farmers across India. If you've tried a new technique or scheme and seen results, we'd love to feature you.</p>
          <Link
            href="/contact"
            className="mt-6 inline-block rounded-xl bg-white px-7 py-3 text-sm font-bold text-green-800 hover:bg-green-50 transition"
          >
            Submit your story
          </Link>
        </div>

        <div className="mt-8">
          <Link href="/news" className="text-sm font-medium text-green-700 hover:underline">← Back to all news</Link>
        </div>
      </div>
    </div>
  );
}
