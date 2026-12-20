import dbConnect from '../dbConnect';
import { activeListing } from '../marketplace/listingInput';
import MarketplaceListing from '../models/MarketplaceListing';
import { containsRegex } from '../security/input';
import { rentalTerms } from '../rentalTerms';
import type { ListingFilter, ListingRow, ListingSource } from './listings';
import type { RentalRow, RentalSource } from './rentals';
import type { OwnListing, OwnListingSource } from './support';

/** Candidates read for one search; relevance is ranked in memory. */
const CANDIDATES = 200;

/**
 * Approved, unexpired listings from MongoDB, newest first, never with seller contact details.
 * Read at question time, so a changed price or a sold or deleted listing shows at once (EV-121, EV-123).
 */
const OBJECT_ID = /^[0-9a-f]{24}$/i;

export function listingFilter({ category, maxPrice, location, id }: ListingFilter, now = new Date()) {
  const filter: Record<string, unknown> = { ...activeListing(now) };
  // A malformed id matches nothing rather than reaching the query.
  if (id !== undefined) filter._id = OBJECT_ID.test(id) ? id : '000000000000000000000000';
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

/**
 * Approved equipment listings with valid rental terms whose offered dates have not ended (EV-161,
 * EV-163). Bookings for particular days are not checked here: the answer says availability for the
 * farmer's dates is unconfirmed and links to /rentals, which checks them.
 */
export function rentalFilter({ location, today, id }: { location?: string; today: string; id?: string }, now = new Date()) {
  const filter: Record<string, unknown> = {
    ...activeListing(now),
    category: 'equipment',
    'specifications.rental.until': { $gte: today },
  };
  if (id !== undefined) filter._id = OBJECT_ID.test(id) ? id : '000000000000000000000000';
  if (location) filter.location = containsRegex(location);
  return filter;
}

export const mongoRentalSource: RentalSource = async (query) => {
  await dbConnect();
  const docs = await MarketplaceListing.find(rentalFilter(query))
    .select('name description location tags specifications.rental')
    .sort({ updatedAt: -1 })
    .limit(CANDIDATES)
    .lean<Record<string, any>[]>();
  return docs.flatMap((d): RentalRow[] => {
    const terms = rentalTerms.safeParse(d.specifications?.rental);
    if (!terms.success) return [];
    return [
      {
        id: String(d._id),
        name: String(d.name ?? ''),
        description: String(d.description ?? ''),
        location: String(d.location ?? ''),
        tags: Array.isArray(d.tags) ? d.tags.map(String) : [],
        ...terms.data,
      },
    ];
  });
};

/**
 * The caller's own listings, for listing status in the chat (plan AC-72): only listings whose seller is
 * `owner`, newest first, with just the name, category, status, expiry and the moderator's note.
 */
export const ownListingFilter = (owner: string) => ({ sellerId: owner });

export const mongoOwnListingSource: OwnListingSource = async (owner) => {
  if (!owner) return [];
  await dbConnect();
  const rows = await MarketplaceListing.find(ownListingFilter(owner))
    .select('name category status expiresAt moderationNote')
    .sort({ updatedAt: -1 })
    .limit(10)
    .lean<Record<string, any>[]>();
  return rows.map(
    (r): OwnListing => ({
      id: String(r._id),
      name: String(r.name ?? ''),
      category: String(r.category ?? ''),
      status: r.status,
      expiresAt: r.expiresAt ? new Date(r.expiresAt) : null,
      note: r.moderationNote ? String(r.moderationNote) : undefined,
    }),
  );
};
