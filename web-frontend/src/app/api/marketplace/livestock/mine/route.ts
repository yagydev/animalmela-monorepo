import { NextRequest, NextResponse } from 'next/server';
import dbConnect from '@/lib/dbConnect';
import MarketplaceListing from '@/lib/models/MarketplaceListing';
import { requireUser } from '@/lib/auth/guard';

/** GET /api/marketplace/livestock/mine — seller's own listings (all statuses) */
export async function GET(request: NextRequest) {
  try {
    const auth = await requireUser(request);
    if (!auth.ok) return auth.response;

    await dbConnect();

    const listings = await MarketplaceListing.find({
      sellerId: auth.user.id,
      category: 'livestock',
    })
      .sort({ createdAt: -1 })
      .select('_id name price images location status category specifications createdAt updatedAt sellerName sellerPhone condition')
      .lean();

    return NextResponse.json({ success: true, data: listings });
  } catch (error) {
    console.error('Livestock mine error:', error);
    return NextResponse.json({ success: false, error: 'Failed to fetch listings' }, { status: 500 });
  }
}
