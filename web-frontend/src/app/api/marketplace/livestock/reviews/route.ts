import { NextRequest, NextResponse } from 'next/server';
import mongoose from 'mongoose';
import dbConnect from '@/lib/dbConnect';
import LivestockLead from '@/lib/models/LivestockLead';
import SellerReview from '@/lib/models/SellerReview';
import { phoneKey, requireUser } from '@/lib/auth/guard';
import { checkRateLimit } from '@/lib/rateLimit';
import { clampInt } from '@/lib/security/input';
import { getSellerRating } from '@/lib/marketplace/trust';

const REVIEWABLE = ['contacted', 'closed'];

/** GET /api/marketplace/livestock/reviews?sellerId=… — public, visible reviews for a seller. */
export async function GET(request: NextRequest) {
  const sellerId = request.nextUrl.searchParams.get('sellerId')?.trim().slice(0, 64);
  if (!sellerId) return NextResponse.json({ success: false, error: 'sellerId is required' }, { status: 400 });
  const limit = clampInt(request.nextUrl.searchParams.get('limit'), 10, 1, 50);
  try {
    await dbConnect();
    const [summary, reviews] = await Promise.all([
      getSellerRating(sellerId),
      SellerReview.find({ sellerId, hidden: false })
        .sort({ createdAt: -1 })
        .limit(limit)
        .select('rating comment buyerName createdAt')
        .lean<{ rating: number; comment?: string; buyerName: string; createdAt: Date }[]>(),
    ]);
    return NextResponse.json({
      success: true,
      data: {
        ...summary,
        reviews: reviews.map((r) => ({
          rating: r.rating,
          comment: r.comment || '',
          buyerName: String(r.buyerName || 'Buyer').split(/\s+/)[0],
          createdAt: r.createdAt,
        })),
      },
    });
  } catch (error) {
    console.error('Seller reviews error:', error);
    return NextResponse.json({ success: false, error: 'Failed to load reviews' }, { status: 500 });
  }
}

/**
 * POST /api/marketplace/livestock/reviews { leadId, rating, comment }
 * A buyer rates the seller of a listing they enquired about. Allowed only once the
 * seller marked that enquiry contacted or closed. One review per buyer per seller;
 * posting again updates it.
 */
export async function POST(request: NextRequest) {
  const limited = checkRateLimit(request, { limit: 20, windowMs: 60 * 60 * 1000, prefix: 'livestock:review' });
  if (limited) return limited;

  const auth = await requireUser(request);
  if (!auth.ok) return auth.response;

  try {
    const body = (await request.json().catch(() => ({}))) as Record<string, unknown>;
    const leadId = String(body.leadId || '');
    const rating = Number(body.rating);
    const comment = typeof body.comment === 'string' ? body.comment.trim().slice(0, 1000) : '';
    if (!mongoose.Types.ObjectId.isValid(leadId)) {
      return NextResponse.json({ success: false, error: 'Invalid enquiry' }, { status: 400 });
    }
    if (!Number.isInteger(rating) || rating < 1 || rating > 5) {
      return NextResponse.json({ success: false, error: 'Rating must be 1 to 5 stars' }, { status: 400 });
    }

    await dbConnect();
    const lead = await LivestockLead.findById(leadId)
      .select('listingId sellerId buyerId buyerPhone status')
      .lean<{ _id: mongoose.Types.ObjectId; listingId: mongoose.Types.ObjectId; sellerId: string; buyerId?: string; buyerPhone: string; status: string }>();
    if (!lead) return NextResponse.json({ success: false, error: 'Enquiry not found' }, { status: 404 });

    // The enquiry must be this user's: made while signed in, or made with their verified mobile.
    const mine =
      (lead.buyerId && lead.buyerId === auth.user.id) ||
      (!lead.buyerId && phoneKey(auth.user.mobile).length === 10 && phoneKey(lead.buyerPhone) === phoneKey(auth.user.mobile));
    if (!mine) {
      return NextResponse.json({ success: false, error: 'You can only rate sellers you enquired with' }, { status: 403 });
    }
    if (String(lead.sellerId) === auth.user.id) {
      return NextResponse.json({ success: false, error: 'You cannot rate yourself' }, { status: 400 });
    }
    if (!REVIEWABLE.includes(lead.status)) {
      return NextResponse.json(
        { success: false, error: 'You can rate the seller after they respond to your enquiry' },
        { status: 409 }
      );
    }

    const sellerId = String(lead.sellerId);
    const review = await SellerReview.findOneAndUpdate(
      { sellerId, buyerId: auth.user.id },
      {
        $set: {
          rating,
          comment: comment || undefined,
          leadId: lead._id,
          listingId: lead.listingId,
          buyerName: String(auth.user.name || 'Buyer').slice(0, 120),
        },
        $setOnInsert: { hidden: false },
      },
      { upsert: true, returnDocument: 'after', runValidators: true }
    );

    return NextResponse.json({
      success: true,
      data: { id: review._id, rating: review.rating },
      message: 'Thanks for rating this seller.',
    });
  } catch (error) {
    console.error('Seller review error:', error);
    return NextResponse.json({ success: false, error: 'Failed to save review' }, { status: 500 });
  }
}
