import { NextRequest, NextResponse } from 'next/server';
import dbConnect from '@/lib/dbConnect';
import LivestockLead from '@/lib/models/LivestockLead';
import MarketplaceListing from '@/lib/models/MarketplaceListing';
import { phoneKey, requireUser } from '@/lib/auth/guard';
import { escapeRegex } from '@/lib/security/input';

type LeanLead = { listingId: { toString(): string } } & Record<string, unknown>;

async function withTitles(leads: LeanLead[]) {
  const listingIds = Array.from(new Set(leads.map((l) => l.listingId.toString())));
  const titles = await MarketplaceListing.find({ _id: { $in: listingIds } }).select('name').lean();
  const titleById = Object.fromEntries(titles.map((t) => [String(t._id), (t as unknown as { name: string }).name]));
  return leads.map((l) => ({ ...l, listingTitle: titleById[l.listingId.toString()] || 'Listing' }));
}

/** GET /api/marketplace/livestock/leads/mine?role=buyer|seller — leads for the signed-in user. */
export async function GET(request: NextRequest) {
  try {
    const auth = await requireUser(request);
    if (!auth.ok) return auth.response;
    await dbConnect();

    const role = request.nextUrl.searchParams.get('role') || 'buyer';
    const mobile = phoneKey(auth.user.mobile);
    const phoneRe = mobile.length === 10 ? new RegExp(escapeRegex(mobile) + '$') : null;

    const field = role === 'seller' ? 'seller' : 'buyer';
    const or: object[] = [{ [`${field}Id`]: auth.user.id }];
    if (phoneRe) or.push({ [`${field}Phone`]: { $regex: phoneRe } });

    const leads = (await LivestockLead.find({ $or: or }).sort({ createdAt: -1 }).limit(100).lean()) as unknown as LeanLead[];
    return NextResponse.json({ success: true, data: await withTitles(leads) });
  } catch (error) {
    console.error('Livestock leads mine error:', error);
    return NextResponse.json({ success: false, error: 'Failed to load leads' }, { status: 500 });
  }
}
