import { NextRequest, NextResponse } from 'next/server';
import { connectDB } from '@/lib/mongodb';
import { activeListing } from '@/lib/marketplace/listingInput';
import MarketplaceListing from '@/lib/models/MarketplaceListing';
import { clampInt, containsRegex, scalar } from '@/lib/security/input';

/**
 * Approved marketplace listings for the farmers-market browser.
 *
 * Only real listings from the database are returned. When there are none the
 * response is an empty list; when the database is unreachable it is a 503 with
 * an empty list. There is no sample data to fall back on.
 */

type CardListing = {
  _id: string;
  title: string;
  description: string;
  price: number;
  unit?: string;
  quantity?: number;
  category: string;
  images: string[];
  sellerId: { _id?: string; name?: string };
  location: { state?: string };
  createdAt?: string;
};

function toCard(doc: Record<string, any>): CardListing {
  return {
    _id: String(doc._id),
    title: doc.name,
    description: doc.description ?? '',
    price: doc.price,
    unit: doc.unit,
    quantity: doc.quantity,
    category: doc.category,
    images: Array.isArray(doc.images) ? doc.images : [],
    sellerId: { _id: doc.sellerId, name: doc.sellerName },
    location: { state: doc.location },
    createdAt: doc.createdAt ? new Date(doc.createdAt).toISOString() : undefined,
  };
}

const SORTS: Record<string, Record<string, 1 | -1>> = {
  newest: { createdAt: -1 },
  price_low: { price: 1 },
  price_high: { price: -1 },
};

export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const page = clampInt(searchParams.get('page'), 1, 1, 1000);
  const limit = clampInt(searchParams.get('limit'), 20, 1, 50);

  const query: Record<string, unknown> = activeListing();
  const category = scalar(searchParams.get('category'));
  if (typeof category === 'string' && category) query.category = category;
  const location = searchParams.get('location');
  if (location) query.location = containsRegex(location);
  const minPrice = Number(searchParams.get('minPrice'));
  const maxPrice = Number(searchParams.get('maxPrice'));
  const price: Record<string, number> = {};
  if (searchParams.get('minPrice') && Number.isFinite(minPrice)) price.$gte = minPrice;
  if (searchParams.get('maxPrice') && Number.isFinite(maxPrice)) price.$lte = maxPrice;
  if (Object.keys(price).length) query.price = price;

  const sort = SORTS[searchParams.get('sortBy') || 'newest'] ?? SORTS.newest;
  const empty = { page, limit, total: 0, pages: 0 };

  try {
    await connectDB();
  } catch (dbError) {
    console.error('Farmers market listings: database unavailable:', (dbError as Error)?.message);
    return NextResponse.json(
      { success: false, error: 'Listings are temporarily unavailable', listings: [], pagination: empty },
      { status: 503 }
    );
  }

  try {
    const [docs, total] = await Promise.all([
      MarketplaceListing.find(query)
        .sort(sort)
        .skip((page - 1) * limit)
        .limit(limit)
        .lean(),
      MarketplaceListing.countDocuments(query),
    ]);

    return NextResponse.json({
      success: true,
      listings: (docs as Record<string, any>[]).map(toCard),
      pagination: { page, limit, total, pages: Math.ceil(total / limit) },
    });
  } catch (error) {
    console.error('Marketplace API error:', error);
    return NextResponse.json(
      { success: false, error: 'Failed to fetch marketplace listings', listings: [], pagination: empty },
      { status: 500 }
    );
  }
}
