import { NextRequest, NextResponse } from 'next/server';
import mongoose from 'mongoose';
import dbConnect from '@/lib/dbConnect';
import MarketplaceListing from '@/lib/models/MarketplaceListing';
import ListingReport, { REPORT_REASONS, type ReportReason } from '@/lib/models/ListingReport';
import { requireUser } from '@/lib/auth/guard';
import { checkRateLimit } from '@/lib/rateLimit';

/** POST /api/marketplace/[category]/[id]/report — signed-in users flag a listing for admin review. */
export async function POST(request: NextRequest, { params }: { params: Promise<{ id: string; category: string }> }) {
  const limited = checkRateLimit(request, { limit: 10, windowMs: 60 * 60 * 1000, prefix: 'listing:report' });
  if (limited) return limited;

  const auth = await requireUser(request);
  if (!auth.ok) return auth.response;

  const { id, category } = await params;
  if (!['product', 'equipment', 'livestock'].includes(category)) {
    return NextResponse.json({ error: 'Invalid category' }, { status: 400 });
  }
  if (!mongoose.Types.ObjectId.isValid(id)) {
    return NextResponse.json({ success: false, error: 'Invalid listing ID' }, { status: 400 });
  }

  try {
    const body = (await request.json().catch(() => ({}))) as Record<string, unknown>;
    const reason = String(body.reason || '') as ReportReason;
    if (!REPORT_REASONS.includes(reason)) {
      return NextResponse.json({ success: false, error: 'Choose a reason for the report' }, { status: 400 });
    }
    const details = typeof body.details === 'string' ? body.details.trim().slice(0, 1000) : '';
    if (reason === 'other' && details.length < 5) {
      return NextResponse.json({ success: false, error: 'Please describe the problem' }, { status: 400 });
    }

    await dbConnect();
    const listing = await MarketplaceListing.findOne({ _id: id, category })
      .select('sellerId')
      .lean<{ sellerId: string }>();
    if (!listing) return NextResponse.json({ success: false, error: 'Listing not found' }, { status: 404 });
    if (String(listing.sellerId) === auth.user.id) {
      return NextResponse.json({ success: false, error: 'You cannot report your own listing' }, { status: 400 });
    }

    // One report per user per listing; re-reporting updates the reason while it is still open.
    const existing = await ListingReport.findOne({ listingId: id, reporterId: auth.user.id })
      .select('status')
      .lean<{ status: string }>();
    if (existing && existing.status !== 'open') {
      return NextResponse.json({ success: true, message: 'You already reported this listing. Our team reviewed it.' });
    }
    await ListingReport.updateOne(
      { listingId: id, reporterId: auth.user.id },
      {
        $set: { reason, details: details || undefined, sellerId: String(listing.sellerId) },
        $setOnInsert: { status: 'open' },
      },
      { upsert: true }
    );

    return NextResponse.json(
      { success: true, message: 'Thanks — our team will review this listing.' },
      { status: existing ? 200 : 201 }
    );
  } catch (error) {
    console.error('Listing report error:', error);
    return NextResponse.json({ success: false, error: 'Failed to submit report' }, { status: 500 });
  }
}
