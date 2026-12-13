import { NextRequest, NextResponse } from 'next/server';
import mongoose from 'mongoose';
import dbConnect from '@/lib/dbConnect';
import ListingReport from '@/lib/models/ListingReport';
import { requireAdmin } from '@/lib/auth/guard';

/**
 * PATCH /api/admin/livestock/reports/[id] { action: 'dismiss' | 'actioned', note? }
 * To take a listing down, use PATCH /api/admin/livestock/listings/[id] { action: 'reject' },
 * which also resolves its open reports.
 */
export async function PATCH(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const auth = await requireAdmin(request);
  if (!auth.ok) return auth.response;

  const { id } = await params;
  if (!mongoose.Types.ObjectId.isValid(id)) {
    return NextResponse.json({ success: false, error: 'Invalid report ID' }, { status: 400 });
  }
  const body = (await request.json().catch(() => ({}))) as Record<string, unknown>;
  const action = String(body.action || '');
  if (action !== 'dismiss' && action !== 'actioned') {
    return NextResponse.json({ success: false, error: 'Unknown action' }, { status: 400 });
  }
  const note = typeof body.note === 'string' ? body.note.trim().slice(0, 500) : '';

  try {
    await dbConnect();
    const report = await ListingReport.findByIdAndUpdate(
      id,
      {
        $set: {
          status: action === 'dismiss' ? 'dismissed' : 'actioned',
          resolvedBy: auth.user.id,
          resolvedAt: new Date(),
          adminNote: note || undefined,
        },
      },
      { returnDocument: 'after' }
    ).lean();
    if (!report) return NextResponse.json({ success: false, error: 'Report not found' }, { status: 404 });
    return NextResponse.json({ success: true, data: report });
  } catch (error) {
    console.error('Admin report action error:', error);
    return NextResponse.json({ success: false, error: 'Failed to update report' }, { status: 500 });
  }
}
