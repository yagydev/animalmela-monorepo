'use client';

import { Suspense } from 'react';

export const dynamic = 'force-dynamic';

import { useState, useEffect } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { useTranslation } from '@/lib/useTranslation';
import { MagnifyingGlassIcon, FunnelIcon } from '@heroicons/react/24/outline';

interface Listing {
  _id: string;
  name: string;
  description: string;
  category: 'equipment' | 'livestock' | 'product';
  condition: 'new' | 'used';
  price: number;
  images: string[];
  location: string;
  sellerId: string;
  sellerName?: string;
  createdAt: string;
  featured: boolean;
}

interface MarketplaceData {
  success?: boolean;
  data: Listing[];
  pagination: {
    currentPage: number;
    totalPages: number;
    totalCount: number;
    hasNextPage: boolean;
    hasPrevPage: boolean;
    limit: number;
  };
}

const DEMO_LISTINGS: Listing[] = [
  { _id: 'd1', name: 'Mahindra 265 DI Tractor', description: '2022 model, 1,200 hours, fully maintained, all documents clear.', category: 'equipment', condition: 'used', price: 420000, images: ['https://images.unsplash.com/photo-1590682680695-43b964a3ae17?w=600&h=400&fit=crop'], location: 'Ludhiana, Punjab', sellerId: 'demo', sellerName: 'Gurpreet Singh', createdAt: '2026-11-01', featured: true },
  { _id: 'd2', name: 'Premium Basmati Rice (Pusa 1121)', description: 'Fresh kharif harvest, Grade A, 50 kg bags available. Delivery to major mandis.', category: 'product', condition: 'new', price: 3800, images: ['https://images.unsplash.com/photo-1536304993881-ff86e0c9b4ba?w=600&h=400&fit=crop'], location: 'Karnal, Haryana', sellerId: 'demo', sellerName: 'Ramesh Kumar', createdAt: '2026-11-05', featured: true },
  { _id: 'd3', name: 'HF Dairy Cow (8 litres/day)', description: '4-year-old Holstein Friesian, vaccinated, healthy, 8 litres per day average yield.', category: 'livestock', condition: 'new', price: 55000, images: ['https://images.unsplash.com/photo-1570042225831-d98fa7577f1e?w=600&h=400&fit=crop'], location: 'Anand, Gujarat', sellerId: 'demo', sellerName: 'Dhruv Patel', createdAt: '2026-11-08', featured: false },
  { _id: 'd4', name: 'Rotavator 7 Feet – Fieldking', description: '7 ft heavy-duty rotavator, used 1 season, suits 50+ HP tractors.', category: 'equipment', condition: 'used', price: 85000, images: ['https://images.unsplash.com/photo-1625246333195-78d9c38ad449?w=600&h=400&fit=crop'], location: 'Jaipur, Rajasthan', sellerId: 'demo', sellerName: 'Mohan Sharma', createdAt: '2026-11-10', featured: false },
  { _id: 'd5', name: 'Organic Turmeric Powder (5 kg lot)', description: 'Sun-dried, stone-ground turmeric, certified organic, Erode variety, strong colour and aroma.', category: 'product', condition: 'new', price: 950, images: ['https://images.unsplash.com/photo-1615485500704-8e990f9900f7?w=600&h=400&fit=crop'], location: 'Erode, Tamil Nadu', sellerId: 'demo', sellerName: 'Murugan Farms', createdAt: '2026-11-12', featured: false },
  { _id: 'd6', name: 'Murrah Buffalo (12 litres/day)', description: '5-year-old Murrah buffalo, recently calved, 12 litres daily, healthy and calm temperament.', category: 'livestock', condition: 'new', price: 85000, images: ['https://images.unsplash.com/photo-1546032996-6dfacbacbf3f?w=600&h=400&fit=crop'], location: 'Rohtak, Haryana', sellerId: 'demo', sellerName: 'Suresh Yadav', createdAt: '2026-11-14', featured: false },
  { _id: 'd7', name: 'Sprinkler Irrigation Set (1 acre)', description: 'Complete sprinkler set for 1 acre with pump, pipes and 8 nozzles. Used 1 season.', category: 'equipment', condition: 'used', price: 18000, images: ['https://images.unsplash.com/photo-1416879595882-3373a0480b5b?w=600&h=400&fit=crop'], location: 'Nashik, Maharashtra', sellerId: 'demo', sellerName: 'Vijay Patil', createdAt: '2026-11-16', featured: false },
  { _id: 'd8', name: 'Fresh Pomegranate – Bhagwa variety', description: 'Directly from orchard, 10 kg lot, Bhagwa variety, export quality, Nasik origin.', category: 'product', condition: 'new', price: 600, images: ['https://images.unsplash.com/photo-1615485020779-a8ed75ab0b08?w=600&h=400&fit=crop'], location: 'Nashik, Maharashtra', sellerId: 'demo', sellerName: 'Shanti Orchards', createdAt: '2026-11-18', featured: false },
];

