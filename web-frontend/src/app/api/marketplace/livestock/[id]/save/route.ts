import { NextRequest, NextResponse } from 'next/server';
import dbConnect from '@/lib/dbConnect';
import User from '../../../../../../../models/User';
import MarketplaceListing from '@/lib/models/MarketplaceListing';
import mongoose from 'mongoose';
import { requireUser } from '@/lib/auth/guard';

type Params = { params: Promise<{ id: string }> };

/**
 * POST /api/marketplace/livestock/:id/save
 * Toggle save/unsave. Returns { saved: boolean, savedCount: number }.
 */
export async function POST(request: NextRequest, { params }: Params) {
  const { id } = await params;

  if (!mongoose.Types.ObjectId.isValid(id)) {
    return NextResponse.json({ success: false, error: 'Invalid listing id' }, { status: 400 });
  }

  const auth = await requireUser(request);
  if (!auth.ok) return auth.response;

  await dbConnect();

  const listing = await MarketplaceListing.findOne({ _id: id, status: 'approved' }).select('_id').lean();
  if (!listing) {
    return NextResponse.json({ success: false, error: 'Listing not found' }, { status: 404 });
  }

  const oid = new mongoose.Types.ObjectId(id);
  const user = await User.findById(auth.user.id).select('savedListings').lean<{ savedListings: mongoose.Types.ObjectId[] }>();
  if (!user) return NextResponse.json({ success: false, error: 'User not found' }, { status: 404 });

  const alreadySaved = (user.savedListings ?? []).some((s: mongoose.Types.ObjectId) => s.equals(oid));

  if (alreadySaved) {
    await User.findByIdAndUpdate(auth.user.id, { $pull: { savedListings: oid } });
  } else {
    await User.findByIdAndUpdate(auth.user.id, { $addToSet: { savedListings: oid } });
  }

  const updated = await User.findById(auth.user.id).select('savedListings').lean<{ savedListings: mongoose.Types.ObjectId[] }>();
  return NextResponse.json({
    success: true,
    saved: !alreadySaved,
    savedCount: (updated?.savedListings ?? []).length,
  });
}

/**
 * GET /api/marketplace/livestock/:id/save
 * Returns whether the signed-in user has saved this listing.
 */
export async function GET(request: NextRequest, { params }: Params) {
  const { id } = await params;

  if (!mongoose.Types.ObjectId.isValid(id)) {
    return NextResponse.json({ success: false, error: 'Invalid id' }, { status: 400 });
  }

  const auth = await requireUser(request);
  if (!auth.ok) return auth.response;

  await dbConnect();
  const oid = new mongoose.Types.ObjectId(id);
  const user = await User.findById(auth.user.id).select('savedListings').lean<{ savedListings: mongoose.Types.ObjectId[] }>();
  const saved = (user?.savedListings ?? []).some((s: mongoose.Types.ObjectId) => s.equals(oid));
  return NextResponse.json({ success: true, saved });
}

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';
