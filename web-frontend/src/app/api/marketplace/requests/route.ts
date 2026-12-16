import { NextRequest, NextResponse } from 'next/server';
import { requireUser } from '@/lib/auth/guard';
import dbConnect from '@/lib/dbConnect';
import { checkRateLimit } from '@/lib/rateLimit';
import { containsRegex } from '@/lib/security/input';
import { Requests, visible, command, applyRequest } from '@/lib/marketplace/requests';

function error(message: string, status: number) {
  return NextResponse.json({ error: message }, { status });
}
export async function GET(req: NextRequest) {
  try {
    const auth = await requireUser(req);
    if (!auth.ok) return auth.response;
    await dbConnect();
    const user = auth.user.id;
    const p = req.nextUrl.searchParams;
    const crop = p.get('crop')?.trim(),
      location = p.get('location')?.trim();
    const rows = await Requests.find({
      ...(p.get('mine') === '1'
        ? { $or: [{ buyer: user }, { 'offers.seller': user }] }
        : { closed: false, expires: { $gt: new Date() } }),
      ...(crop ? { crop: containsRegex(crop) } : {}),
      ...(location ? { location: containsRegex(location) } : {})
    })
      .sort({ _id: -1 })
      .limit(50)
      .lean();
    return NextResponse.json(
      { items: rows.map(r => ({ id: String(r._id), ...visible(r, user) })) },
      { headers: { 'Cache-Control': 'private, no-store' } }
    );
  } catch {
    return error('Requests are unavailable. Try again later.', 503);
  }
}
export async function POST(req: NextRequest) {
  try {
    if (!req.headers.get('content-type')?.startsWith('application/json'))
      return error('JSON required', 415);
    const auth = await requireUser(req);
    if (!auth.ok) return auth.response;
    const limited = checkRateLimit(req, {
      prefix: 'requests:' + auth.user.id,
      limit: 30,
      windowMs: 60000
    });
    if (limited) return limited;
    const result = command.safeParse(await req.json().catch(() => null));
    if (!result.success)
      return error(
        'Check all fields. Use positive amounts with up to two decimals and omit contact information.',
        400
      );
    const c = result.data;
    const contact = auth.user.mobile || auth.user.email || '';
    if (!contact && (c.action === 'post' || c.action === 'quote'))
      return error('Add a phone or email to your account first.', 400);
    await dbConnect();
    if (!(await applyRequest(c, auth.user.id, contact)))
      return error(
        'Check the deadline (within 90 days) or refresh. This action may no longer be available.',
        409
      );
    return NextResponse.json({ success: true });
  } catch {
    return error('Could not save. Refresh before retrying.', 503);
  }
}
