import { NextRequest, NextResponse } from 'next/server';
import dbConnect from '@/lib/dbConnect';
import MarketplaceListing from '@/lib/models/MarketplaceListing';
import SellerReview from '@/lib/models/SellerReview';
import mongoose from 'mongoose';
import { parseLivestockSpec } from '@/lib/livestock/livestockSpecifications';
import { getSellerRating, isAdminVerified, withTrustedBadge } from '@/lib/marketplace/trust';
import { requireUser, ownsOrAdmin } from '@/lib/auth/guard';

type LeanListing = {
  _id: unknown;
  sellerId: string;
  sellerName?: string;
  sellerPhone?: string;
  location: string;
  verificationStatus?: string;
  verifiedAt?: Date;
  viewsCount?: number;
  specifications?: Record<string, unknown>;
} & Record<string, unknown>;

/** GET /api/marketplace/livestock/[id] — detail + related + view increment */
export async function GET(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    await dbConnect();
    const { id } = await params;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return NextResponse.json({ success: false, error: 'Invalid listing ID' }, { status: 400 });
    }

    const raw = await MarketplaceListing.findOne({
      _id: id,
      category: 'livestock',
      status: 'approved'
    }).lean<LeanListing>();

    if (!raw) {
      return NextResponse.json({ success: false, error: 'Listing not found' }, { status: 404 });
    }

    MarketplaceListing.updateOne({ _id: id }, { $inc: { viewsCount: 1 } }).catch(() => {});

    const listing = withTrustedBadge(raw);
    const spec = parseLivestockSpec(listing.specifications);
    const sellerId = String(listing.sellerId);

    const [rating, recentReviews] = await Promise.all([
      getSellerRating(sellerId),
      SellerReview.find({ sellerId, hidden: false })
        .sort({ createdAt: -1 })
        .limit(5)
        .select('rating comment buyerName createdAt')
        .lean<{ rating: number; comment?: string; buyerName: string; createdAt: Date }[]>(),
    ]);

    const seller = {
      _id: listing.sellerId,
      name: listing.sellerName || 'Seller',
      phone: listing.sellerPhone || '',
      location: listing.location,
      // Real ratings only: null + count 0 means "no ratings yet".
      rating: rating.average,
      ratingCount: rating.count,
      verifiedSeller: isAdminVerified(listing),
      verifiedAt: isAdminVerified(listing) ? listing.verifiedAt : undefined,
    };

    const relatedFilter: Record<string, unknown> = {
      category: 'livestock',
      status: 'approved',
      _id: { $ne: listing._id }
    };
    if (spec.animalType) relatedFilter['specifications.animalType'] = spec.animalType;

    const relatedListings = await MarketplaceListing.find(relatedFilter)
      .limit(6)
      .select('_id name price images location specifications verificationStatus')
      .lean<LeanListing[]>();

    return NextResponse.json({
      success: true,
      data: {
        listing: { ...listing, sellerId: seller },
        relatedListings: relatedListings.map(withTrustedBadge),
        reviews: recentReviews.map((r) => ({
          rating: r.rating,
          comment: r.comment || '',
          // First name only — reviewers' full names and phones stay private.
          buyerName: String(r.buyerName || 'Buyer').split(/\s+/)[0],
          createdAt: r.createdAt,
        })),
      }
    });
  } catch (error) {
    console.error('Livestock detail error:', error);
    return NextResponse.json({ success: false, error: 'Failed to fetch listing' }, { status: 500 });
  }
}

const EDITABLE_FIELDS = ['name', 'description', 'price', 'location', 'images', 'specifications', 'tags'] as const;

/** PATCH /api/marketplace/livestock/[id] — seller edits their own listing */
export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const auth = await requireUser(request);
    if (!auth.ok) return auth.response;

    await dbConnect();
    const { id } = await params;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return NextResponse.json({ success: false, error: 'Invalid listing ID' }, { status: 400 });
    }

    const listing = await MarketplaceListing.findOne({ _id: id, category: 'livestock' });
    if (!listing) return NextResponse.json({ success: false, error: 'Listing not found' }, { status: 404 });

    if (!ownsOrAdmin(auth.user, listing.sellerId)) {
      return NextResponse.json({ success: false, error: 'Forbidden' }, { status: 403 });
    }

    const body = await request.json();
    for (const field of EDITABLE_FIELDS) {
      if (field in body) (listing as Record<string, unknown>)[field] = body[field];
    }

    // Any edit drops a live listing back to pending for re-review
    if (listing.status === 'approved') listing.status = 'pending';

    await listing.save();
    return NextResponse.json({
      success: true,
      data: listing,
      message: 'Listing updated. It will go live again after review.',
    });
  } catch (error) {
    console.error('Livestock PATCH error:', error);
    return NextResponse.json({ success: false, error: 'Failed to update listing' }, { status: 500 });
  }
}

/** DELETE /api/marketplace/livestock/[id] — seller removes their own listing */
export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const auth = await requireUser(request);
    if (!auth.ok) return auth.response;

    await dbConnect();
    const { id } = await params;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return NextResponse.json({ success: false, error: 'Invalid listing ID' }, { status: 400 });
    }

    const listing = await MarketplaceListing.findOne({ _id: id, category: 'livestock' }).select('sellerId');
    if (!listing) return NextResponse.json({ success: false, error: 'Listing not found' }, { status: 404 });

    if (!ownsOrAdmin(auth.user, listing.sellerId)) {
      return NextResponse.json({ success: false, error: 'Forbidden' }, { status: 403 });
    }

    await listing.deleteOne();
    return NextResponse.json({ success: true, message: 'Listing deleted' });
  } catch (error) {
    console.error('Livestock DELETE error:', error);
    return NextResponse.json({ success: false, error: 'Failed to delete listing' }, { status: 500 });
  }
}
