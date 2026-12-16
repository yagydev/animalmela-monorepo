import { countEvent } from '@/lib/usage';
import { NextRequest, NextResponse } from 'next/server';
import { forecast, place, locationQuery } from '@/lib/forecast';
import { checkRateLimit } from '@/lib/rateLimit';

export async function POST(req: NextRequest) {
  const limited = checkRateLimit(req, { prefix: 'forecast', limit: 30, windowMs: 60000 });
  if (limited) return limited;
  const input = locationQuery.safeParse(await req.json().catch(() => null));
  if (!input.success)
    return NextResponse.json({ error: 'Enter an Indian town or valid coordinates.' }, { status: 400 });
  const appid = process.env.OPENWEATHER_API_KEY;
  if (!appid)
    return NextResponse.json({ error: 'Forecast service is not configured.' }, { status: 503 });
  async function read(path: string, params: Record<string, string>) {
    const query = new URLSearchParams({ ...params, appid: appid! });
    const res = await fetch('https://api.openweathermap.org/' + path + '?' + query, {
      cache: 'no-store',
      signal: AbortSignal.timeout(8000),
    });
    if (!res.ok) throw Error('Provider unavailable');
    return res.json();
  }
  try {
    if ('city' in input.data) {
      const matches = await read('geo/1.0/direct', { q: input.data.city + ',IN', limit: '5' });
      return NextResponse.json({
        places: place.array().parse(matches.filter((m: { country: string }) => m.country === 'IN')),
      });
    }
    const data = await read('data/2.5/forecast', {
      lat: String(input.data.lat),
      lon: String(input.data.lon),
      units: 'metric',
    });
    if (data.city?.country !== 'IN')
      return NextResponse.json({ error: 'Choose a location in India.' }, { status: 400 });
    const slots = forecast(data.list);
    if (!slots.length) throw Error('Empty forecast');
    await countEvent('forecast');
    return NextResponse.json(
      { name: data.city.name, slots, fetchedAt: Date.now() },
      { headers: { 'Cache-Control': 'no-store' } },
    );
  } catch {
    return NextResponse.json(
      { error: 'No current forecast available. Please check IMD.' },
      { status: 503 },
    );
  }
}
