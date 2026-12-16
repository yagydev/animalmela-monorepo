import { NextRequest, NextResponse } from 'next/server';
import dbConnect from '@/lib/dbConnect';
import { requireUser, requireAdmin } from '@/lib/auth/guard';
import { checkRateLimit } from '@/lib/rateLimit';
import { applications, changeApplication, command, openMelas } from '@/lib/events/exhibitors';
const reply = (data: unknown, status = 200) =>
  NextResponse.json(data, { status, headers: { 'Cache-Control': 'private, no-store' } });
async function handle(req: NextRequest) {
  try {
    const review = req.nextUrl.searchParams.get('review') === '1';
    const auth = await (review ? requireAdmin : requireUser)(req);
    if (!auth.ok) return auth.response;
    await dbConnect();
    if (req.method === 'POST') {
      const limited = checkRateLimit(req, {
        prefix: 'exhibitors:' + auth.user.id,
        limit: 20,
        windowMs: 60000,
      });
      if (limited) return limited;
      if (!req.headers.get('content-type')?.startsWith('application/json'))
        return reply({ error: 'JSON required' }, 415);
      const parsed = command.safeParse(await req.json().catch(() => null));
      if (!parsed.success) return reply({ error: 'Check your details and contact consent.' }, 400);
      if (!(await changeApplication(parsed.data, auth.user)))
        return reply(
          {
            error:
              'Request unavailable. Check the event, account contact and existing stall reservations, then refresh.',
          },
          409,
        );
    }
    return reply({ events: await openMelas(), rows: await applications(auth.user.id, review) });
  } catch {
    return reply({ error: 'Unable to load stall requests. Refresh to check your status.' }, 503);
  }
}
export { handle as GET, handle as POST };