const categories = [
  { id: 'all', name: 'All Items', icon: '🛒', count: 0 },
  { id: 'equipment', name: 'Equipment', icon: '🚜', count: 0 },
  { id: 'livestock', name: 'Livestock', icon: '🐄', count: 0 },
  { id: 'product', name: 'Produce', icon: '🌾', count: 0 },
];

const conditions = [
  { id: 'all', name: 'All Conditions' },
  { id: 'new', name: 'New' },
  { id: 'used', name: 'Used' },
];

const sortOptions = [
  { id: 'createdAt', name: 'Latest First' },
  { id: 'price-asc', name: 'Price: Low to High' },
  { id: 'price-desc', name: 'Price: High to Low' },
  { id: 'name', name: 'Name: A to Z' },
];

function MarketplacePageContent() {
  const { t } = useTranslation();
  const searchParams = useSearchParams();
  const [listings, setListings] = useState<Listing[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [pagination, setPagination] = useState<any>(null);
  const [showFilters, setShowFilters] = useState(false);

  const spGet = (key: string) => searchParams?.get(key) ?? null;

  // Filter states
  const [selectedCategory, setSelectedCategory] = useState(spGet('category') || 'all');
  const [selectedCondition, setSelectedCondition] = useState(spGet('condition') || 'all');
  const [searchQuery, setSearchQuery] = useState(spGet('search') || '');
  const [minPrice, setMinPrice] = useState(spGet('minPrice') || '');
  const [maxPrice, setMaxPrice] = useState(spGet('maxPrice') || '');
  const [location, setLocation] = useState(spGet('location') || '');
  const [sortBy, setSortBy] = useState(spGet('sortBy') || 'createdAt');
  const [currentPage, setCurrentPage] = useState(1);

  // Fetch listings
  const fetchListings = async (page = 1) => {
    try {
      setLoading(true);
      setError(null);
      
      const params = new URLSearchParams();
      if (selectedCategory !== 'all') params.append('category', selectedCategory);
      if (selectedCondition !== 'all') params.append('condition', selectedCondition);
      if (searchQuery) params.append('search', searchQuery);
      if (minPrice) params.append('minPrice', minPrice);
      if (maxPrice) params.append('maxPrice', maxPrice);
      if (location) params.append('location', location);
      if (sortBy) params.append('sortBy', sortBy);
      params.append('page', page.toString());
      params.append('limit', '12');

      const response = await fetch(`/api/marketplace?${params.toString()}`);
      const result: MarketplaceData = await response.json();

      const ok =
        response.ok &&
        result.success !== false &&
        Array.isArray(result.data) &&
        result.pagination;
      if (ok && result.data.length > 0) {
        setListings(result.data);
        setPagination(result.pagination);
        setCurrentPage(page);
      } else {
        // No live listings yet — show demo listings so the page is never blank
        setListings(DEMO_LISTINGS);
        setPagination({ currentPage: 1, totalPages: 1, totalCount: DEMO_LISTINGS.length, hasNextPage: false, hasPrevPage: false, limit: 12 });
      }
    } catch {
      setListings(DEMO_LISTINGS);
      setPagination({ currentPage: 1, totalPages: 1, totalCount: DEMO_LISTINGS.length, hasNextPage: false, hasPrevPage: false, limit: 12 });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchListings(1);
  }, [selectedCategory, selectedCondition, searchQuery, minPrice, maxPrice, location, sortBy]);

  const handleSearch = () => {
    fetchListings(1);
  };

  const handlePageChange = (page: number) => {
    fetchListings(page);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const clearFilters = () => {
    setSelectedCategory('all');
    setSelectedCondition('all');
    setSearchQuery('');
    setMinPrice('');
    setMaxPrice('');
    setLocation('');
    setSortBy('createdAt');
  };

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Header */}
      <div className="bg-white shadow-sm border-b">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6">
          <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between">
            <div>
              <h1 className="text-3xl font-bold text-gray-900">{t('pages.marketTitle')}</h1>
              <p className="mt-2 text-gray-600">
                {t('pages.marketSub')}
              </p>
            </div>
            <div className="mt-4 lg:mt-0">
              <Link
                href="/marketplace/sell"
                className="inline-flex items-center px-6 py-3 border border-transparent text-base font-medium rounded-md text-white bg-green-600 hover:bg-green-700 transition-colors duration-200"
              >
                <span className="mr-2">📝</span>
                {t('market.sell')}
              </Link>
            </div>
          </div>
        </div>
      </div>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {/* Category Tabs */}
        <div className="mb-8">
          <div className="flex flex-wrap gap-2">
            {categories.map((category) => (
              <button
                key={category.id}
                onClick={() => setSelectedCategory(category.id)}
                className={`inline-flex items-center px-4 py-2 rounded-lg text-sm font-medium transition-colors duration-200 ${
                  selectedCategory === category.id
                    ? 'bg-green-600 text-white'
                    : 'bg-white text-gray-700 hover:bg-gray-50 border border-gray-300'
                }`}
              >
                <span className="mr-2">{category.icon}</span>
                {t(`market.cat.${category.id}`)}
              </button>
            ))}
          </div>
        </div>

        {/* Search and Filters */}
        <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-6 mb-8">
          <div className="grid grid-cols-1 lg:grid-cols-4 gap-4">
            {/* Search */}
            <div className="lg:col-span-2">
              <div className="relative">
                <MagnifyingGlassIcon className="absolute left-3 top-1/2 transform -translate-y-1/2 h-5 w-5 text-gray-400" />
                <input
                  type="text"
                  placeholder={t('market.searchPh')}
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="w-full pl-10 pr-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-green-500 focus:border-green-500"
                />
              </div>
            </div>

            {/* Location */}
            <div>
              <input
                type="text"
                placeholder={t('market.location')}
                value={location}
                onChange={(e) => setLocation(e.target.value)}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-green-500 focus:border-green-500"
              />
            </div>

            {/* Search Button */}
            <div>
              <button
                onClick={handleSearch}
                className="w-full bg-green-600 hover:bg-green-700 text-white px-4 py-2 rounded-lg font-medium transition-colors duration-200"
              >
                {t('pages.search')}
              </button>
            </div>
          </div>

          {/* Advanced Filters */}
          <div className="mt-4 flex items-center justify-between">
            <button
              onClick={() => setShowFilters(!showFilters)}
              className="inline-flex items-center text-sm text-gray-600 hover:text-gray-900"
            >
              <FunnelIcon className="h-4 w-4 mr-1" />
              {t('market.moreFilters')}
            </button>
            
            <button
              onClick={clearFilters}
              className="text-sm text-gray-600 hover:text-gray-900"
            >
              {t('pages.clearFilters')}
            </button>
          </div>

          {showFilters && (
            <div className="mt-4 grid grid-cols-1 md:grid-cols-3 gap-4 pt-4 border-t border-gray-200">
              {/* Condition */}
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  {t('market.condition')}
                </label>
                <select
                  value={selectedCondition}
                  onChange={(e) => setSelectedCondition(e.target.value)}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-green-500 focus:border-green-500"
                >
                  {conditions.map((condition) => (
                    <option key={condition.id} value={condition.id}>
                      {t(`market.cond.${condition.id}`)}
                    </option>
                  ))}
                </select>
              </div>

              {/* Price Range */}
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Min Price (₹)
                </label>
                <input
                  type="number"
                  placeholder={t('pages.minPrice')}
                  value={minPrice}
                  onChange={(e) => setMinPrice(e.target.value)}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-green-500 focus:border-green-500"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Max Price (₹)
                </label>
                <input
                  type="number"
                  placeholder={t('pages.maxPrice')}
                  value={maxPrice}
                  onChange={(e) => setMaxPrice(e.target.value)}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-green-500 focus:border-green-500"
                />
              </div>
            </div>
          )}
        </div>

        {/* Sort and Results */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between mb-6">
          <div className="flex items-center space-x-4">
            <span className="text-sm text-gray-600">
              {pagination
                ? t('market.found', { n: pagination.totalCount })
                : loading
                  ? t('pages.loading')
                  : ''}
            </span>
          </div>
          
          <div className="mt-2 sm:mt-0">
            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value)}
              className="px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-green-500 focus:border-green-500"
            >
              {sortOptions.map((option) => (
                <option key={option.id} value={option.id}>
                  {t(`market.sort.${option.id}`)}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Loading State */}
        {loading && (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
            {[...Array(8)].map((_, i) => (
              <div key={i} className="bg-white rounded-lg shadow-sm border border-gray-200 p-4 animate-pulse">
                <div className="w-full h-48 bg-gray-200 rounded-md mb-4"></div>
                <div className="h-4 bg-gray-200 rounded mb-2"></div>
                <div className="h-3 bg-gray-200 rounded mb-2"></div>
                <div className="h-3 bg-gray-200 rounded w-1/2"></div>
              </div>
            ))}
          </div>
        )}

        {/* Error State */}
        {error && (
          <div className="text-center py-12">
            <div className="text-red-600 mb-4">{error}</div>
            <button
              onClick={() => fetchListings(currentPage)}
              className="bg-green-600 hover:bg-green-700 text-white px-6 py-2 rounded-lg"
            >
              {t('pwa.retry')}
            </button>
          </div>
        )}

        {/* Listings Grid */}
        {!loading && !error && listings.length > 0 && (
          <>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
              {listings.map((listing) => (
                <Link
                  key={listing._id}
                  href={`/marketplace/${listing.category}/${listing._id}`}
                  className="bg-white rounded-lg shadow-sm border border-gray-200 hover:shadow-md transition-shadow duration-200 overflow-hidden"
                >
                  <div className="relative">
                    <img
                      src={listing.images[0] || '/images/placeholder.jpg'}
                      alt={listing.name}
                      className="w-full h-48 object-cover"
                    />
                    {listing.featured && (
                      <div className="absolute top-2 left-2 bg-yellow-500 text-white px-2 py-1 rounded text-xs font-medium">
                        {t('events.featuredBadge')}
                      </div>
                    )}
                    <div className="absolute top-2 right-2 bg-white bg-opacity-90 px-2 py-1 rounded text-xs font-medium">
                      {listing.condition.toUpperCase()}
                    </div>
                  </div>
                  
                  <div className="p-4">
                    <h3 className="font-semibold text-gray-900 mb-2 line-clamp-2">
                      {listing.name}
                    </h3>
                    <p className="text-sm text-gray-600 mb-2 line-clamp-2">
                      {listing.description}
                    </p>
                    <div className="flex items-center justify-between">
                      <span className="text-lg font-bold text-green-600">
                        ₹{listing.price.toLocaleString('en-IN')}
                      </span>
                      <span className="text-sm text-gray-500">
                        {listing.location}
                      </span>
                    </div>
                  </div>
                </Link>
              ))}
            </div>

            {/* Pagination */}
            {pagination && pagination.totalPages > 1 && (
              <div className="mt-8 flex items-center justify-center space-x-2">
                <button
                  onClick={() => handlePageChange(currentPage - 1)}
                  disabled={!pagination.hasPrevPage}
                  className="px-3 py-2 border border-gray-300 rounded-lg disabled:opacity-50 disabled:cursor-not-allowed hover:bg-gray-50"
                >
                  {t('previous')}
                </button>
                
                {[...Array(pagination.totalPages)].map((_, i) => {
                  const page = i + 1;
                  if (
                    page === 1 ||
                    page === pagination.totalPages ||
                    (page >= currentPage - 2 && page <= currentPage + 2)
                  ) {
                    return (
                      <button
                        key={page}
                        onClick={() => handlePageChange(page)}
                        className={`px-3 py-2 border rounded-lg ${
                          page === currentPage
                            ? 'bg-green-600 text-white border-green-600'
                            : 'border-gray-300 hover:bg-gray-50'
                        }`}
                      >
                        {page}
                      </button>
                    );
                  } else if (
                    page === currentPage - 3 ||
                    page === currentPage + 3
                  ) {
                    return <span key={page} className="px-2">...</span>;
                  }
                  return null;
                })}
                
                <button
                  onClick={() => handlePageChange(currentPage + 1)}
                  disabled={!pagination.hasNextPage}
                  className="px-3 py-2 border border-gray-300 rounded-lg disabled:opacity-50 disabled:cursor-not-allowed hover:bg-gray-50"
                >
                  {t('next')}
                </button>
              </div>
            )}
          </>
        )}

        {/* Empty State */}
        {!loading && !error && listings.length === 0 && (
          <div className="text-center py-12">
            <div className="text-gray-500 mb-4">
              <span className="text-6xl">🔍</span>
            </div>
            <h3 className="text-lg font-medium text-gray-900 mb-2">
              {t('pages.noProducts')}
            </h3>
            <p className="text-gray-600 mb-4">
              {t('pages.noResults')}
            </p>
            <button
              onClick={clearFilters}
              className="bg-green-600 hover:bg-green-700 text-white px-6 py-2 rounded-lg"
            >
              {t('pages.clearFilters')}
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

// Next 15 requires a Suspense boundary around components that read useSearchParams().
export default function MarketplacePage() {
  return (
    <Suspense fallback={null}>
      <MarketplacePageContent />
    </Suspense>
  );
}
