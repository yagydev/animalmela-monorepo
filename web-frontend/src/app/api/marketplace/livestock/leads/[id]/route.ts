import { NextRequest, NextResponse } from 'next/server';
import dbConnect from '@/lib/dbConnect';
import LivestockLead from '@/lib/models/LivestockLead';
import mongoose from 'mongoose';
import { ownsOrAdmin, phoneKey, requireUser } from '@/lib/auth/guard';

const VALID_STATUSES = ['new', 'contacted', 'closed', 'spam'] as const;
type LeadStatus = (typeof VALID_STATUSES)[number];

/**
 * PATCH /api/marketplace/livestock/leads/[id]
 * Body: { status: LeadStatus }
 * Only the seller who received the lead (or an admin) may change its status.
 * (Previously the phone check was optional: omitting sellerPhone skipped authorization entirely.)
 */
export async function PATCH(request: NextRequest, { params }: { params: { id: string } }) {
  try {
    const auth = await requireUser(request);
    if (!auth.ok) return auth.response;

    await dbConnect();
    const { id } = params;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return NextResponse.json({ success: false, error: 'Invalid lead ID' }, { status: 400 });
    }

    const body = (await request.json().catch(() => ({}))) as { status?: string };
    const status = body.status;
    if (!status || !VALID_STATUSES.includes(status as LeadStatus)) {
      return NextResponse.json(
        { success: false, error: `status must be one of: ${VALID_STATUSES.join(', ')}` },
        { status: 400 }
      );
    }

    const lead = (await LivestockLead.findById(id).select('sellerId sellerPhone').lean()) as {
      sellerId?: unknown;
      sellerPhone?: string;
    } | null;
    if (!lead) {
      return NextResponse.json({ success: false, error: 'Lead not found' }, { status: 404 });
    }

    const phoneMatch =
      auth.user.mobile && phoneKey(lead.sellerPhone).length === 10 && phoneKey(lead.sellerPhone) === phoneKey(auth.user.mobile);
    if (!ownsOrAdmin(auth.user, lead.sellerId) && !phoneMatch) {
      return NextResponse.json({ success: false, error: 'Not authorized' }, { status: 403 });
    }

    await LivestockLead.updateOne({ _id: id }, { $set: { status: status as LeadStatus } });

    return NextResponse.json({ success: true, data: { id, status } });
  } catch (error) {
    console.error('Lead PATCH error:', error);
    return NextResponse.json({ success: false, error: 'Failed to update lead' }, { status: 500 });
  }
}
