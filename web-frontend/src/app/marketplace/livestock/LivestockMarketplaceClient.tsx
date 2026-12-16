'use client';

import { Suspense, useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { MagnifyingGlassIcon } from '@heroicons/react/24/outline';
import {
  LivestockAnimalCard,
  LivestockFilters,
  CompareBar,
  CompareModal,
  type LivestockFilterState,
  type LivestockListingCard,
  type CompareItem,
} from '@/components/marketplace/livestock';
import { ANIMAL_TYPES } from '@/lib/livestock/livestockSpecifications';
import { useTranslation } from '@/lib/useTranslation';
import { getListings, type LocalListing } from '@/lib/localListings';

const STATIC_LIVESTOCK: LivestockListingCard[] = [
  {
    _id: 'static-hf-cow-punjab-1',
    name: 'HF Cow — 22L/day, 3rd lactation',
    price: 85000,
    images: ['https://images.unsplash.com/photo-1516467508483-a7212febe31a?w=800&h=600&fit=crop'],
    location: 'Ludhiana, Punjab',
    featured: true,
    specifications: { animalType: 'cow', breed: 'HF (Holstein Friesian)', ageYears: 5, lactationStatus: 'Lactating', milkYieldPerDay: 22, state: 'Punjab', city: 'Ludhiana', verifiedListing: true, sellerType: 'farmer', negotiable: true },
  },
  {
    _id: 'static-murrah-buffalo-haryana-1',
    name: 'Murrah Buffalo — 15L/day, 2nd lactation',
    price: 72000,
    images: ['https://images.unsplash.com/photo-1500382017468-9049fed747ef?w=800&h=600&fit=crop'],
    location: 'Rohtak, Haryana',
    featured: true,
    specifications: { animalType: 'buffalo', breed: 'Murrah', ageYears: 4, lactationStatus: 'Lactating', milkYieldPerDay: 15, state: 'Haryana', city: 'Rohtak', verifiedListing: true, sellerType: 'farmer', negotiable: false },
  },
  {
    _id: 'static-gir-cow-gujarat-1',
    name: 'Gir Cow — 12L/day, Pregnant, 1st calf',
    price: 65000,
    images: ['https://images.unsplash.com/photo-1574943320219-553eb213f72d?w=800&h=600&fit=crop'],
    location: 'Junagadh, Gujarat',
    featured: false,
    specifications: { animalType: 'cow', breed: 'Gir', ageYears: 3, lactationStatus: 'Dry/Pregnant', milkYieldPerDay: 12, pregnant: true, state: 'Gujarat', city: 'Junagadh', verifiedListing: false, sellerType: 'farmer', negotiable: true },
  },
  {
    _id: 'static-sahiwal-cow-rajasthan-1',
    name: 'Sahiwal Cow — 10L/day, Vaccinated',
    price: 55000,
    images: ['https://images.unsplash.com/photo-1464226184884-fa280b87c399?w=800&h=600&fit=crop'],
    location: 'Jaipur, Rajasthan',
    featured: false,
    specifications: { animalType: 'cow', breed: 'Sahiwal', ageYears: 4, lactationStatus: 'Lactating', milkYieldPerDay: 10, state: 'Rajasthan', city: 'Jaipur', verifiedListing: false, sellerType: 'farmer', negotiable: true, vaccinationSummary: 'FMD, BQ, HS vaccinated' },
  },
  {
    _id: 'static-jamunapari-goat-up-1',
    name: 'Jamunapari Goat — Male, 18 months',
    price: 18000,
    images: ['https://images.unsplash.com/photo-1542838132-92c53300491e?w=800&h=600&fit=crop'],
    location: 'Etawah, Uttar Pradesh',
    featured: false,
    specifications: { animalType: 'goat', breed: 'Jamunapari', ageYears: 1, ageMonths: 6, state: 'Uttar Pradesh', city: 'Etawah', verifiedListing: false, sellerType: 'farmer', negotiable: true },
  },
  {
    _id: 'static-barbari-goat-mh-1',
    name: 'Barbari Goat Pair — Buck + Doe, Breeding pair',
    price: 24000,
    images: ['https://images.unsplash.com/photo-1508614999368-9260051292e5?w=800&h=600&fit=crop'],
    location: 'Pune, Maharashtra',
    featured: false,
    specifications: { animalType: 'goat', breed: 'Barbari', ageYears: 2, state: 'Maharashtra', city: 'Pune', verifiedListing: false, sellerType: 'farmer', negotiable: false },
  },
  {
    _id: 'static-murrah-buffalo-punjab-2',
    name: 'Murrah Buffalo — 18L/day, Top milker',
    price: 95000,
    images: ['https://images.unsplash.com/photo-1416879595882-3373a0480b5b?w=800&h=600&fit=crop'],
    location: 'Amritsar, Punjab',
    featured: true,
    specifications: { animalType: 'buffalo', breed: 'Murrah', ageYears: 5, lactationStatus: 'Lactating', milkYieldPerDay: 18, state: 'Punjab', city: 'Amritsar', verifiedListing: true, sellerType: 'trader', negotiable: false },
  },
  {
    _id: 'static-hf-cow-haryana-2',
    name: 'HF Cow — 20L/day, Healthy, Papers ready',
    price: 78000,
    images: ['https://images.unsplash.com/photo-1523348837708-15d4a09cfac2?w=800&h=600&fit=crop'],
    location: 'Karnal, Haryana',
    featured: false,
    specifications: { animalType: 'cow', breed: 'HF (Holstein Friesian)', ageYears: 4, lactationStatus: 'Lactating', milkYieldPerDay: 20, state: 'Haryana', city: 'Karnal', verifiedListing: true, sellerType: 'farmer', negotiable: true },
  },
  {
    _id: 'static-desi-hen-karnataka-1',
    name: 'Desi Hen Flock — 50 birds, Kadaknath × Desi',
    price: 15000,
    images: ['https://images.unsplash.com/photo-1588512285341-c481fb6de19d?w=800&h=600&fit=crop'],
    location: 'Mysuru, Karnataka',
    featured: false,
    specifications: { animalType: 'poultry', breed: 'Kadaknath Cross', ageMonths: 4, state: 'Karnataka', city: 'Mysuru', verifiedListing: false, sellerType: 'farmer', negotiable: true },
  },
  {
    _id: 'static-nellore-sheep-ap-1',
    name: 'Nellore Sheep — 10 ewes + 1 ram, Breeding flock',
    price: 55000,
    images: ['https://images.unsplash.com/photo-1520637836993-4f79578f97dc?w=800&h=600&fit=crop'],
    location: 'Nellore, Andhra Pradesh',
    featured: false,
    specifications: { animalType: 'sheep', breed: 'Nellore', ageYears: 2, state: 'Andhra Pradesh', city: 'Nellore', verifiedListing: false, sellerType: 'farmer', negotiable: true },
  },
  {
    _id: 'static-kankrej-cow-gujarat-2',
    name: 'Kankrej Cow — 8L/day, Draught breed',
    price: 48000,
    images: ['https://images.unsplash.com/photo-1500382017468-9049fed747ef?w=800&h=600&fit=crop'],
    location: 'Banaskantha, Gujarat',
    featured: false,
    specifications: { animalType: 'cow', breed: 'Kankrej', ageYears: 5, lactationStatus: 'Lactating', milkYieldPerDay: 8, state: 'Gujarat', city: 'Banaskantha', verifiedListing: false, sellerType: 'farmer', negotiable: true },
  },
  {
    _id: 'static-surti-buffalo-gujarat-3',
    name: 'Surti Buffalo — 13L/day, 2nd lactation',
    price: 68000,
    images: ['https://images.unsplash.com/photo-1574943320219-553eb213f72d?w=800&h=600&fit=crop'],
    location: 'Surat, Gujarat',
    featured: false,
    specifications: { animalType: 'buffalo', breed: 'Surti', ageYears: 4, lactationStatus: 'Lactating', milkYieldPerDay: 13, state: 'Gujarat', city: 'Surat', verifiedListing: false, sellerType: 'farmer', negotiable: false },
  },
];

function matchesFilters(item: LivestockListingCard, f: LivestockFilterState): boolean {
  const spec = (item.specifications || {}) as Record<string, unknown>;
  if (f.q) {
    const q = f.q.toLowerCase();
    if (!item.name.toLowerCase().includes(q) && !item.location.toLowerCase().includes(q) && !(spec.breed as string || '').toLowerCase().includes(q)) return false;
  }
  if (f.animalType && spec.animalType !== f.animalType) return false;
  if (f.breed && !(spec.breed as string || '').toLowerCase().includes(f.breed.toLowerCase())) return false;
  if (f.state && spec.state !== f.state) return false;
  if (f.location && !item.location.toLowerCase().includes(f.location.toLowerCase())) return false;
  if (f.minPrice && item.price < Number(f.minPrice)) return false;
  if (f.maxPrice && item.price > Number(f.maxPrice)) return false;
  if (f.minMilk && (spec.milkYieldPerDay as number || 0) < Number(f.minMilk)) return false;
  if (f.verifiedOnly && !spec.verifiedListing) return false;
  return true;
}

const defaultFilters: LivestockFilterState = {
  q: '',
  animalType: '',
  breed: '',
  minPrice: '',
  maxPrice: '',
  location: '',
  state: '',
  district: '',
  verifiedOnly: false,
  minMilk: '',
  sortBy: 'createdAt'
};

function filtersFromParams(sp: URLSearchParams): LivestockFilterState {
  return {
    q: sp.get('q') || '',
    animalType: sp.get('animalType') || '',
    breed: sp.get('breed') || '',
    minPrice: sp.get('minPrice') || '',
    maxPrice: sp.get('maxPrice') || '',
    location: sp.get('location') || '',
    state: sp.get('state') || '',
    district: sp.get('district') || '',
    verifiedOnly: sp.get('verifiedOnly') === '1',
    minMilk: sp.get('minMilk') || '',
    sortBy: sp.get('sortBy') || 'createdAt',
  };
}

// useSearchParams() needs a Suspense boundary, or `next build` fails to prerender this page.
export default function AdvancedLivestockMarketplacePage() {
  return (
    <Suspense fallback={<div className="min-h-screen bg-gray-50" />}>
      <LivestockMarketplaceContent />
    </Suspense>
  );
}

function LivestockMarketplaceContent() {
  const { t } = useTranslation();
  const router = useRouter();
  const searchParams = useSearchParams();
  const [filters, setFilters] = useState<LivestockFilterState>(() => filtersFromParams(searchParams));
  const [searchInput, setSearchInput] = useState(() => searchParams.get('q') || '');
  const [nearMeLoading, setNearMeLoading] = useState(false);
  const [listings, setListings] = useState<LivestockListingCard[]>([]);
  const [pagination, setPagination] = useState<{
    totalCount: number; totalPages: number; currentPage: number;
    hasNextPage: boolean; hasPrevPage: boolean;
  } | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [breedSuggestions, setBreedSuggestions] = useState<string[]>([]);
  const [filterSheet, setFilterSheet] = useState(false);
  const [page, setPage] = useState(1);
  const initialLoadDone = useRef(false);

  // Compare state
  const [compareItems, setCompareItems] = useState<CompareItem[]>([]);
  const [showCompareModal, setShowCompareModal] = useState(false);
  const [compareListings, setCompareListings] = useState<LivestockListingCard[]>([]);

  const [localListings, setLocalListings] = useState<LocalListing[]>([]);
  useEffect(() => {
    setLocalListings(getListings().filter((l) => l.type === 'livestock' && l.status === 'approved'));
  }, []);

  const loadBreeds = useCallback(async (animalType: string) => {
    const t = animalType || 'cow';
    try {
      const r = await fetch(`/api/marketplace/livestock/breeds?animalType=${encodeURIComponent(t)}`);
      const j = await r.json();
      if (j.success && Array.isArray(j.data)) setBreedSuggestions(j.data);
    } catch { setBreedSuggestions([]); }
  }, []);

  useEffect(() => { loadBreeds(filters.animalType); }, [filters.animalType, loadBreeds]);

  const doFetch = useCallback(async (p: number, f: LivestockFilterState) => {
    setLoading(true); setError(null);
    try {
      const params = new URLSearchParams();
      params.set('page', String(p));
      params.set('limit', '12');
      if (f.q) params.set('q', f.q);
      if (f.animalType) params.set('animalType', f.animalType);
      if (f.breed) params.set('breed', f.breed);
      if (f.minPrice) params.set('minPrice', f.minPrice);
      if (f.maxPrice) params.set('maxPrice', f.maxPrice);
      if (f.location) params.set('location', f.location);
      if (f.state) params.set('state', f.state);
      if (f.district) params.set('district', f.district);
      if (f.verifiedOnly) params.set('verifiedOnly', '1');
      if (f.minMilk) params.set('minMilk', f.minMilk);
      if (f.sortBy) params.set('sortBy', f.sortBy);

      const res = await fetch(`/api/marketplace/livestock?${params}`);
      const result = await res.json();
      if (result.success && Array.isArray(result.data) && result.data.length > 0 && result.pagination) {
        setListings(result.data); setPagination(result.pagination); setPage(p);
      } else {
        const matched = STATIC_LIVESTOCK.filter((item) => matchesFilters(item, f));
        setListings(matched);
        setPagination({ currentPage: 1, totalPages: 1, totalCount: matched.length, hasNextPage: false, hasPrevPage: false });
        setPage(1);
      }
    } catch {
      const matched = STATIC_LIVESTOCK.filter((item) => matchesFilters(item, f));
      setListings(matched);
      setPagination({ currentPage: 1, totalPages: 1, totalCount: matched.length, hasNextPage: false, hasPrevPage: false });
      setPage(1);
    } finally { setLoading(false); }
  }, []);

  // Initial load — read from URL params
  useEffect(() => {
    if (initialLoadDone.current) return;
    initialLoadDone.current = true;
    const f = filtersFromParams(searchParams);
    setFilters(f);
    doFetch(1, f);
  }, [doFetch, searchParams]);

  // Push filters to URL so the page is shareable / bookmarkable
  const pushUrl = useCallback((f: LivestockFilterState, p = 1) => {
    const params = new URLSearchParams();
    if (f.q) params.set('q', f.q);
    if (f.animalType) params.set('animalType', f.animalType);
    if (f.breed) params.set('breed', f.breed);
    if (f.minPrice) params.set('minPrice', f.minPrice);
    if (f.maxPrice) params.set('maxPrice', f.maxPrice);
    if (f.location) params.set('location', f.location);
    if (f.state) params.set('state', f.state);
    if (f.district) params.set('district', f.district);
    if (f.verifiedOnly) params.set('verifiedOnly', '1');
    if (f.minMilk) params.set('minMilk', f.minMilk);
    if (f.sortBy && f.sortBy !== 'createdAt') params.set('sortBy', f.sortBy);
    if (p > 1) params.set('page', String(p));
    const qs = params.toString();
    router.replace(`/marketplace/livestock${qs ? '?' + qs : ''}`, { scroll: false });
  }, [router]);

  const applyFilters = useCallback((f: LivestockFilterState, p = 1) => {
    setFilters(f);
    doFetch(p, f);
    pushUrl(f, p);
  }, [doFetch, pushUrl]);

  // "Near Me" — browser geolocation → Nominatim reverse geocode → state
  const handleNearMe = useCallback(async () => {
    if (!navigator.geolocation) return;
    setNearMeLoading(true);
    navigator.geolocation.getCurrentPosition(
      async ({ coords }) => {
        try {
          const url = `https://nominatim.openstreetmap.org/reverse?lat=${coords.latitude}&lon=${coords.longitude}&format=json&addressdetails=1`;
          const res = await fetch(url, { headers: { 'Accept-Language': 'en' } });
          const j = await res.json();
          const stateRaw: string = j.address?.state || '';
          // Normalise "Uttar Pradesh" etc. to match INDIA_STATES list
          if (stateRaw) {
            const next = { ...filters, state: stateRaw, district: '' };
            applyFilters(next);
          }
        } catch { /* ignore */ }
        finally { setNearMeLoading(false); }
      },
      () => setNearMeLoading(false)
    );
  }, [filters, applyFilters]);

  const applySearch = () => {
    const next = { ...filters, q: searchInput.trim() };
    applyFilters(next);
  };

  const chipSetType = (id: string) => {
    const next = { ...filters, animalType: filters.animalType === id ? '' : id, breed: '' };
    applyFilters(next);
  };

  // Compare handlers
  const handleAddToCompare = (item: LivestockListingCard) => {
    if (compareItems.length >= 3) return;
    if (compareItems.find(c => c._id === item._id)) return;
    setCompareItems(prev => [...prev, {
      _id: item._id,
      name: item.name,
      image: item.images?.[0],
      price: item.price
    }]);
  };

  const handleRemoveFromCompare = (id: string) => {
    setCompareItems(prev => prev.filter(c => c._id !== id));
  };

  const handleOpenCompare = async () => {
    // Fetch full details for compare items
    const results = await Promise.allSettled(
      compareItems.map(ci => fetch(`/api/marketplace/livestock/${ci._id}`).then(r => r.json()))
    );
    const full = results
      .filter((r): r is PromiseFulfilledResult<{ success: boolean; data: { listing: LivestockListingCard } }> =>
        r.status === 'fulfilled' && r.value.success)
      .map(r => r.value.data.listing);
    setCompareListings(full);
    setShowCompareModal(true);
  };

  return (
    <div className="min-h-screen bg-gradient-to-b from-green-50/80 to-gray-50 pb-32">
      {/* Header */}
      <div className="border-b border-green-100 bg-white/90 backdrop-blur">
        <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
          <p className="text-sm font-semibold uppercase tracking-wide text-green-800">🐄 Advanced livestock</p>
          <h1 className="mt-2 text-3xl font-bold text-gray-900 sm:text-4xl">Verified animals near you</h1>
          <p className="mt-3 max-w-2xl text-gray-600">
            Rich listings with breed, milk yield, and trust signals. WhatsApp sellers directly or send a structured lead.
          </p>
          <div className="mt-6 flex flex-wrap gap-3">
            <Link href="/marketplace/livestock/sell"
              className="inline-flex items-center rounded-xl bg-green-600 px-5 py-3 text-sm font-semibold text-white hover:bg-green-700">
              + List your animal
            </Link>
            <Link href="/marketplace/livestock/dashboard"
              className="inline-flex items-center rounded-xl border-2 border-green-700 px-5 py-3 text-sm font-semibold text-green-900 hover:bg-green-50">
              My Dashboard
            </Link>
            <Link href="/marketplace/livestock/demand"
              className="inline-flex items-center rounded-xl border border-gray-300 bg-white px-5 py-3 text-sm font-semibold text-gray-700 hover:border-green-300 hover:bg-green-50">
              📋 Post a Want
            </Link>
            <Link href="/marketplace/livestock/saved"
              className="inline-flex items-center rounded-xl border border-gray-300 bg-white px-5 py-3 text-sm font-semibold text-gray-700 hover:border-rose-300 hover:bg-rose-50">
              ♥ Saved
            </Link>
            <Link href="/marketplace/livestock/tools/ration"
              className="inline-flex items-center rounded-xl border border-gray-300 bg-white px-5 py-3 text-sm font-semibold text-gray-700 hover:border-green-300">
              🌾 Feed Calc
            </Link>
            <Link href="/marketplace/livestock/guide"
              className="inline-flex items-center rounded-xl border border-gray-300 bg-white px-5 py-3 text-sm font-semibold text-gray-700 hover:border-green-300 hover:bg-green-50">
              {t('livestock.page.howToGuide')}
            </Link>
            <Link href="/marketplace/livestock/price-guide"
              className="inline-flex items-center rounded-xl border border-gray-300 bg-white px-5 py-3 text-sm font-semibold text-gray-700 hover:border-green-300 hover:bg-green-50">
              {t('livestock.page.priceGuide')}
            </Link>
            <Link href="/marketplace" className="inline-flex items-center self-center text-sm font-medium text-green-800 underline">
              All categories
            </Link>
          </div>

          {/* Search bar */}
          <div className="mt-8 flex flex-col gap-3 sm:flex-row">
            <div className="relative flex-1">
              <MagnifyingGlassIcon className="absolute left-3 top-1/2 h-5 w-5 -translate-y-1/2 text-gray-400" />
              <input
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && applySearch()}
                placeholder="Search breed, description, tags…"
                className="w-full rounded-xl border border-gray-300 py-3 pl-10 pr-4 text-sm focus:border-green-500 focus:outline-none focus:ring-2 focus:ring-green-500/30"
              />
            </div>
            <button type="button" onClick={applySearch}
              className="rounded-xl bg-gray-900 px-6 py-3 text-sm font-semibold text-white hover:bg-gray-800">
              Search
            </button>
            <button type="button" onClick={() => setFilterSheet(true)}
              className="rounded-xl border border-gray-300 bg-white px-6 py-3 text-sm font-semibold text-gray-800 lg:hidden">
              Filters
            </button>
          </div>

          {/* Category chips + Near Me */}
          <div className="mt-4 flex flex-wrap gap-2 items-center">
            {ANIMAL_TYPES.filter((t) => t.id !== 'other').map((t) => (
              <button key={t.id} type="button" onClick={() => chipSetType(t.id)}
                className={`rounded-full px-4 py-2 text-sm font-medium transition ${
                  filters.animalType === t.id
                    ? 'bg-green-600 text-white'
                    : 'bg-white text-gray-700 ring-1 ring-gray-200 hover:ring-green-300'
                }`}>
                {t.emoji} {t.label}
              </button>
            ))}
            <button
              type="button"
              onClick={handleNearMe}
              disabled={nearMeLoading}
              className="ml-auto rounded-full bg-blue-50 px-4 py-2 text-sm font-medium text-blue-700 ring-1 ring-blue-200 hover:bg-blue-100 disabled:opacity-50 transition"
            >
              {nearMeLoading ? '📍 Detecting…' : '📍 Near me'}
            </button>
          </div>

          {/* Active filter chips */}
          {(filters.state || filters.district || filters.breed || filters.minPrice || filters.maxPrice || filters.minMilk || filters.verifiedOnly) && (
            <div className="mt-3 flex flex-wrap gap-2 items-center">
              <span className="text-xs text-gray-500 font-medium">Active:</span>
              {filters.state && (
                <span className="inline-flex items-center gap-1 rounded-full bg-green-100 px-3 py-1 text-xs font-medium text-green-800">
                  📍 {filters.state}
                  <button type="button" onClick={() => applyFilters({ ...filters, state: '', district: '' })} className="ml-1 hover:text-red-600">✕</button>
                </span>
              )}
              {filters.district && (
                <span className="inline-flex items-center gap-1 rounded-full bg-green-100 px-3 py-1 text-xs font-medium text-green-800">
                  🏘 {filters.district}
                  <button type="button" onClick={() => applyFilters({ ...filters, district: '' })} className="ml-1 hover:text-red-600">✕</button>
                </span>
              )}
              {filters.breed && (
                <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-3 py-1 text-xs font-medium text-amber-800">
                  🐄 {filters.breed}
                  <button type="button" onClick={() => applyFilters({ ...filters, breed: '' })} className="ml-1 hover:text-red-600">✕</button>
                </span>
              )}
              {(filters.minPrice || filters.maxPrice) && (
                <span className="inline-flex items-center gap-1 rounded-full bg-purple-100 px-3 py-1 text-xs font-medium text-purple-800">
                  ₹{filters.minPrice || '0'} – {filters.maxPrice || '∞'}
                  <button type="button" onClick={() => applyFilters({ ...filters, minPrice: '', maxPrice: '' })} className="ml-1 hover:text-red-600">✕</button>
                </span>
              )}
              {filters.minMilk && (
                <span className="inline-flex items-center gap-1 rounded-full bg-blue-100 px-3 py-1 text-xs font-medium text-blue-800">
                  🥛 ≥{filters.minMilk} L/day
                  <button type="button" onClick={() => applyFilters({ ...filters, minMilk: '' })} className="ml-1 hover:text-red-600">✕</button>
                </span>
              )}
              {filters.verifiedOnly && (
                <span className="inline-flex items-center gap-1 rounded-full bg-gray-100 px-3 py-1 text-xs font-medium text-gray-800">
                  ✓ Verified only
                  <button type="button" onClick={() => applyFilters({ ...filters, verifiedOnly: false })} className="ml-1 hover:text-red-600">✕</button>
                </span>
              )}
              <button
                type="button"
                onClick={() => applyFilters({ ...defaultFilters })}
                className="text-xs text-red-600 hover:underline ml-1"
              >
                Clear all
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Body */}
      <div className="mx-auto flex max-w-7xl gap-8 px-4 py-8 sm:px-6 lg:px-8">
        <LivestockFilters
          value={filters}
          onChange={setFilters}
          onApply={() => { applyFilters(filters); setFilterSheet(false); }}
          breedSuggestions={breedSuggestions}
          showSheet={filterSheet}
          onCloseSheet={() => setFilterSheet(false)}
        />

        <div className="min-w-0 flex-1">
          {error && (
            <div className="mb-4 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">{error}</div>
          )}
          {localListings.length > 0 && (
            <div className="mb-6">
              <h3 className="text-sm font-bold text-green-700 mb-3">✅ Your Live Listings</h3>
              <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
                {localListings.map((item) => (
                  <Link key={item.id} href={`/marketplace/livestock/${item.id}`}
                    className="rounded-2xl border-2 border-green-200 bg-white overflow-hidden hover:border-green-400 transition">
                    <div className="h-32 bg-green-50 flex items-center justify-center text-4xl">🐄</div>
                    <div className="p-4">
                      <span className="text-xs rounded-full bg-green-100 text-green-700 px-2 py-0.5 font-semibold">Live ✓</span>
                      <p className="mt-2 font-bold text-gray-900 truncate">{item.name}</p>
                      <p className="text-sm text-green-700 font-semibold">₹{(item.price / 100000).toFixed(2)} L</p>
                      <p className="text-xs text-gray-500">{item.location}, {item.state}</p>
                    </div>
                  </Link>
                ))}
              </div>
            </div>
          )}

          {loading ? (
            <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
              {[1,2,3,4,5,6].map((i) => (
                <div key={i} className="h-80 animate-pulse rounded-2xl bg-gray-200" />
              ))}
            </div>
          ) : listings.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-gray-300 bg-white p-12 text-center text-gray-600">
              <p className="text-lg font-medium text-gray-900">No animals match your filters</p>
              <p className="mt-2 text-sm">Try clearing filters or browse all categories.</p>
            </div>
          ) : (
            <>
              <div className="mb-4 flex items-center justify-between gap-3 flex-wrap">
                <p className="text-sm text-gray-600">{pagination?.totalCount ?? listings.length} listings</p>
                <div className="flex items-center gap-3">
                  {compareItems.length > 0 && (
                    <span className="text-xs text-green-700 font-medium">{compareItems.length} in compare</span>
                  )}
                  <select
                    value={filters.sortBy || 'createdAt'}
                    onChange={(e) => applyFilters({ ...filters, sortBy: e.target.value })}
                    className="rounded-lg border border-gray-200 bg-white px-3 py-1.5 text-sm text-gray-700 focus:border-green-400 focus:outline-none"
                    aria-label="Sort by"
                  >
                    <option value="createdAt">Newest first</option>
                    <option value="price-asc">Price: Low → High</option>
                    <option value="price-desc">Price: High → Low</option>
                    <option value="milk-desc">Highest milk yield</option>
                  </select>
                </div>
              </div>
              <div className="grid gap-6 sm:grid-cols-2 xl:grid-cols-3">
                {listings.map((item) => (
                  <LivestockAnimalCard
                    key={item._id}
                    item={item}
                    onAddToCompare={compareItems.length < 3 || compareItems.some(c => c._id === item._id)
                      ? handleAddToCompare : undefined}
                    isInCompare={compareItems.some(c => c._id === item._id)}
                  />
                ))}
              </div>
              {pagination && pagination.totalPages > 1 && (
                <div className="mt-8 flex justify-center gap-2">
                  <button type="button" disabled={!pagination.hasPrevPage}
                    onClick={() => applyFilters(filters, page - 1)}
                    className="rounded-lg border px-4 py-2 text-sm disabled:opacity-40">
                    Previous
                  </button>
                  <span className="px-3 py-2 text-sm text-gray-600">
                    Page {pagination.currentPage} / {pagination.totalPages}
                  </span>
                  <button type="button" disabled={!pagination.hasNextPage}
                    onClick={() => applyFilters(filters, page + 1)}
                    className="rounded-lg border px-4 py-2 text-sm disabled:opacity-40">
                    Next
                  </button>
                </div>
              )}
            </>
          )}
        </div>
      </div>

      {/* Compare bar */}
      {compareItems.length > 0 && (
        <CompareBar
          items={compareItems}
          onRemove={handleRemoveFromCompare}
          onClear={() => setCompareItems([])}
          onCompare={handleOpenCompare}
        />
      )}

      {/* Compare modal */}
      {showCompareModal && compareListings.length >= 2 && (
        <CompareModal
          items={compareListings}
          onClose={() => { setShowCompareModal(false); setCompareListings([]); }}
        />
      )}

      {/* WhatsApp support */}
      <a href="https://wa.me/919999778321" target="_blank" rel="noopener noreferrer"
        className="fixed bottom-24 right-6 z-40 flex h-14 items-center gap-2 rounded-full bg-green-500 px-5 text-sm font-bold text-white shadow-lg hover:bg-green-600">
        💬 Support
      </a>
    </div>
  );
}
