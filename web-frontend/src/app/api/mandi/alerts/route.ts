import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { requireUser } from '@/lib/auth/guard';
import { checkRateLimit } from '@/lib/rateLimit';
import { listWatches, setWatch } from '@/lib/mandiStore';

const schema = z.object({
  series: z.string().regex(/^[a-f0-9]{64}$/),
  target: z.number().positive().max(1e8).multipleOf(0.01).nullable()
});
async function alerts(req: NextRequest) {
  try {
    const auth = await requireUser(req);
    if (!auth.ok) return auth.response;
    const user = auth.user.id;
    if (req.method === 'POST') {
      const limited = checkRateLimit(req, { prefix: 'mandi:' + user, limit: 20, windowMs: 60000 });
      if (limited) return limited;
      const parsed = schema.safeParse(req.headers.get('content-type')?.startsWith('application/json')
        ? await req.json().catch(() => null) : null);
      if (!parsed.success) return NextResponse.json({ error: 'Check your target price.' }, { status: 400 });
      if (!await setWatch(user, parsed.data.series, parsed.data.target)) {
        return NextResponse.json({ error: 'Search for this market again.' }, { status: 404 });
      }
    }
    return NextResponse.json({ items: await listWatches(user) }, { headers: { 'Cache-Control': 'private, no-store' } });
  } catch {
    return NextResponse.json({ error: 'Alerts unavailable.' }, { status: 503 });
  }
}
export { alerts as GET, alerts as POST };
