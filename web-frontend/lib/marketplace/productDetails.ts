/**
 * Maps a stored MarketplaceListing (as returned by
 * /api/farmers-market/marketplace/[id]) to what the farmers-market product page
 * shows. Only fields that exist on a real listing are carried over: there is no
 * rating, review, return-policy, warranty or shipping data in the database, so
 * none is shown, and nothing is invented to fill the gaps.
 */
export interface ProductDetails {
  id: string;
  title: string;
  description: string;
  price: number;
  unit?: string;
  quantity?: number;
  category: string;
  condition?: string;
  images: string[];
  location?: string;
  sellerName?: string;
  sellerPhone?: string;
  specifications: Record<string, string>;
  views?: number;
  createdAt?: string;
}

const str = (v: unknown): string | undefined =>
  typeof v === 'string' && v.trim() ? v.trim() : undefined;

const num = (v: unknown): number | undefined =>
  typeof v === 'number' && Number.isFinite(v) ? v : undefined;

/** Internal flags kept in `specifications` that are not product facts. */
const HIDDEN_SPEC_KEYS = new Set(['verifiedListing', 'verificationStatus']);

export function toProductDetails(raw: unknown): ProductDetails | null {
  if (!raw || typeof raw !== 'object') return null;
  const l = raw as Record<string, unknown>;
  const id = str(l._id) ?? str(l.id);
  const title = str(l.name) ?? str(l.title);
  const price = num(l.price);
  if (!id || !title || price === undefined) return null;

  const specifications: Record<string, string> = {};
  if (l.specifications && typeof l.specifications === 'object') {
    for (const [k, v] of Object.entries(l.specifications as Record<string, unknown>)) {
      if (HIDDEN_SPEC_KEYS.has(k)) continue;
      if (typeof v === 'string' || typeof v === 'number') {
        const s = String(v).trim();
        if (s) specifications[k] = s;
      }
    }
  }

  return {
    id,
    title,
    description: str(l.description) ?? '',
    price,
    unit: str(l.unit),
    quantity: num(l.quantity),
    category: str(l.category) ?? '',
    condition: str(l.condition),
    images: Array.isArray(l.images) ? l.images.filter((i): i is string => typeof i === 'string' && !!i) : [],
    location: str(l.location),
    sellerName: str(l.sellerName),
    sellerPhone: str(l.sellerPhone),
    specifications,
    views: num(l.viewsCount),
    createdAt: str(l.createdAt),
  };
}
