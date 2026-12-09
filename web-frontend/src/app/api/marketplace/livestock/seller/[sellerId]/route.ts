import { NextRequest, NextResponse } from 'next/server';
import dbConnect from '@/lib/dbConnect';
import MarketplaceListing from '@/lib/models/MarketplaceListing';
import SellerReview from '@/lib/models/SellerReview';
import { withTrustedBadge } from '@/lib/marketplace/trust';

type LeanListing = {
  _id: unknown;
  name: string;
  price: number;
  images: string[];
  location: string;
  verificationStatus?: string;
  specifications?: Record<string, unknown>;
  createdAt?: Date;
} & Record<string, unknown>;

/** GET /api/marketplace/livestock/seller/[sellerId]
 *  Public seller profile: all approved livestock listings + aggregated rating.
 */
export async function GET(
  _request: NextRequest,
  { params }: { params: Promise<{ sellerId: string }> }
) {
  try {
    await dbConnect();
    const { sellerId } = await params;

    if (!sellerId || sellerId.length > 64) {
      return NextResponse.json({ success: false, error: 'Invalid seller ID' }, { status: 400 });
    }

    const [listings, reviews] = await Promise.all([
      MarketplaceListing.find({ sellerId, category: 'livestock', status: 'approved' })
        .sort({ createdAt: -1 })
        .select('_id name price images location specifications verificationStatus createdAt sellerName')
        .lean<LeanListing[]>(),
      SellerReview.find({ sellerId, hidden: false })
        .sort({ createdAt: -1 })
        .select('rating comment buyerName createdAt')
        .lean<{ rating: number; comment?: string; buyerName: string; createdAt: Date }[]>(),
    ]);

    const totalRating = reviews.reduce((sum, r) => sum + r.rating, 0);
    const ratingAvg = reviews.length > 0 ? totalRating / reviews.length : null;

    // Pull seller name from the most recent listing
    const sellerName = listings[0]?.sellerName as string | undefined;
    const memberSince = listings.length > 0
      ? listings.reduce<Date | null>((earliest, l) => {
          const d = l.createdAt ? new Date(l.createdAt) : null;
          if (!d) return earliest;
          return !earliest || d < earliest ? d : earliest;
        }, null)
      : null;

    return NextResponse.json({
      success: true,
      data: {
        seller: {
          id: sellerId,
          name: sellerName || 'Seller',
          rating: ratingAvg,
          ratingCount: reviews.length,
          memberSince,
          totalListings: listings.length,
        },
        listings: listings.map((l) =>
          withTrustedBadge(l as { verificationStatus?: string; specifications?: Record<string, unknown> })
        ),
        reviews: reviews.slice(0, 5).map((r) => ({
          rating: r.rating,
          comment: r.comment || '',
          buyerName: String(r.buyerName || 'Buyer').split(/\s+/)[0],
          createdAt: r.createdAt,
        })),
      },
    });
  } catch (error) {
    console.error('Seller profile error:', error);
    return NextResponse.json({ success: false, error: 'Failed to load seller profile' }, { status: 500 });
  }
}
