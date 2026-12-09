import { apiRequest } from './client';

export type LivestockListing = {
  _id: string;
  name: string;
  price: number;
  images: string[];
  location: string;
  category: string;
  status: string;
  specifications?: {
    animalType?: string;
    breed?: string;
    milkYieldPerDay?: number;
    age?: number;
    ageUnit?: string;
    weight?: number;
    verifiedListing?: boolean;
  };
  sellerId?: {
    _id: string;
    name: string;
    phone?: string;
    location?: string;
    rating?: number | null;
    ratingCount?: number;
    verifiedSeller?: boolean;
  };
  sellerName?: string;
  sellerPhone?: string;
  description?: string;
  tags?: string[];
  viewsCount?: number;
  createdAt: string;
};

export type ListingFilters = {
  q?: string;
  animalType?: string;
  sortBy?: string;
  page?: number;
  limit?: number;
};

type BrowseResponse = {
  success: boolean;
  data: LivestockListing[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    pages: number;
    hasMore: boolean;
  };
};

export async function fetchListings(filters: ListingFilters = {}) {
  const params = new URLSearchParams();
  if (filters.q) params.set('q', filters.q);
  if (filters.animalType) params.set('animalType', filters.animalType);
  if (filters.sortBy) params.set('sortBy', filters.sortBy);
  params.set('page', String(filters.page ?? 1));
  params.set('limit', String(filters.limit ?? 20));
  const qs = params.toString();
  return apiRequest<BrowseResponse>(`/api/marketplace/livestock${qs ? `?${qs}` : ''}`, { auth: false });
}

type DetailResponse = {
  success: boolean;
  data: {
    listing: LivestockListing;
    relatedListings?: LivestockListing[];
  };
};

export async function fetchListingById(id: string) {
  return apiRequest<DetailResponse>(`/api/marketplace/livestock/${encodeURIComponent(id)}`, { auth: false });
}

type LeadPayload = {
  listingId: string;
  buyerName: string;
  buyerPhone: string;
  buyerMessage?: string;
  buyWithin?: '15d' | '30d' | 'later';
  source?: string;
};

type LeadResponse = {
  success: boolean;
  message?: string;
  error?: string;
};

export async function submitLead(payload: LeadPayload) {
  return apiRequest<LeadResponse>('/api/marketplace/livestock/leads', {
    method: 'POST',
    body: payload,
    auth: false,
  });
}
