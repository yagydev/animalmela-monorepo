/* localStorage-based listing store for mock post/edit/approval flow */

export type ListingStatus = 'draft' | 'pending' | 'under_review' | 'approved' | 'rejected';
export type ListingType = 'equipment' | 'livestock';

export type LocalListing = {
  id: string;
  type: ListingType;
  status: ListingStatus;
  submittedAt: string;
  updatedAt: string;
  reviewNote?: string;

  // Common
  name: string;
  description: string;
  price: number;
  location: string;
  state: string;
  images: string[];
  sellerName: string;
  sellerPhone: string;
  condition: 'new' | 'used';

  // Equipment-specific
  equipmentType?: string;
  brand?: string;
  model?: string;
  year?: number;
  hp?: number;
  cc?: number;

  // Livestock-specific
  animalType?: string;
  breed?: string;
  milkYield?: number;
  ageYears?: number;
  pregnant?: boolean;
  lactationStatus?: string;
  verifiedListing?: boolean;
  negotiable?: boolean;
};

const KEY = 'km_local_listings';

export function getListings(): LocalListing[] {
  if (typeof window === 'undefined') return [];
  try {
    return JSON.parse(localStorage.getItem(KEY) || '[]') as LocalListing[];
  } catch {
    return [];
  }
}

export function getListing(id: string): LocalListing | undefined {
  return getListings().find((l) => l.id === id);
}

export function saveListing(listing: LocalListing): void {
  const all = getListings();
  const idx = all.findIndex((l) => l.id === listing.id);
  if (idx >= 0) all[idx] = listing;
  else all.push(listing);
  localStorage.setItem(KEY, JSON.stringify(all));
}

export function deleteListing(id: string): void {
  const all = getListings().filter((l) => l.id !== id);
  localStorage.setItem(KEY, JSON.stringify(all));
}

export function updateListingStatus(
  id: string,
  status: ListingStatus,
  reviewNote?: string
): void {
  const all = getListings();
  const item = all.find((l) => l.id === id);
  if (item) {
    item.status = status;
    item.updatedAt = new Date().toISOString();
    if (reviewNote !== undefined) item.reviewNote = reviewNote;
    localStorage.setItem(KEY, JSON.stringify(all));
  }
}

export function newId(): string {
  return `local-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
}

export const STATUS_LABEL: Record<ListingStatus, string> = {
  draft: 'Draft',
  pending: 'Pending Review',
  under_review: 'Under Review',
  approved: 'Live ✓',
  rejected: 'Rejected',
};

export const STATUS_COLOR: Record<ListingStatus, string> = {
  draft: 'bg-gray-100 text-gray-700',
  pending: 'bg-yellow-100 text-yellow-800',
  under_review: 'bg-blue-100 text-blue-800',
  approved: 'bg-green-100 text-green-800',
  rejected: 'bg-red-100 text-red-700',
};

/* Simulate the review pipeline — called once after submission */
export function simulateReview(id: string): void {
  // 2s → under_review, 6s → approved
  setTimeout(() => updateListingStatus(id, 'under_review'), 2000);
  setTimeout(() => updateListingStatus(id, 'approved'), 6000);
}
