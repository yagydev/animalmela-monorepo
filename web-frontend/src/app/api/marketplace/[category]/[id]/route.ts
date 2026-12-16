import { NextRequest, NextResponse } from 'next/server';
import { activeListing, listingExpiry } from '@/lib/marketplace/listingInput';
import dbConnect from '@/lib/dbConnect';
import MarketplaceListing, { type IMarketplaceListing } from '@/lib/models/MarketplaceListing';
import mongoose from 'mongoose';
import { requireUser, ownsOrAdmin } from '@/lib/auth/guard';
import { parseListingInput } from '@/lib/marketplace/listingInput';
import { getSellerRating, withTrustedBadge } from '@/lib/marketplace/trust';

// GET /api/marketplace/[category]/[id] - Get single listing
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ category: string; id: string }> }
) {
  try {
    await dbConnect();
    
    const { category, id } = await params;
    
    // Validate category
    if (!['equipment', 'livestock', 'product'].includes(category)) {
      return NextResponse.json(
        { success: false, error: 'Invalid category' },
        { status: 400 }
      );
    }

    // Validate ObjectId format
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return NextResponse.json(
        { success: false, error: 'Invalid listing ID format' },
        { status: 400 }
      );
    }

    // Find the listing
    const listing = await MarketplaceListing.findOne({
      _id: id,
      category,
      ...activeListing()
    }).select('-moderationNote -verificationNote -verifiedBy').lean<IMarketplaceListing>();

    if (!listing) {
      return NextResponse.json(
        { success: false, error: 'Listing not found' },
        { status: 404 }
      );
    }

    // Rating comes from real buyer reviews; null when there are none yet.
    const rating = await getSellerRating(String(listing.sellerId));
    const seller = {
      _id: listing.sellerId,
      name: listing.sellerName || 'Seller',
      phone: listing.sellerPhone || '',
      location: listing.location,
      rating: rating.average,
      ratingCount: rating.count,
      profileImage: undefined
    };

    // Get related listings from same seller
    const relatedListings = await MarketplaceListing.find({
      sellerId: listing.sellerId,
      _id: { $ne: id },
      ...activeListing()
    })
    .limit(4)
    .select('_id name price images category condition location')
    .lean();

    return NextResponse.json({
      success: true,
      data: {
        listing: {
          ...withTrustedBadge(listing as { verificationStatus?: string; specifications?: Record<string, unknown> }),
          sellerId: seller
        },
        relatedListings
      }
    });

  } catch (error) {
    console.error('Get Listing Error:', error);
    return NextResponse.json(
      { success: false, error: 'Failed to fetch listing' },
      { status: 500 }
    );
  }
}

// PUT /api/marketplace/[category]/[id] - Update listing
export async function PUT(
  request: NextRequest,
  { params }: { params: Promise<{ category: string; id: string }> }
) {
  try {
    const auth = await requireUser(request);
    if (!auth.ok) return auth.response;

    await dbConnect();
    
    const { category, id } = await params;
    const body = await request.json();
    
    // Validate category
    if (!['equipment', 'livestock', 'product'].includes(category)) {
      return NextResponse.json(
        { success: false, error: 'Invalid category' },
        { status: 400 }
      );
    }

    // Validate ObjectId format
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return NextResponse.json(
        { success: false, error: 'Invalid listing ID format' },
        { status: 400 }
      );
    }

    // Find the listing
    const listing = await MarketplaceListing.findOne({
      _id: id,
      category
    });

    if (!listing) {
      return NextResponse.json(
        { success: false, error: 'Listing not found' },
        { status: 404 }
      );
    }

    if (!ownsOrAdmin(auth.user, listing.sellerId)) {
      return NextResponse.json({ success: false, error: 'Not allowed to edit this listing' }, { status: 403 });
    }

    const parsed = parseListingInput(body, { partial: true });
    if (!parsed.ok) {
      return NextResponse.json({ success: false, error: parsed.error }, { status: 400 });
    }

    // Update only seller-editable fields. Any edit sends the listing back to
    // review, and an edited listing loses its verified badge until re-checked.
    const update: Record<string, unknown> = { ...parsed.data, status: 'pending', expiresAt: listingExpiry(category) };
    if (listing.verificationStatus === 'verified') update.verificationStatus = 'requested';
    if (!update.specifications) update['specifications.verifiedListing'] = false;
    const updatedListing = await MarketplaceListing.findByIdAndUpdate(
      id,
      {
        $set: update,
      },
      { returnDocument: 'after', runValidators: true }
    );

    return NextResponse.json({
      success: true,
      data: updatedListing,
      message: 'Listing updated successfully. It will be reviewed before going live.'
    });

  } catch (error) {
    console.error('Update Listing Error:', error);
    return NextResponse.json(
      { success: false, error: 'Failed to update listing' },
      { status: 500 }
    );
  }
}

// DELETE /api/marketplace/[category]/[id] - Delete listing
export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ category: string; id: string }> }
) {
  try {
    const auth = await requireUser(request);
    if (!auth.ok) return auth.response;

    await dbConnect();
    
    const { category, id } = await params;
    
    // Validate category
    if (!['equipment', 'livestock', 'product'].includes(category)) {
      return NextResponse.json(
        { success: false, error: 'Invalid category' },
        { status: 400 }
      );
    }

    // Validate ObjectId format
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return NextResponse.json(
        { success: false, error: 'Invalid listing ID format' },
        { status: 400 }
      );
    }

    const existing = await MarketplaceListing.findOne({ _id: id, category }).select('sellerId').lean<{ sellerId?: string }>();
    if (!existing) {
      return NextResponse.json(
        { success: false, error: 'Listing not found' },
        { status: 404 }
      );
    }
    if (!ownsOrAdmin(auth.user, existing.sellerId)) {
      return NextResponse.json({ success: false, error: 'Not allowed to delete this listing' }, { status: 403 });
    }

    await MarketplaceListing.deleteOne({ _id: id, category });

    return NextResponse.json({
      success: true,
      message: 'Listing deleted successfully'
    });

  } catch (error) {
    console.error('Delete Listing Error:', error);
    return NextResponse.json(
      { success: false, error: 'Failed to delete listing' },
      { status: 500 }
    );
  }
}
