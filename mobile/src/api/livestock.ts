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
  leadsCount?: number;
  createdAt: string;
};

export type ListingFilters = {
  q?: string;
  animalType?: string;
  sortBy?: string;
  maxPrice?: number;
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
  if (filters.maxPrice) params.set('maxPrice', String(filters.maxPrice));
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

// ── Seller / dashboard ────────────────────────────────────────

export type SellerLead = {
  _id: string;
  listingId: string;
  listingTitle?: string;
  buyerName: string;
  buyerPhone: string;
  buyerMessage?: string;
  status: 'new' | 'contacted' | 'closed' | 'spam';
  createdAt: string;
};

type DashboardResponse = {
  success: boolean;
  data: {
    listings?: LivestockListing[];
    leads?: SellerLead[];
    rating?: { avg: number | null; count: number };
  };
};

export async function fetchSellerDashboard() {
  return apiRequest<DashboardResponse>('/api/marketplace/livestock/dashboard?role=seller');
}

export async function fetchMyListings() {
  return apiRequest<{ success: boolean; data: LivestockListing[] }>('/api/marketplace/livestock/mine');
}

export async function updateLeadStatus(leadId: string, status: SellerLead['status']) {
  return apiRequest<{ success: boolean }>(`/api/marketplace/livestock/leads/${encodeURIComponent(leadId)}`, {
    method: 'PATCH',
    body: { status },
  });
}

export type CreateListingPayload = {
  name: string;
  description: string;
  price: number;
  location: string;
  images: string[];
  sellerName?: string;
  sellerPhone?: string;
  specifications?: {
    animalType?: string;
    breed?: string;
    milkYieldPerDay?: number;
    age?: number;
    ageUnit?: string;
    weight?: number;
  };
};

export async function createListing(payload: CreateListingPayload) {
  return apiRequest<{ success: boolean; data?: { _id: string }; error?: string }>(
    '/api/marketplace/livestock',
    { method: 'POST', body: payload }
  );
}

export type BuyerLead = {
  _id: string;
  listingId: string;
  listingTitle: string;
  sellerId?: string;
  sellerPhone?: string;
  buyerMessage?: string;
  status: 'new' | 'contacted' | 'closed' | 'spam';
  buyWithin?: '15d' | '30d' | 'later';
  myRatingForSeller?: number | null;
  myRating?: number | null;
  canRate?: boolean;
  createdAt: string;
};

export async function fetchMyLeads() {
  return apiRequest<{ success: boolean; data: BuyerLead[] }>(
    '/api/marketplace/livestock/leads/mine?role=buyer'
  );
}

export async function submitSellerReview(leadId: string, rating: number, comment: string) {
  return apiRequest<{ success: boolean; data?: unknown; error?: string }>(
    '/api/marketplace/livestock/reviews',
    { method: 'POST', body: { leadId, rating, comment } }
  );
}

export async function deleteListing(listingId: string) {
  return apiRequest<{ success: boolean; message?: string; error?: string }>(
    `/api/marketplace/livestock/${listingId}`,
    { method: 'DELETE' }
  );
}

export async function markListingAsSold(listingId: string) {
  return apiRequest<{ success: boolean; message?: string; error?: string }>(
    `/api/marketplace/livestock/${listingId}/sold`,
    { method: 'POST' }
  );
}

export async function updateListing(listingId: string, payload: Partial<CreateListingPayload>) {
  return apiRequest<{ success: boolean; data?: { listing: LivestockListing }; error?: string }>(
    `/api/marketplace/livestock/${listingId}`,
    { method: 'PATCH', body: payload }
  );
}

export type SellerProfile = {
  seller: {
    id: string;
    name: string;
    rating: number | null;
    ratingCount: number;
    memberSince: string | null;
    totalListings: number;
  };
  listings: LivestockListing[];
  reviews: { rating: number; comment: string; buyerName: string; createdAt: string }[];
};

export async function fetchSellerProfile(sellerId: string) {
  return apiRequest<{ success: boolean; data: SellerProfile }>(
    `/api/marketplace/livestock/seller/${encodeURIComponent(sellerId)}`
  );
}

export async function fetchSaveStatus(listingId: string) {
  return apiRequest<{ success: boolean; saved: boolean }>(
    `/api/marketplace/livestock/${listingId}/save`
  );
}

export async function toggleSaveListing(listingId: string) {
  return apiRequest<{ success: boolean; saved: boolean; savedCount: number }>(
    `/api/marketplace/livestock/${listingId}/save`,
    { method: 'POST' }
  );
}
