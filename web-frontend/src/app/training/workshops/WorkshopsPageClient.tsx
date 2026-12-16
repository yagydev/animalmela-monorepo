'use client';

import React, { useState } from 'react';
import {
  MagnifyingGlassIcon,
  CalendarIcon,
  ClockIcon,
  AcademicCapIcon,
  MapPinIcon,
  FunnelIcon,
} from '@heroicons/react/24/outline';

import { pastWorkshop as isPastWorkshop } from '@/lib/editorial';
import type { Workshop } from '@/lib/editorial';

const CATEGORIES = ['All', 'Crop Management', 'Livestock', 'Organic Farming', 'Technology', 'Finance'];
const MODES = ['All', 'Online', 'Offline', 'Hybrid'];

const categoryColors: Record<string, string> = {
  'Crop Management': 'bg-green-100 text-green-800',
  Livestock: 'bg-yellow-100 text-yellow-800',
  'Organic Farming': 'bg-lime-100 text-lime-800',
  Technology: 'bg-blue-100 text-blue-800',
  Finance: 'bg-purple-100 text-purple-800',
};

const modeColors: Record<string, string> = {
  Online: 'bg-sky-100 text-sky-800',
  Offline: 'bg-orange-100 text-orange-800',
  Hybrid: 'bg-teal-100 text-teal-800',
};

function formatDate(dateStr: string) {
  return new Date(dateStr).toLocaleDateString('en-IN', {
    timeZone: 'Asia/Kolkata', day: 'numeric',
    month: 'long',
    year: 'numeric',
  });
}

function WorkshopCard({ workshop, past }: { workshop: Workshop; past: boolean }) {
  return (
    <div
      className={`bg-white rounded-xl shadow-sm border border-gray-200 overflow-hidden hover:shadow-md transition-shadow flex flex-col ${past ? 'opacity-75' : ''}`}
    >
      {/* Card header */}
      <div className="bg-gradient-to-br from-green-50 to-green-100 p-5 border-b border-gray-100">
        <div className="flex flex-wrap gap-2 mb-3">
          <span
            className={`px-2 py-0.5 rounded-full text-xs font-medium ${
              categoryColors[workshop.category] ?? 'bg-gray-100 text-gray-700'
            }`}
          >
            {workshop.category}
          </span>
          <span
            className={`px-2 py-0.5 rounded-full text-xs font-medium ${
              modeColors[workshop.mode] ?? 'bg-gray-100 text-gray-700'
            }`}
          >
            {workshop.mode}
            {workshop.location ? ` · ${workshop.location}` : ''}
          </span>
        </div>
        <h3 className="text-lg font-semibold text-gray-900 leading-snug">{workshop.title}</h3>
      </div>
  
      {/* Card body */}
      <div className="p-5 flex flex-col flex-1">
        <p className="text-sm text-gray-600 mb-4 line-clamp-2">{workshop.description}</p>
  
        <div className="space-y-2 mb-4 text-sm text-gray-600">
          <div className="flex items-center gap-2">
            <AcademicCapIcon className="h-4 w-4 text-green-500 shrink-0" />
            <span>{workshop.instructor}</span>
          </div>
          <div className="flex items-center gap-2">
            <CalendarIcon className="h-4 w-4 text-green-500 shrink-0" />
            <span>{formatDate(workshop.date)}</span>
          </div>
          <div className="flex items-center gap-2">
            <ClockIcon className="h-4 w-4 text-green-500 shrink-0" />
            <span>
              {workshop.durationDays} {workshop.durationDays === 1 ? 'Day' : 'Days'}
            </span>
          </div>
          {workshop.location && (
            <div className="flex items-center gap-2">
              <MapPinIcon className="h-4 w-4 text-green-500 shrink-0" />
              <span>{workshop.location}</span>
            </div>
          )}
        </div>
  
        <a className="mb-3 text-sm text-green-800 underline" href={workshop.source}>Source · checked {workshop.checkedOn}</a>
        <div className="mt-auto flex items-center justify-between pt-4 border-t border-gray-100">
          <span
            className={`text-lg font-bold ${
              workshop.price === 0 ? 'text-green-600' : 'text-gray-900'
            }`}
          >
            {workshop.price === 0 ? 'Free' : `₹${workshop.price.toLocaleString()}`}
          </span>
          {past && workshop.recording ? (
            <a className="text-green-800 underline" href={workshop.recording}>Watch recording</a>
          ) : past ? (
            <span className="px-3 py-1 rounded-full bg-gray-100 text-gray-600 text-sm font-medium">Completed</span>
          ) : (
            <a
              href={workshop.registration}
              target="_blank"
              rel="noopener noreferrer"
              className="px-5 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700 transition-colors font-medium text-sm"
            >
              Registration details
            </a>
          )}
        </div>
      </div>
    </div>
  );
}

