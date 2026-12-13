import { NextRequest, NextResponse } from 'next/server';
import dbConnect from '@/lib/dbConnect';
import MarketplaceListing from '@/lib/models/MarketplaceListing';
import { requireUser } from '@/lib/auth/guard';
import mongoose from 'mongoose';

type Ctx = { params: Promise<{ id: string }> };

/** POST /api/marketplace/livestock/[id]/sold — seller marks their own listing as sold */
export async function POST(request: NextRequest, ctx: Ctx) {
  const auth = await requireUser(request);
  if (!auth.ok) return auth.response;

  const { id } = await ctx.params;
  if (!mongoose.Types.ObjectId.isValid(id)) {
    return NextResponse.json({ success: false, error: 'Invalid listing ID' }, { status: 400 });
  }

  await dbConnect();

  const listing = await MarketplaceListing.findById(id);
  if (!listing) {
    return NextResponse.json({ success: false, error: 'Listing not found' }, { status: 404 });
  }

  if (listing.sellerId !== auth.user.id) {
    return NextResponse.json({ success: false, error: 'Forbidden' }, { status: 403 });
  }

  if (listing.status === 'sold') {
    return NextResponse.json({ success: true, message: 'Already marked as sold' });
  }

  listing.status = 'sold';
  await listing.save();

  return NextResponse.json({ success: true, message: 'Listing marked as sold' });
}
