import { NextRequest, NextResponse } from 'next/server';
import dbConnect from '@/lib/dbConnect';
import { requireUser } from '@/lib/auth/guard';
import SellerReview from '@/lib/models/SellerReview';
import LivestockLead from '@/lib/models/LivestockLead';

type Ctx = { params: Promise<{ sellerId: string }> };

export async function POST(request: NextRequest, ctx: Ctx) {
  const auth = await requireUser(request);
  if (!auth.ok) return auth.response;

  const { sellerId } = await ctx.params;
  const body = await request.json();
  const { listingId, rating, comment } = body ?? {};

  if (!listingId || typeof rating !== 'number' || rating < 1 || rating > 5) {
    return NextResponse.json({ success: false, error: 'listingId and rating (1–5) are required' }, { status: 400 });
  }

  await dbConnect();

  // Buyer must have an existing lead for this listing from this seller
  const lead = await LivestockLead.findOne({
    listingId,
    sellerId,
    buyerId: auth.user.id,
  }).lean() as { _id: unknown } | null;

  if (!lead) {
    return NextResponse.json(
      { success: false, error: 'You can only review sellers you have contacted about one of their listings.' },
      { status: 403 },
    );
  }

  const trimmedComment = typeof comment === 'string' ? comment.trim().slice(0, 1000) : undefined;

  const review = await SellerReview.findOneAndUpdate(
    { sellerId, buyerId: auth.user.id },
    {
      $set: {
        buyerName: (auth.user.name || 'Buyer').trim().split(' ')[0],
        leadId: lead._id,
        listingId,
        rating,
        ...(trimmedComment !== undefined ? { comment: trimmedComment } : {}),
        hidden: false,
      },
    },
    { upsert: true, returnDocument: 'after' },
  );

  return NextResponse.json({ success: true, review: { rating: review.rating, comment: review.comment } });
}
