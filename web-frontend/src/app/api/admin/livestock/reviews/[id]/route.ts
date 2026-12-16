import { NextRequest, NextResponse } from 'next/server';
import mongoose from 'mongoose';
import dbConnect from '@/lib/dbConnect';
import SellerReview from '@/lib/models/SellerReview';
import { requireAdmin } from '@/lib/auth/guard';

/** PATCH /api/admin/livestock/reviews/[id] { hidden: boolean } — hide abusive or fake reviews. */
export async function PATCH(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const auth = await requireAdmin(request);
  if (!auth.ok) return auth.response;

  const { id } = await params;
  if (!mongoose.Types.ObjectId.isValid(id)) {
    return NextResponse.json({ success: false, error: 'Invalid review ID' }, { status: 400 });
  }
  const body = (await request.json().catch(() => ({}))) as Record<string, unknown>;
  if (typeof body.hidden !== 'boolean') {
    return NextResponse.json({ success: false, error: 'hidden must be true or false' }, { status: 400 });
  }

  try {
    await dbConnect();
    const review = await SellerReview.findByIdAndUpdate(id, { $set: { hidden: body.hidden } }, { returnDocument: 'after' }).lean();
    if (!review) return NextResponse.json({ success: false, error: 'Review not found' }, { status: 404 });
    return NextResponse.json({ success: true, data: review });
  } catch (error) {
    console.error('Admin review action error:', error);
    return NextResponse.json({ success: false, error: 'Failed to update review' }, { status: 500 });
  }
}
