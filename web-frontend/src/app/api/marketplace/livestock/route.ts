import { NextRequest, NextResponse } from 'next/server';
import dbConnect from '@/lib/dbConnect';
import MarketplaceListing from '@/lib/models/MarketplaceListing';
import { checkRateLimit } from '@/lib/rateLimit';
import { optionalUser, requireUser } from '@/lib/auth/guard';
import { clampInt, containsRegex, escapeRegex, stripMongoOperators } from '@/lib/security/input';
import type { AnimalType } from '@/lib/livestock/livestockSpecifications';
import { stripTrustFields, withTrustedBadge } from '@/lib/marketplace/trustFields';

const ANIMAL_TYPES: AnimalType[] = ['cow', 'buffalo', 'goat', 'sheep', 'poultry', 'other'];

/** True when Mongo is unreachable, misconfigured on Vercel, or auth/network to Atlas failed. */
function isDbUnavailableError(error: unknown): boolean {
  const message = error instanceof Error ? error.message : String(error);
  return /ECONNREFUSED|ENOTFOUND|ETIMEDOUT|ESERVFAIL|querySrv|buffering timed out|SelectionError|MongoNetworkError|SSL alert|tlsv1|authentication failed|bad auth|not authorized|whitelist|IpWhitelist|Missing MONGODB_URI|MONGODB_URI or DATABASE_URL|must be mongodb|connection.*timed out|socket closed|Primary stepped down|ReplicaSetNoPrimary/i.test(
    message
  );
}

/** GET /api/marketplace/livestock — browse advanced livestock listings (Mongo, category=livestock). */
export async function GET(request: NextRequest) {
  try {
    await dbConnect();
    const { searchParams } = request.nextUrl;
    const page = clampInt(searchParams.get('page'), 1, 1, 10_000);
    const limit = clampInt(searchParams.get('limit'), 12, 1, 48);
    const animalType = searchParams.get('animalType')?.toLowerCase();
    const breed = searchParams.get('breed')?.trim();
    const minPrice = searchParams.get('minPrice');
    const maxPrice = searchParams.get('maxPrice');
    const location = searchParams.get('location')?.trim();
    const q = searchParams.get('q')?.trim();
    const verifiedOnly = searchParams.get('verifiedOnly') === '1' || searchParams.get('verifiedOnly') === 'true';
    const minMilk = searchParams.get('minMilk');
    const sortBy = searchParams.get('sortBy') || 'createdAt';
    const sellerId = searchParams.get('sellerId')?.trim();
    const includePending = searchParams.get('includePending') === '1';
    const state = searchParams.get('state')?.trim();
    const district = searchParams.get('district')?.trim();

    const and: Record<string, unknown>[] = [];

    if (sellerId) {
      and.push({ sellerId: String(sellerId).slice(0, 64) });
    }

    if (animalType && ANIMAL_TYPES.includes(animalType as AnimalType)) {
      and.push({ 'specifications.animalType': animalType });
    }
    if (breed) {
      and.push({ 'specifications.breed': containsRegex(breed) });
    }
    if (verifiedOnly) {
      and.push({ verificationStatus: 'verified' });
    }
    if (minPrice || maxPrice) {
      const price: Record<string, number> = {};
      if (minPrice) price.$gte = parseInt(minPrice, 10);
      if (maxPrice) price.$lte = parseInt(maxPrice, 10);
      and.push({ price });
    }
    if (location) {
      and.push({
        $or: [
          { location: containsRegex(location) },
          { 'specifications.city': containsRegex(location) },
          { 'specifications.state': containsRegex(location) }
        ]
      });
    }
    if (state) {
      and.push({ 'specifications.state': containsRegex(state) });
    }
    if (district) {
      and.push({ 'specifications.city': containsRegex(district) });
    }
    if (minMilk) {
      const v = parseFloat(minMilk);
      if (!Number.isNaN(v)) and.push({ 'specifications.milkYieldPerDay': { $gte: v } });
    }
    if (q) {
      const safe = escapeRegex(q.slice(0, 100));
      and.push({
        $or: [
          { name: { $regex: safe, $options: 'i' } },
          { description: { $regex: safe, $options: 'i' } },
          { tags: { $regex: safe, $options: 'i' } },
          { 'specifications.breed': { $regex: safe, $options: 'i' } },
        ],
      });
    }

    // Pending/rejected listings are visible only to their owner (or an admin).
    let canSeePending = false;
    if (includePending && sellerId) {
      const me = await optionalUser(request);
      canSeePending = Boolean(me && (me.isAdmin || me.id === sellerId));
    }
    const statusFilter = canSeePending ? { $in: ['approved', 'pending', 'rejected'] as const } : 'approved';
    const base: Record<string, unknown> = { category: 'livestock', status: statusFilter };
    const filters: Record<string, unknown> = and.length > 0 ? { ...base, $and: and } : base;

    const sort: Record<string, 1 | -1> = { featured: -1 };
    if (sortBy === 'price-asc') sort.price = 1;
    else if (sortBy === 'price-desc') sort.price = -1;
    else if (sortBy === 'milk-desc') sort['specifications.milkYieldPerDay'] = -1;
    else sort.createdAt = -1;

    const skip = (page - 1) * limit;
    const [listings, totalCount] = await Promise.all([
      MarketplaceListing.find(filters).sort(sort).skip(skip).limit(limit).lean(),
      MarketplaceListing.countDocuments(filters)
    ]);

    const totalPages = Math.ceil(totalCount / limit) || 1;

    return NextResponse.json({
      success: true,
      data: listings.map((l) => withTrustedBadge(l as { verificationStatus?: string; specifications?: Record<string, unknown> })),
      pagination: {
        currentPage: page,
        totalPages,
        totalCount,
        hasNextPage: page < totalPages,
        hasPrevPage: page > 1,
        limit
      }
    });
  } catch (error) {
    console.error('Livestock browse error:', error);
    if (isDbUnavailableError(error)) {
      return NextResponse.json({
        success: true,
        data: [],
        pagination: {
          currentPage: 1,
          totalPages: 0,
          totalCount: 0,
          hasNextPage: false,
          hasPrevPage: false,
          limit: 12
        },
        warning: 'Database unavailable.'
      });
    }
    return NextResponse.json({ success: false, error: 'Failed to fetch livestock listings' }, { status: 500 });
  }
}

