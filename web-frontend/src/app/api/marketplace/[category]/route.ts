import { NextRequest, NextResponse } from 'next/server';
import { activeListing, listingExpiry } from '@/lib/marketplace/listingInput';
import dbConnect from '@/lib/dbConnect';
import MarketplaceListing from '@/lib/models/MarketplaceListing';
import { requireUser } from '@/lib/auth/guard';
import { clampInt, containsRegex } from '@/lib/security/input';
import { parseListingInput } from '@/lib/marketplace/listingInput';

function isDbUnavailableError(error: unknown): boolean {
  const message = error instanceof Error ? error.message : String(error);
  return (
    message.includes('ECONNREFUSED') ||
    message.includes('buffering timed out') ||
    message.includes('ServerSelectionError')
  );
}

// GET /api/marketplace/[category] - Fetch listings by category
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ category: string }> }
) {
  try {
    await dbConnect();
    
    const { category } = await params;
    const { searchParams } = request.nextUrl;
    
    // Validate category
    if (!['equipment', 'livestock', 'product'].includes(category)) {
      return NextResponse.json(
        { success: false, error: 'Invalid category' },
        { status: 400 }
      );
    }

    const page = clampInt(searchParams.get('page'), 1, 1, 10_000);
    const limit = clampInt(searchParams.get('limit'), 12, 1, 48);
    const condition = searchParams.get('condition');
    const minPrice = searchParams.get('minPrice');
    const maxPrice = searchParams.get('maxPrice');
    const location = searchParams.get('location');
    const search = searchParams.get('search');
    const sortBy = searchParams.get('sortBy') || 'createdAt';
    const sortOrder = searchParams.get('sortOrder') || 'desc';

    // Build filter object
    const filters: any = { 
      category, 
      ...activeListing()
    };
    
    if (condition && ['new', 'used'].includes(condition)) {
      filters.condition = condition;
    }
    
    if (minPrice || maxPrice) {
      filters.price = {};
      if (minPrice) filters.price.$gte = parseInt(minPrice);
      if (maxPrice) filters.price.$lte = parseInt(maxPrice);
    }
    
    if (location) {
      filters.location = containsRegex(location);
    }
    
    if (search) {
      filters.$or = [
        { name: containsRegex(search) },
        { description: containsRegex(search) },
        { 'specifications.variety': containsRegex(search) },
        { 'specifications.grade': containsRegex(search) },
        { tags: containsRegex(search) }
      ];
    }

    // Build sort object
    const sort: any = {};
    if (sortBy === 'price-asc' || sortBy === 'price-desc') {
      sort.price = sortBy === 'price-asc' ? 1 : -1;
    } else if (sortBy === 'price') {
      sort.price = sortOrder === 'asc' ? 1 : -1;
    } else if (sortBy === 'name') {
      sort.name = searchParams.get('sortOrder') === 'desc' ? -1 : 1;
    } else {
      sort.featured = -1;
      sort.createdAt = sortOrder === 'asc' ? 1 : -1;
    }

    // Calculate pagination
    const skip = (page - 1) * limit;

    // Execute query
    const [listings, totalCount] = await Promise.all([
      MarketplaceListing.find(filters)
        .select('-sellerPhone -moderationNote -verificationNote -verifiedBy')
        .sort(sort)
        .skip(skip)
        .limit(limit)
        .lean(),
      MarketplaceListing.countDocuments(filters)
    ]);

    // Calculate pagination info
    const totalPages = Math.ceil(totalCount / limit);
    const hasNextPage = page < totalPages;
    const hasPrevPage = page > 1;

    return NextResponse.json({
      success: true,
      data: listings,
      pagination: {
        currentPage: page,
        totalPages,
        totalCount,
        hasNextPage,
        hasPrevPage,
        limit
      }
    });

  } catch (error) {
    console.error('Category API Error:', error);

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

// POST /api/marketplace/[category] - Create new listing in specific category
export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ category: string }> }
) {
  try {
    const auth = await requireUser(request);
    if (!auth.ok) return auth.response;

    await dbConnect();
    
    const { category } = await params;
    const body = await request.json();
    
    // Validate category
    if (!['equipment', 'livestock', 'product'].includes(category)) {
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
      category,
      sellerId: auth.user.id,
      sellerName: auth.user.name,
      sellerPhone: body.sharePhone === true ? auth.user.mobile || undefined : undefined,
      expiresAt: listingExpiry(category),
      status: 'pending', // New listings need approval
      featured: false,
    });

    return NextResponse.json({
      success: true,
      data: listing,
      message: 'Listing created successfully. It will be reviewed before going live.'
    }, { status: 201 });

  } catch (error) {
    console.error('Create Category Listing Error:', error);
    return NextResponse.json(
      { success: false, error: 'Failed to create listing' },
      { status: 500 }
    );
  }
}
