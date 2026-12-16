import { NextRequest, NextResponse } from 'next/server';
import { activeListing, listingExpiry } from '@/lib/marketplace/listingInput';
import dbConnect from '@/lib/dbConnect';
import MarketplaceListing from '@/lib/models/MarketplaceListing';
import MarketplaceUser from '@/lib/models/MarketplaceUser';
import { requireUser } from '@/lib/auth/guard';
import { clampInt, containsRegex } from '@/lib/security/input';
import { LISTING_CATEGORIES, parseListingInput, type ListingCategory } from '@/lib/marketplace/listingInput';

function isDbUnavailableError(error: unknown): boolean {
  const message = error instanceof Error ? error.message : String(error);
  return (
    message.includes('ECONNREFUSED') ||
    message.includes('buffering timed out') ||
    message.includes('ServerSelectionError')
  );
}

// GET /api/marketplace - Fetch all listings with filters
export async function GET(request: NextRequest) {
  try {
    await dbConnect();
    
    const { searchParams } = request.nextUrl;
    const page = clampInt(searchParams.get('page'), 1, 1, 10_000);
    const limit = clampInt(searchParams.get('limit'), 12, 1, 48);
    const category = searchParams.get('category');
    const condition = searchParams.get('condition');
    const minPrice = searchParams.get('minPrice');
    const maxPrice = searchParams.get('maxPrice');
    const location = searchParams.get('location');
    const search = searchParams.get('search');
    const sortBy = searchParams.get('sortBy') || 'createdAt';
    const sortOrder = searchParams.get('sortOrder') || 'desc';

    // Build query
    const query: any = { ...activeListing() };
    
    if (category && category !== 'all' && ['equipment', 'livestock', 'product'].includes(category)) {
      query.category = category;
    }
    
    if (condition && condition !== 'all' && ['new', 'used'].includes(condition)) {
      query.condition = condition;
    }
    
    if (minPrice) {
      query.price = { ...query.price, $gte: parseInt(minPrice) };
    }
    
    if (maxPrice) {
      query.price = { ...query.price, $lte: parseInt(maxPrice) };
    }
    
    if (location) {
      query.location = containsRegex(location);
    }
    
    if (search) {
      query.$or = [
        { name: containsRegex(search) },
        { description: containsRegex(search) },
        { 'specifications.variety': containsRegex(search) },
        { 'specifications.grade': containsRegex(search) },
        { tags: containsRegex(search) }
      ];
    }

    // Build sort
    let sort: any = {};
    if (sortBy === 'price-asc' || sortBy === 'price-desc') {
      sort.price = sortBy === 'price-asc' ? 1 : -1;
    } else if (sortBy === 'price') {
      sort.price = sortOrder === 'asc' ? 1 : -1;
    } else if (sortBy === 'name') {
      sort.name = searchParams.get('sortOrder') === 'desc' ? -1 : 1;
    } else {
      sort.featured = -1; // Featured first
      sort.createdAt = sortOrder === 'asc' ? 1 : -1;
    }

    // Calculate pagination
    const skip = (page - 1) * limit;
    
    // Execute query
    const [listings, totalCount] = await Promise.all([
      MarketplaceListing.find(query)
        .select('-sellerPhone -moderationNote -verificationNote -verifiedBy')
        .sort(sort)
        .skip(skip)
        .limit(limit)
        .lean(),
      MarketplaceListing.countDocuments(query)
    ]);

    const totalPages = Math.ceil(totalCount / limit);

    return NextResponse.json({
      success: true,
      data: listings,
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
    console.error('Marketplace API Error:', error);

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
        warning: 'Database is unavailable. Showing empty results.'
      });
    }

    return NextResponse.json(
      { success: false, error: 'Failed to fetch listings' },
      { status: 500 }
    );
  }
}


// POST /api/marketplace - Create new listing
export async function POST(request: NextRequest) {
  try {
    const auth = await requireUser(request);
    if (!auth.ok) return auth.response;

    await dbConnect();
    
    const body = await request.json();

    if (!LISTING_CATEGORIES.includes(body?.category as ListingCategory)) {
      return NextResponse.json(
        { success: false, error: 'Invalid category' },
        { status: 400 }
      );
    }

    const parsed = parseListingInput(body);
    if (!parsed.ok) {
      return NextResponse.json({ success: false, error: parsed.error }, { status: 400 });
    }

    // Seller identity comes from the session, never from the request body.
    const listing = await MarketplaceListing.create({
      ...parsed.data,
      category: body.category,
      sellerId: auth.user.id,
      sellerName: auth.user.name,
      sellerPhone: body.sharePhone === true ? auth.user.mobile || undefined : undefined,
      expiresAt: listingExpiry(body.category),
      status: 'pending', // New listings need approval
      featured: false,
    });

    // Best-effort seller stats (legacy MarketplaceUser profile, if one exists for this id)
    await MarketplaceUser.updateOne(
      { _id: auth.user.id },
      { $inc: { totalListings: 1 }, $set: { lastActive: new Date() } }
    ).catch(() => undefined);

    return NextResponse.json({
      success: true,
      data: listing,
      message: 'Listing created successfully. It will be reviewed before going live.'
    }, { status: 201 });

  } catch (error) {
    console.error('Create Listing Error:', error);
    return NextResponse.json(
      { success: false, error: 'Failed to create listing' },
      { status: 500 }
    );
  }
}
