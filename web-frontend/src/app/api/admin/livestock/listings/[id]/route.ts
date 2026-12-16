import { NextRequest, NextResponse } from 'next/server';
import mongoose from 'mongoose';
import dbConnect from '@/lib/dbConnect';
import MarketplaceListing from '@/lib/models/MarketplaceListing';
import ListingReport from '@/lib/models/ListingReport';
import { requireAdmin } from '@/lib/auth/guard';
import { sendNotificationSms } from '@/lib/auth/sms';

const ACTIONS = ['approve', 'reject', 'verify', 'reject_verification', 'unverify'] as const;
type Action = (typeof ACTIONS)[number];

/**
 * PATCH /api/admin/livestock/listings/[id] { action, note? }
 *  approve / reject             — listing moderation (reject also resolves its open reports)
 *  verify / reject_verification — answer a seller's verification request
 *  unverify                     — remove a badge granted earlier
 */
export async function PATCH(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const auth = await requireAdmin(request);
  if (!auth.ok) return auth.response;

  const { id } = await params;
  if (!mongoose.Types.ObjectId.isValid(id)) {
    return NextResponse.json({ success: false, error: 'Invalid listing ID' }, { status: 400 });
  }
  const body = (await request.json().catch(() => ({}))) as Record<string, unknown>;
  const action = String(body.action || '') as Action;
  if (!ACTIONS.includes(action)) {
    return NextResponse.json({ success: false, error: 'Unknown action' }, { status: 400 });
  }
  const note = typeof body.note === 'string' ? body.note.trim().slice(0, 500) : '';

  try {
    await dbConnect();
    const now = new Date();
    let update: Record<string, unknown>;
    switch (action) {
      case 'approve':
        update = { $set: { status: 'approved' }, $unset: { moderationNote: '' } };
        break;
      case 'reject':
        update = { $set: { status: 'rejected', moderationNote: note || 'Rejected by moderator' } };
        break;
      case 'verify':
        update = {
          $set: {
            verificationStatus: 'verified',
            'specifications.verifiedListing': true,
            verifiedBy: auth.user.id,
            verifiedAt: now,
          },
          $unset: { verificationNote: '' },
        };
        break;
      case 'reject_verification':
        update = {
          $set: {
            verificationStatus: 'rejected',
            'specifications.verifiedListing': false,
            verificationNote: note || 'Verification declined',
          },
          $unset: { verifiedBy: '', verifiedAt: '' },
        };
        break;
      case 'unverify':
        update = {
          $set: { verificationStatus: 'none', 'specifications.verifiedListing': false, verificationNote: note || undefined },
          $unset: { verifiedBy: '', verifiedAt: '' },
        };
        break;
    }

    const listing = await MarketplaceListing.findOneAndUpdate({ _id: id, category: 'livestock' }, update, { returnDocument: 'after' })
      .select('_id status verificationStatus name sellerPhone moderationNote')
      .lean<{ _id: unknown; status: string; verificationStatus?: string; name?: string; sellerPhone?: string; moderationNote?: string }>();
    if (!listing) return NextResponse.json({ success: false, error: 'Listing not found' }, { status: 404 });

    if (action === 'reject') {
      await ListingReport.updateMany(
        { listingId: id, status: 'open' },
        { $set: { status: 'actioned', resolvedBy: auth.user.id, resolvedAt: now, adminNote: note || undefined } }
      );
    }

    // Notify the seller via SMS — fire-and-forget, never blocks the response
    const phone = listing.sellerPhone?.replace(/\D/g, '').slice(-10);
    const listingName = listing.name || 'your listing';
    if (phone && phone.length === 10) {
      if (action === 'approve') {
        void sendNotificationSms(
          phone,
          `KisaanMela: Your listing "${listingName}" is now LIVE and visible to buyers. Open the app to manage it.`
        );
      } else if (action === 'reject') {
        const reason = note || listing.moderationNote || 'Does not meet listing guidelines';
        void sendNotificationSms(
          phone,
          `KisaanMela: Your listing "${listingName}" was not approved. Reason: ${reason}. Please edit and resubmit.`
        );
      } else if (action === 'verify') {
        void sendNotificationSms(
          phone,
          `KisaanMela: Your listing "${listingName}" has been verified! It now shows the ✓ Verified badge.`
        );
      }
    }

    return NextResponse.json({ success: true, data: listing });
  } catch (error) {
    console.error('Admin listing action error:', error);
    return NextResponse.json({ success: false, error: 'Failed to update listing' }, { status: 500 });
  }
}
