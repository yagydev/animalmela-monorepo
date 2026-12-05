import { NextRequest, NextResponse } from 'next/server';
import dbConnect from '@/lib/dbConnect';
import MarketplaceListing from '@/lib/models/MarketplaceListing';
import mongoose from 'mongoose';
import { ownsOrAdmin, phoneKey, requireUser } from '@/lib/auth/guard';
import { checkRateLimit } from '@/lib/rateLimit';

const BOOST_PRICES: Record<number, number> = { 3: 49, 5: 99, 10: 199 };

/**
 * POST /api/marketplace/livestock/boost
 * Body: { listingId, days: 3|5|10 }
 * Signed-in owner of the listing (or an admin) marks it featured + sets boostedUntil.
 * Previously "proof" of ownership was the seller phone, which is shown publicly on every listing.
 * Payment via Razorpay is planned — for now boost is applied immediately (demo mode).
 */
export async function POST(request: NextRequest) {
  const limited = checkRateLimit(request, { limit: 20, windowMs: 60 * 60 * 1000, prefix: 'livestock:boost' });
  if (limited) return limited;

  try {
    const auth = await requireUser(request);
    if (!auth.ok) return auth.response;

    await dbConnect();
    const { listingId, days } = (await request.json().catch(() => ({}))) as { listingId?: string; days?: number };

    if (!listingId || !days) {
      return NextResponse.json({ success: false, error: 'listingId and days are required' }, { status: 400 });
    }
    if (!mongoose.Types.ObjectId.isValid(listingId)) {
      return NextResponse.json({ success: false, error: 'Invalid listingId' }, { status: 400 });
    }
    const daysNum = Number(days);
    if (![3, 5, 10].includes(daysNum)) {
      return NextResponse.json({ success: false, error: 'days must be 3, 5, or 10' }, { status: 400 });
    }

    const listing = (await MarketplaceListing.findOne({ _id: listingId, category: 'livestock' })
      .select('sellerId sellerPhone')
      .lean()) as { sellerId?: string; sellerPhone?: string } | null;

    if (!listing) {
      return NextResponse.json({ success: false, error: 'Listing not found' }, { status: 404 });
    }

    // Owner = sellerId matches, or (older listings) the seller phone equals the user's verified mobile.
    const phoneMatch =
      auth.user.mobile && phoneKey(listing.sellerPhone).length === 10 && phoneKey(listing.sellerPhone) === phoneKey(auth.user.mobile);
    if (!ownsOrAdmin(auth.user, listing.sellerId) && !phoneMatch) {
      return NextResponse.json({ success: false, error: 'Not allowed to boost this listing' }, { status: 403 });
    }

    const boostedUntil = new Date(Date.now() + daysNum * 24 * 60 * 60 * 1000);
    const price = BOOST_PRICES[daysNum];

    await MarketplaceListing.updateOne({ _id: listingId }, { $set: { featured: true, boostedUntil } });

    return NextResponse.json({
      success: true,
      data: { boostedUntil, price, days: daysNum },
      message: `Listing boosted for ${daysNum} days! ₹${price} — payment integration coming soon.`,
    });
  } catch (error) {
    console.error('Boost error:', error);
    return NextResponse.json({ success: false, error: 'Failed to boost listing' }, { status: 500 });
  }
}
