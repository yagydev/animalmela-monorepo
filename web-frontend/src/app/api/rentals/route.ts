import { countEvent } from '@/lib/usage';
import { NextRequest, NextResponse } from 'next/server';
import dbConnect from '@/lib/dbConnect';
import { requireUser } from '@/lib/auth/guard';
import { checkRateLimit } from '@/lib/rateLimit';
import { applyRental, available, myRentals, rentalCommand, rentalDays } from '@/lib/rentals';

const error = (message: string, status: number) => NextResponse.json({ error: message }, { status });
async function handle(req: NextRequest) {
  try {
    const p = req.nextUrl.searchParams;
    if (req.method === 'GET' && !p.has('mine')) {
      const from = p.get('from') || '',
        until = p.get('until') || '';
      if (!rentalDays(from, until).length)
        return error('Select 1–30 days starting today or later.', 400);
      await dbConnect();
      await countEvent('rentalSearch');
      return NextResponse.json({
        items: await available(p.get('search') || '', p.get('location') || '', from, until),
      });
    }
    const auth = await requireUser(req);
    if (!auth.ok) return auth.response;
    const user = auth.user;
    if (req.method === 'POST') {
      const limited = checkRateLimit(req, { prefix: 'rentals:' + user.id, limit: 20, windowMs: 60000 });
      if (limited) return limited;
      if (!req.headers.get('content-type')?.startsWith('application/json'))
        return error('JSON required', 415);
      const command = rentalCommand.safeParse(await req.json().catch(() => null));
      if (!command.success) return error('Check your dates, amount and contact consent.', 400);
      await dbConnect();
      if (!(await applyRental(command.data, user.id, user.mobile || user.email || '')))
        return error(
          'Action unavailable. Check your contact information and refresh availability.',
          409,
        );
    }
    await dbConnect();
    return NextResponse.json(
      { items: await myRentals(user.id) },
      { headers: { 'Cache-Control': 'private, no-store' } },
    );
  } catch {
    return error('Rentals unavailable. Try again later.', 503);
  }
}
export { handle as GET, handle as POST };
