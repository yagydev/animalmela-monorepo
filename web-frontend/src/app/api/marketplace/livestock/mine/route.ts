import { NextRequest, NextResponse } from 'next/server';
import dbConnect from '@/lib/dbConnect';
import MarketplaceListing from '@/lib/models/MarketplaceListing';
import LivestockLead from '@/lib/models/LivestockLead';
import { requireUser } from '@/lib/auth/guard';

/** GET /api/marketplace/livestock/mine — seller's own listings with views + enquiry counts */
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
      .select('_id name price images location status category specifications createdAt updatedAt sellerName sellerPhone condition viewsCount')
      .lean<Array<Record<string, unknown>>>();

    if (listings.length === 0) {
      return NextResponse.json({ success: true, data: [] });
    }

    const listingIds = listings.map((l) => l._id);
    const leadCounts = await LivestockLead.aggregate<{ _id: unknown; count: number }>([
      { $match: { listingId: { $in: listingIds } } },
      { $group: { _id: '$listingId', count: { $sum: 1 } } },
    ]);
    const countMap = new Map(leadCounts.map((r) => [String(r._id), r.count]));

    const data = listings.map((l) => ({
      ...l,
      viewsCount: (l.viewsCount as number) ?? 0,
      leadsCount: countMap.get(String(l._id)) ?? 0,
    }));

    return NextResponse.json({ success: true, data });
  } catch (error) {
    console.error('Livestock mine error:', error);
    return NextResponse.json({ success: false, error: 'Failed to fetch listings' }, { status: 500 });
  }
}
