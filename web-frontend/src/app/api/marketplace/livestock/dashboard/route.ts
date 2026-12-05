import { NextRequest, NextResponse } from 'next/server';
import dbConnect from '@/lib/dbConnect';
import MarketplaceListing from '@/lib/models/MarketplaceListing';
import LivestockLead from '@/lib/models/LivestockLead';
import SellerReview from '@/lib/models/SellerReview';
import { getSellerRating, withTrustedBadge } from '@/lib/marketplace/trust';
import { phoneKey, requireUser } from '@/lib/auth/guard';
import { escapeRegex } from '@/lib/security/input';

/**
 * GET /api/marketplace/livestock/dashboard?role=seller|buyer
 *
 * Dashboard for the SIGNED-IN user. Identity is the session: the user's id plus their
 * verified mobile (last-10-digit suffix match, for listings created before sellerId was set).
 *
 * Previously any caller could pass ?phone=<anyone's number> and receive that person's
 * leads (buyer names, phone numbers, messages). The `phone` parameter is now ignored.
 */
export async function GET(request: NextRequest) {
  try {
    const auth = await requireUser(request);
    if (!auth.ok) return auth.response;
    await dbConnect();

    const role = request.nextUrl.searchParams.get('role') || 'seller';
    const phone = phoneKey(auth.user.mobile);
    const phoneSuffix = phone.length === 10 ? new RegExp(escapeRegex(phone) + '$') : null;

    const owner = (idField: string, phoneField: string) => ({
      $or: [{ [idField]: auth.user.id }, ...(phoneSuffix ? [{ [phoneField]: { $regex: phoneSuffix } }] : [])],
    });

    if (role === 'seller') {
      const [listings, leads] = await Promise.all([
        MarketplaceListing.find({ category: 'livestock', ...owner('sellerId', 'sellerPhone') })
          .sort({ createdAt: -1 })
          .limit(50)
          .select('_id name price status featured viewsCount boostedUntil images location specifications createdAt verificationStatus verificationNote moderationNote')
          .lean(),
        LivestockLead.find(owner('sellerId', 'sellerPhone')).sort({ createdAt: -1 }).limit(200).lean(),
      ]);

      const listingIds = Array.from(new Set(leads.map((l) => l.listingId.toString())));
      const titles = await MarketplaceListing.find({ _id: { $in: listingIds } }).select('name').lean();
      const titleById = Object.fromEntries(titles.map((t) => [String(t._id), (t as unknown as { name: string }).name]));

      const leadCountByListing: Record<string, number> = {};
      leads.forEach((l) => {
        const lid = l.listingId.toString();
        leadCountByListing[lid] = (leadCountByListing[lid] || 0) + 1;
      });

      const myRating = await getSellerRating(auth.user.id);
      return NextResponse.json({
        success: true,
        data: {
          rating: myRating,
          listings: listings.map((lst) => ({
            ...withTrustedBadge(lst as { verificationStatus?: string; specifications?: Record<string, unknown> }),
            leadCount: leadCountByListing[String(lst._id)] || 0,
          })),
          leads: leads.map((l) => ({ ...l, listingTitle: titleById[l.listingId.toString()] || 'Listing' })),
        },
      });
    }

    // Buyer role
    const leads = await LivestockLead.find(owner('buyerId', 'buyerPhone')).sort({ createdAt: -1 }).limit(100).lean();
    const listingIds = Array.from(new Set(leads.map((l) => l.listingId.toString())));
    const listings = await MarketplaceListing.find({ _id: { $in: listingIds } })
      .select('_id name price images location specifications status')
      .lean();
    const listingById = Object.fromEntries(listings.map((l) => [String(l._id), l]));

    // Ratings: a buyer may rate a seller once the seller has responded (contacted/closed),
    // only for enquiries that are really theirs (see POST /api/marketplace/livestock/reviews).
    const sellerIds = Array.from(new Set(leads.map((l) => String(l.sellerId))));
    const myReviews = await SellerReview.find({ buyerId: auth.user.id, sellerId: { $in: sellerIds } })
      .select('sellerId rating')
      .lean<{ sellerId: string; rating: number }[]>();
    const ratedBySeller = Object.fromEntries(myReviews.map((r) => [String(r.sellerId), r.rating]));
    const isMine = (l: { buyerId?: string; buyerPhone?: string }) =>
      l.buyerId ? l.buyerId === auth.user.id : phone.length === 10 && phoneKey(l.buyerPhone) === phone;

    return NextResponse.json({
      success: true,
      data: {
        leads: leads.map((l) => ({
          ...l,
          listing: listingById[l.listingId.toString()] || null,
          myRating: ratedBySeller[String(l.sellerId)] ?? null,
          canRate:
            ['contacted', 'closed'].includes(String(l.status)) &&
            String(l.sellerId) !== auth.user.id &&
            isMine(l as { buyerId?: string; buyerPhone?: string }),
        })),
      },
    });
  } catch (error) {
    console.error('Livestock dashboard error:', error);
    return NextResponse.json({ success: false, error: 'Failed to load dashboard' }, { status: 500 });
  }
}
