/**
 * The farmers-market product APIs must never serve invented sample products
 * (fake sellers, view/like counts, return policies, "money back" guarantees).
 * With nothing in the database they return 404 / an empty list, and with the
 * database down they return 503: never sample data.
 */
import { NextRequest } from 'next/server';

const connectDB = jest.fn();
jest.mock('../../lib/mongodb', () => ({ connectDB: (...a: unknown[]) => connectDB(...a) }));

const findById = jest.fn();
const find = jest.fn();
const countDocuments = jest.fn();
jest.mock('../../lib/models/MarketplaceListing', () => ({
  __esModule: true,
  default: {
    findById: (...a: unknown[]) => findById(...a),
    find: (...a: unknown[]) => find(...a),
    countDocuments: (...a: unknown[]) => countDocuments(...a),
  },
}));
jest.mock('../../lib/auth/guard', () => ({ requireUser: jest.fn(), ownsOrAdmin: jest.fn() }));

import { GET as getListing } from '../../src/app/api/farmers-market/marketplace/[id]/route';
import { GET as listListings } from '../../src/app/api/farmers-market/marketplace/route';
import { GET as getCart } from '../../src/app/api/farmers-market/cart/route';
import { GET as getSellerListings } from '../../src/app/api/farmers-market/listings/route';
import { GET as getOrders } from '../../src/app/api/farmers-market/orders/route';
import { toProductDetails } from '../../lib/marketplace/productDetails';

const SAMPLE_MARKERS = /Basmati|Organic Wheat|Rajesh Kumar|Priya Sharma|money back|satisfaction|return policy|warranty/i;

const req = (url: string) => new NextRequest(new URL(url, 'http://localhost'));
const VALID_ID = '64b7f0c2a1b2c3d4e5f60718';

beforeEach(() => {
  jest.clearAllMocks();
  jest.spyOn(console, 'error').mockImplementation(() => {});
  connectDB.mockResolvedValue(undefined);
});

describe('GET /api/farmers-market/marketplace/[id]', () => {
  it('returns 404, not a sample product, when the listing is not in the database', async () => {
    findById.mockReturnValue({ select: () => Promise.resolve(null) });
    const res = await getListing(req(`/api/farmers-market/marketplace/${VALID_ID}`), { params: { id: VALID_ID } });
    const body = await res.json();
    expect(res.status).toBe(404);
    expect(body.success).toBe(false);
    expect(body.listing).toBeUndefined();
  });

  it.each(['1', '2'])('returns 404 for the old demo id %s without touching sample data', async (id) => {
    const res = await getListing(req(`/api/farmers-market/marketplace/${id}`), { params: { id } });
    const body = await res.json();
    expect(res.status).toBe(404);
    expect(body.listing).toBeUndefined();
    expect(JSON.stringify(body)).not.toMatch(SAMPLE_MARKERS);
  });

  it('returns 503 with no listing when the database is unavailable', async () => {
    connectDB.mockRejectedValue(new Error('ECONNREFUSED'));
    for (const id of [VALID_ID, '1']) {
      const res = await getListing(req(`/api/farmers-market/marketplace/${id}`), { params: { id } });
      const body = await res.json();
      expect([404, 503]).toContain(res.status);
      expect(body.listing).toBeUndefined();
      expect(JSON.stringify(body)).not.toMatch(SAMPLE_MARKERS);
    }
  });

  it('returns the real listing when it exists', async () => {
    const listing = { _id: VALID_ID, name: 'Wheat (Sharbati)', price: 2400, status: 'approved' };
    findById.mockReturnValue({ select: () => Promise.resolve(listing) });
    const res = await getListing(req(`/api/farmers-market/marketplace/${VALID_ID}`), { params: { id: VALID_ID } });
    expect(res.status).toBe(200);
    expect((await res.json()).listing).toEqual(listing);
  });
});

describe('GET /api/farmers-market/marketplace', () => {
  const chain = (docs: unknown[]) => ({
    sort: () => ({ skip: () => ({ limit: () => ({ lean: () => Promise.resolve(docs) }) }) }),
  });

  it('returns an empty list when the database has no approved listings', async () => {
    find.mockReturnValue(chain([]));
    countDocuments.mockResolvedValue(0);
    const res = await listListings(req('/api/farmers-market/marketplace'));
    const body = await res.json();
    expect(res.status).toBe(200);
    expect(body.listings).toEqual([]);
    expect(body.pagination.total).toBe(0);
    expect(find).toHaveBeenCalledWith(expect.objectContaining({ status: 'approved' }));
  });

  it('returns 503 and an empty list when the database is unavailable', async () => {
    connectDB.mockRejectedValue(new Error('ECONNREFUSED'));
    const res = await listListings(req('/api/farmers-market/marketplace'));
    const body = await res.json();
    expect(res.status).toBe(503);
    expect(body.listings).toEqual([]);
  });

  it('maps real listings without adding ratings, guarantees or return policies', async () => {
    find.mockReturnValue(chain([
      { _id: VALID_ID, name: 'Sharbati wheat', price: 2400, category: 'product', location: 'Sehore, MP', sellerName: 'Asha', images: [] },
    ]));
    countDocuments.mockResolvedValue(1);
    const body = await (await listListings(req('/api/farmers-market/marketplace'))).json();
    expect(body.listings).toHaveLength(1);
    const [card] = body.listings;
    expect(card).toMatchObject({ _id: VALID_ID, title: 'Sharbati wheat', sellerId: { name: 'Asha' }, location: { state: 'Sehore, MP' } });
    for (const k of ['rating', 'totalRatings', 'warranty', 'returnPolicy', 'views', 'likes']) expect(card).not.toHaveProperty(k);
  });
});

describe('farmers-market endpoints without a backing store', () => {
  it('cart, seller listings and orders are empty rather than sample data', async () => {
    const cart = await (await getCart(req('/api/farmers-market/cart'))).json();
    expect(cart.cart.items).toEqual([]);
    const listings = await (await getSellerListings(req('/api/farmers-market/listings'))).json();
    expect(listings.listings).toEqual([]);
    const orders = await (await getOrders(req('/api/farmers-market/orders'))).json();
    expect(orders.data).toEqual([]);
  });
});

describe('toProductDetails', () => {
  it('returns null for missing or malformed listings', () => {
    expect(toProductDetails(null)).toBeNull();
    expect(toProductDetails({ _id: 'x' })).toBeNull();
  });

  it('carries only real listing fields and hides internal verification flags', () => {
    const d = toProductDetails({
      _id: VALID_ID,
      name: 'Sharbati wheat',
      price: 2400,
      category: 'product',
      location: 'Sehore, MP',
      sellerName: 'Asha',
      sellerPhone: '9000000000',
      viewsCount: 3,
      specifications: { variety: 'Sharbati', verifiedListing: true },
      warranty: '100% satisfaction or money back',
      returnPolicy: '7-day returns',
    });
    expect(d).not.toBeNull();
    expect(d!.title).toBe('Sharbati wheat');
    expect(d!.specifications).toEqual({ variety: 'Sharbati' });
    expect(JSON.stringify(d)).not.toMatch(/money back|returns/i);
  });
});