export default function WorkshopsPageClient({ workshops }: { workshops: Workshop[] }) {
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('All');
  const [modeFilter, setModeFilter] = useState('All');
  const [durationFilter, setDurationFilter] = useState('All');
  const [priceFilter, setPriceFilter] = useState('All');


  const filtered = workshops.filter((w) => {
    const matchSearch =
      w.title.toLowerCase().includes(search.toLowerCase()) ||
      w.instructor.toLowerCase().includes(search.toLowerCase());
    const matchCategory = categoryFilter === 'All' || w.category === categoryFilter;
    const matchMode = modeFilter === 'All' || w.mode === modeFilter;
    const matchDuration =
      durationFilter === 'All' ||
      (durationFilter === '1' && w.durationDays === 1) ||
      (durationFilter === '2' && w.durationDays === 2) ||
      (durationFilter === '3+' && w.durationDays >= 3);
    const matchPrice =
      priceFilter === 'All' ||
      (priceFilter === 'Free' && w.price === 0) ||
      (priceFilter === 'Paid' && w.price > 0);
    return matchSearch && matchCategory && matchMode && matchDuration && matchPrice;
  });

  const upcoming = filtered.filter((w) => !isPastWorkshop(w));
  const past = filtered.filter(w => isPastWorkshop(w) && !w.recording);
  const recorded = filtered.filter(w => isPastWorkshop(w) && w.recording);
  const allUpcoming = workshops.filter((w) => !isPastWorkshop(w));
  const freeCount = allUpcoming.filter((w) => w.price === 0).length;
  const onlineCount = allUpcoming.filter((w) => w.mode === 'Online').length;



  return (
    <div className="min-h-screen bg-gray-50">
      {/* Header */}
      <div className="bg-gradient-to-r from-green-600 to-green-800 text-white">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
          <h1 className="text-4xl font-bold mb-3">Training Workshops</h1>
          <p className="text-green-100 text-lg max-w-2xl">
            Hands-on training programs led by agricultural experts. Enhance your skills and grow your farm.
          </p>
          <div className="mt-6 flex flex-wrap gap-4 text-sm">
            <span className="bg-green-700 bg-opacity-60 rounded-full px-4 py-1">
              {allUpcoming.length} upcoming workshops
            </span>
            <span className="bg-green-700 bg-opacity-60 rounded-full px-4 py-1">
              {freeCount} free workshops
            </span>
            <span className="bg-green-700 bg-opacity-60 rounded-full px-4 py-1">
              {onlineCount} online workshops
            </span>
          </div>
        </div>
      </div>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {/* Filters */}
        <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6 mb-8">
          <div className="flex items-center gap-2 mb-4">
            <FunnelIcon className="h-5 w-5 text-green-600" />
            <h3 className="text-lg font-semibold text-gray-900">Filter Workshops</h3>
            <span className="ml-auto text-sm text-gray-500">{upcoming.length} upcoming</span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
            {/* Search */}
            <div className="lg:col-span-2 relative">
              <MagnifyingGlassIcon className="h-5 w-5 absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
              <input
                type="text"
                placeholder="Search workshops or instructors..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="w-full pl-10 pr-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-green-500 focus:border-green-500 text-sm"
              />
            </div>

            {/* Category */}
            <div>
              <select
                value={categoryFilter}
                onChange={(e) => setCategoryFilter(e.target.value)}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-green-500 text-sm"
              >
                {CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c === 'All' ? 'All Categories' : c}
                  </option>
                ))}
              </select>
            </div>

            {/* Mode */}
            <div>
              <select
                value={modeFilter}
                onChange={(e) => setModeFilter(e.target.value)}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-green-500 text-sm"
              >
                {MODES.map((m) => (
                  <option key={m} value={m}>
                    {m === 'All' ? 'All Modes' : m}
                  </option>
                ))}
              </select>
            </div>

            {/* Duration */}
            <div>
              <select
                value={durationFilter}
                onChange={(e) => setDurationFilter(e.target.value)}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-green-500 text-sm"
              >
                <option value="All">Any Duration</option>
                <option value="1">1 Day</option>
                <option value="2">2 Days</option>
                <option value="3+">3+ Days</option>
              </select>
            </div>
          </div>

          {/* Price toggle */}
          <div className="mt-4 flex items-center gap-3">
            <span className="text-sm font-medium text-gray-700">Price:</span>
            {['All', 'Free', 'Paid'].map((p) => (
              <button
                key={p}
                onClick={() => setPriceFilter(p)}
                className={`px-4 py-1.5 rounded-full text-sm font-medium transition-colors ${
                  priceFilter === p
                    ? 'bg-green-600 text-white'
                    : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
                }`}
              >
                {p}
              </button>
            ))}
          </div>
        </div>

        {/* Workshop Cards */}
        {upcoming.length > 0 ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {upcoming.map((workshop) => (
              <WorkshopCard key={workshop.slug} workshop={workshop} past={false} />
            ))}
          </div>
        ) : (
          <div className="text-center py-20">
            <AcademicCapIcon className="h-16 w-16 text-gray-300 mx-auto mb-4" />
            <h3 className="text-xl font-semibold text-gray-700 mb-2">No upcoming workshops match</h3>
            <p className="text-gray-500 mb-6">
              Try other filters, or ask us on WhatsApp at +91-9999778321.
            </p>
            <button
              onClick={() => {
                setSearch('');
                setCategoryFilter('All');
                setModeFilter('All');
                setDurationFilter('All');
                setPriceFilter('All');
              }}
              className="px-6 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700 transition-colors"
            >
              Clear All Filters
            </button>
          </div>
        )}

        {recorded.length > 0 && (
          <section className="mt-14">
            <h2 className="mb-4 text-2xl font-bold">Recorded workshops</h2>
            <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
              {recorded.map(w => <WorkshopCard key={w.slug} workshop={w} past />)}
            </div>
          </section>
        )}
        {past.length > 0 && (
          <section className="mt-14" aria-labelledby="past-workshops">
            <h2 id="past-workshops" className="text-2xl font-bold text-gray-900 mb-2">Completed workshops</h2>
            <p className="text-gray-600 mb-6">These have already taken place and are kept here for reference.</p>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {past.map((workshop) => (
                <WorkshopCard key={workshop.slug} workshop={workshop} past />
              ))}
            </div>
          </section>
        )}
      </div>

    </div>
  );
}
