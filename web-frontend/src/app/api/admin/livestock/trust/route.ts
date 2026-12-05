import { NextRequest, NextResponse } from 'next/server';
import dbConnect from '@/lib/dbConnect';
import MarketplaceListing from '@/lib/models/MarketplaceListing';
import ListingReport from '@/lib/models/ListingReport';
import SellerReview from '@/lib/models/SellerReview';
import { requireAdmin } from '@/lib/auth/guard';

const LISTING_FIELDS =
  '_id name price images location sellerId sellerName sellerPhone status verificationStatus verificationNote specifications createdAt updatedAt';

/**
 * GET /api/admin/livestock/trust — admin moderation queue:
 * listings awaiting approval, verification requests, open reports, recent reviews.
 */
export async function GET(request: NextRequest) {
  const auth = await requireAdmin(request);
  if (!auth.ok) return auth.response;

  try {
    await dbConnect();
    const [pendingListings, verificationRequests, openReports, recentReviews] = await Promise.all([
      MarketplaceListing.find({ category: 'livestock', status: 'pending' }).sort({ createdAt: 1 }).limit(100).select(LISTING_FIELDS).lean(),
      MarketplaceListing.find({ category: 'livestock', verificationStatus: 'requested' })
        .sort({ updatedAt: 1 })
        .limit(100)
        .select(LISTING_FIELDS)
        .lean(),
      ListingReport.find({ status: 'open' }).sort({ createdAt: 1 }).limit(200).lean<
        { _id: unknown; listingId: { toString(): string }; reason: string; details?: string; createdAt: Date }[]
      >(),
      SellerReview.find({}).sort({ createdAt: -1 }).limit(50).lean(),
    ]);

    // Group reports by listing so the admin decides once per listing.
    const reportedIds = Array.from(new Set(openReports.map((r) => r.listingId.toString())));
    const reported = await MarketplaceListing.find({ _id: { $in: reportedIds } }).select(LISTING_FIELDS).lean();
    const listingById = Object.fromEntries(reported.map((l) => [String(l._id), l]));
    const byListing: Record<string, { listing: unknown; reports: unknown[] }> = {};
    for (const r of openReports) {
      const lid = r.listingId.toString();
      byListing[lid] ||= { listing: listingById[lid] || null, reports: [] };
      byListing[lid].reports.push({ _id: r._id, reason: r.reason, details: r.details || '', createdAt: r.createdAt });
    }
    const reportedListings = Object.values(byListing).sort((a, b) => b.reports.length - a.reports.length);

    return NextResponse.json({
      success: true,
      data: { pendingListings, verificationRequests, reportedListings, recentReviews },
    });
  } catch (error) {
    console.error('Admin trust queue error:', error);
    return NextResponse.json({ success: false, error: 'Failed to load moderation queue' }, { status: 500 });
  }
}
