import { rentalTerms } from '../rentalTerms';
import { isHttpUrl, stripMongoOperators } from '../security/input';
import { stripTrustFields } from './trustFields';

/** http(s)/same-origin URL, or an inline raster image (data:image/png|jpeg|webp|gif) up to ~2 MB. */
function isSafeImage(v: unknown): v is string {
  if (typeof v === 'string' && /^data:image\/(png|jpe?g|webp|gif);base64,[A-Za-z0-9+/=]+$/.test(v)) {
    return v.length <= 2_800_000;
  }
  return isHttpUrl(v);
}

export const LISTING_CATEGORIES = ['equipment', 'livestock', 'product'] as const;
export type ListingCategory = (typeof LISTING_CATEGORIES)[number];

/**
 * Fields a seller may set on their own listing. Everything else (sellerId, status,
 * featured, boostedUntil, viewsCount, …) is server-controlled and never copied
 * from the request body (mass-assignment protection).
 */
export type ListingInput = {
  name?: string;
  description?: string;
  condition?: 'new' | 'used';
  price?: number;
  images?: string[];
  location?: string;
  tags?: string[];
  quantity?: number;
  unit?: string;
  specifications?: Record<string, unknown>;
};

export type ParseResult = { ok: true; data: ListingInput } | { ok: false; error: string };

/**
 * Validate and normalise listing fields from a request body.
 * `partial` = true for updates (only provided fields are returned).
 */
export function parseListingInput(body: unknown, { partial = false } = {}): ParseResult {
  const b = (body && typeof body === 'object' ? body : {}) as Record<string, unknown>;
  const out: ListingInput = {};

  const has = (k: string) => b[k] !== undefined && b[k] !== null && b[k] !== '';

  if (!partial) {
    for (const f of ['name', 'description', 'condition', 'price', 'images', 'location']) {
      if (!has(f)) return { ok: false, error: `Missing required field: ${f}` };
    }
  }

  if (has('name')) out.name = String(b.name).slice(0, 200);
  if (has('description')) out.description = String(b.description).slice(0, 5000);
  if (has('condition')) {
    if (b.condition !== 'new' && b.condition !== 'used') return { ok: false, error: 'Invalid condition' };
    out.condition = b.condition;
  }
  if (has('price')) {
    const p = Number(b.price);
    if (!Number.isFinite(p) || p <= 0 || p > 1e9) return { ok: false, error: 'Price must be greater than 0' };
    out.price = p;
  }
  if (has('images')) {
    if (!Array.isArray(b.images)) return { ok: false, error: 'images must be an array of URLs' };
    const imgs = b.images.filter(isSafeImage).slice(0, 10);
    if (imgs.length === 0) return { ok: false, error: 'At least one valid image URL is required' };
    out.images = imgs;
  }
  if (has('location')) out.location = String(b.location).slice(0, 200);
  if (has('tags') && Array.isArray(b.tags)) out.tags = b.tags.map((t) => String(t).slice(0, 50)).slice(0, 20);
  if (has('quantity')) {
    const q = Number(b.quantity);
    if (Number.isFinite(q) && q >= 0) out.quantity = q;
  }
  if (has('unit')) out.unit = String(b.unit).slice(0, 30);
  if (has('specifications') && typeof b.specifications === 'object' && !Array.isArray(b.specifications)) {
    // Trust fields (verified badge) are admin-only; see lib/marketplace/trust.ts.
    const { moisture, minimumOrder } = b.specifications as Record<string, unknown>;
    if (moisture !== undefined && moisture !== '' &&
        (!/^\d+(\.\d+)?$/.test(String(moisture)) || Number(moisture) > 100)) {
      return { ok: false, error: 'Moisture must be a percentage from 0 to 100' };
    }
    if (minimumOrder !== undefined && minimumOrder !== '' &&
        (!/^\d+(\.\d+)?$/.test(String(minimumOrder)) || Number(minimumOrder) <= 0 ||
        Number(minimumOrder) > (out.quantity ?? 1e9))) {
      return { ok: false, error: 'Minimum order must be positive and within the available quantity' };
    }
    out.specifications = stripTrustFields(stripMongoOperators(b.specifications as Record<string, unknown>));
    if (out.specifications.rental !== undefined) {
      const parsed = rentalTerms.safeParse(out.specifications.rental);
      if (!parsed.success) return { ok: false, error: 'Check rental dates, daily rate, service radius and terms.' };
      out.specifications.rental = parsed.data;
    }
  }
  return { ok: true, data: out };
}

/** Existing records without an expiry retain their existing moderation state. */
export function activeListing(now = new Date()) {
  return { status: 'approved', $and: [{ $or: [{ expiresAt: null }, { expiresAt: { $gt: now } }] }] };
}

export function listingExpiry(category: string) {
  return category === 'livestock' ? undefined : new Date(Date.now() + 30 * 86400000);
}