/** POST /api/marketplace/livestock — create livestock listing (pending approval). */
export async function POST(request: NextRequest) {
  const limited = checkRateLimit(request, { limit: 5, windowMs: 60 * 60 * 1000, prefix: 'livestock:create' });
  if (limited) return limited;

  try {
    const auth = await requireUser(request);
    if (!auth.ok) return auth.response;

    await dbConnect();
    const body = await request.json();

    const {
      name,
      description,
      price,
      images,
      location,
      sellerName,
      sellerPhone,
      condition = 'used',
      specifications = {},
      tags = [],
      requestVerification
    } = body;

    if (!name || !description || price == null || !location) {
      return NextResponse.json(
        { success: false, error: 'Missing required fields: name, description, price, location' },
        { status: 400 }
      );
    }
    const imgs: string[] = Array.isArray(images)
      ? images.filter((u: unknown) => typeof u === 'string' && u.length <= 2048 && /^(https?:\/\/|\/(?!\/))/i.test(u))
      : [];
    const priceNum = Number(price);
    if (!Number.isFinite(priceNum) || priceNum <= 0) {
      return NextResponse.json({ success: false, error: 'Price must be greater than 0' }, { status: 400 });
    }
    if (imgs.length === 0) {
      return NextResponse.json({ success: false, error: 'At least one image URL is required' }, { status: 400 });
    }

    const rawSpec: Record<string, unknown> =
      typeof specifications === 'object' && specifications !== null && !Array.isArray(specifications)
        ? stripMongoOperators(specifications as Record<string, unknown>)
        : {};
    // The verified badge is granted by an admin only. A seller can ask for it
    // (older clients sent `specifications.verifiedListing: true` for that).
    const wantsVerification = requestVerification === true || rawSpec.verifiedListing === true;
    const spec = stripTrustFields(rawSpec);
    if (spec.animalType && !ANIMAL_TYPES.includes(String(spec.animalType).toLowerCase() as AnimalType)) {
      return NextResponse.json({ success: false, error: 'Invalid animalType' }, { status: 400 });
    }

    const listing = await MarketplaceListing.create({
      name: String(name).slice(0, 200),
      description: String(description).slice(0, 2000),
      category: 'livestock',
      condition: ['new', 'used'].includes(condition) ? condition : 'used',
      price: priceNum,
      images: imgs.slice(0, 10),
      location: String(location).slice(0, 200),
      // Owner is the signed-in user; contact phone defaults to their verified mobile.
      sellerId: auth.user.id,
      sellerName: String(sellerName || auth.user.name).slice(0, 120),
      sellerPhone: auth.user.mobile || (sellerPhone ? String(sellerPhone).replace(/[^\d+]/g, '').slice(0, 15) : undefined),
      status: 'pending',
      featured: false,
      tags: Array.isArray(tags) ? tags.map(String).slice(0, 20) : [],
      specifications: spec,
      verificationStatus: wantsVerification ? 'requested' : 'none',
      viewsCount: 0
    });

    return NextResponse.json(
      {
        success: true,
        data: listing,
        message: 'Listing submitted for review. It will appear after approval.'
      },
      { status: 201 }
    );
  } catch (error) {
    console.error('Livestock create error:', error);
    return NextResponse.json({ success: false, error: 'Failed to create listing' }, { status: 500 });
  }
}
