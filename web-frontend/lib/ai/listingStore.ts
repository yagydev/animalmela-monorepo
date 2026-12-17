import dbConnect from '../dbConnect';
import { activeListing } from '../marketplace/listingInput';
import MarketplaceListing from '../models/MarketplaceListing';
import { containsRegex } from '../security/input';
import type { ListingFilter, ListingRow, ListingSource } from './listings';

/** Candidates read for one search; relevance is ranked in memory. */
const CANDIDATES = 200;

/**
 * Approved, unexpired listings from MongoDB, newest first, never with seller contact details.
 * Read at question time, so a changed price or a sold or deleted listing shows at once (EV-121, EV-123).
 */
export function listingFilter({ category, maxPrice, location }: ListingFilter, now = new Date()) {
  const filter: Record<string, unknown> = { ...activeListing(now) };
  if (category) filter.category = category;
  if (maxPrice !== undefined) filter.price = { $gt: 0, $lte: maxPrice };
  if (location) filter.location = containsRegex(location);
  return filter;
}

export const mongoListingSource: ListingSource = async (query) => {
  await dbConnect();
  const now = new Date();
  const rows = await MarketplaceListing.find(listingFilter(query, now))
    .select('name description category price unit quantity location tags boostedUntil')
    .sort({ updatedAt: -1 })
    .limit(CANDIDATES)
    .lean<Record<string, any>[]>();
  return rows.map(
    (r): ListingRow => ({
      id: String(r._id),
      name: String(r.name ?? ''),
      description: String(r.description ?? ''),
      category: r.category,
      price: Number(r.price),
      unit: r.unit || undefined,
      quantity: typeof r.quantity === 'number' ? r.quantity : null,
      location: String(r.location ?? ''),
      tags: Array.isArray(r.tags) ? r.tags.map(String) : [],
      sponsored: !!r.boostedUntil && new Date(r.boostedUntil) > now,
    }),
  );
};
