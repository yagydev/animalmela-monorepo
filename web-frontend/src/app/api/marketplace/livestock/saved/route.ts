import { NextRequest, NextResponse } from 'next/server';
import dbConnect from '@/lib/dbConnect';
import User from '../../../../../../models/User';
import MarketplaceListing from '@/lib/models/MarketplaceListing';
import mongoose from 'mongoose';
import { requireUser } from '@/lib/auth/guard';

/** GET /api/marketplace/livestock/saved — returns the signed-in user's saved listings. */
export async function GET(request: NextRequest) {
  const auth = await requireUser(request);
  if (!auth.ok) return auth.response;

  await dbConnect();

  const user = await User.findById(auth.user.id).select('savedListings').lean<{ savedListings: mongoose.Types.ObjectId[] }>();
  const ids = user?.savedListings ?? [];

  if (ids.length === 0) {
    return NextResponse.json({ success: true, data: [] });
  }

  const listings = await MarketplaceListing.find({
    _id: { $in: ids },
    status: 'approved',
  })
    .select('name price images location category specifications sellerId createdAt')
    .populate('sellerId', 'name location rating ratingCount')
    .lean();

  return NextResponse.json({ success: true, data: listings });
}

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';
