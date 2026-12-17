import { countEvent } from '@/lib/usage';
import { NextRequest, NextResponse } from 'next/server';
import { findPlaces, outlook } from '@/lib/kisaan/weather';
import { locationQuery } from '@/lib/forecast';
import { checkRateLimit } from '@/lib/rateLimit';

export async function POST(req: NextRequest) {
  const limited = checkRateLimit(req, { prefix: 'forecast', limit: 30, windowMs: 60000 });
  if (limited) return limited;
  const input = locationQuery.safeParse(await req.json().catch(() => null));
  if (!input.success)
    return NextResponse.json({ error: 'Enter an Indian town or valid coordinates.' }, { status: 400 });
  try {
    if ('city' in input.data) return NextResponse.json({ places: await findPlaces(input.data.city) });
    const result = await outlook(input.data.lat, input.data.lon);
    await countEvent('forecast');
    return NextResponse.json(result, { headers: { 'Cache-Control': 'no-store' } });
  } catch {
    return NextResponse.json(
      { error: 'No current forecast available. Please check IMD.' },
      { status: 503 },
    );
  }
}
