import { NextRequest, NextResponse } from 'next/server';
import mongoose from 'mongoose';
import dbConnect from '@/lib/dbConnect';
import MarketplaceListing from '@/lib/models/MarketplaceListing';
import { requireUser } from '@/lib/auth/guard';
import { checkRateLimit } from '@/lib/rateLimit';

/**
 * POST /api/marketplace/livestock/[id]/verification — the listing's owner asks
 * an admin to verify it. Only an admin can grant the badge
 * (PATCH /api/admin/livestock/listings/[id]).
 */
export async function POST(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const limited = checkRateLimit(request, { limit: 10, windowMs: 60 * 60 * 1000, prefix: 'livestock:verify-req' });
  if (limited) return limited;

  const auth = await requireUser(request);
  if (!auth.ok) return auth.response;

  const { id } = await params;
  if (!mongoose.Types.ObjectId.isValid(id)) {
    return NextResponse.json({ success: false, error: 'Invalid listing ID' }, { status: 400 });
  }

  try {
    await dbConnect();
    const listing = await MarketplaceListing.findOne({ _id: id, category: 'livestock' })
      .select('sellerId verificationStatus')
      .lean<{ sellerId: string; verificationStatus?: string }>();
    if (!listing) return NextResponse.json({ success: false, error: 'Listing not found' }, { status: 404 });
    if (String(listing.sellerId) !== auth.user.id) {
      return NextResponse.json({ success: false, error: 'Only the seller can request verification' }, { status: 403 });
    }

    const current = listing.verificationStatus || 'none';
    if (current === 'verified' || current === 'requested') {
      return NextResponse.json({ success: true, data: { verificationStatus: current } });
    }

    await MarketplaceListing.updateOne(
      { _id: id, verificationStatus: { $in: ['none', 'rejected', null] } },
      { $set: { verificationStatus: 'requested' }, $unset: { verificationNote: '' } }
    );
    return NextResponse.json({
      success: true,
      data: { verificationStatus: 'requested' },
      message: 'Verification requested. Our team will check the listing details and photos.',
    });
  } catch (error) {
    console.error('Verification request error:', error);
    return NextResponse.json({ success: false, error: 'Failed to request verification' }, { status: 500 });
  }
}
