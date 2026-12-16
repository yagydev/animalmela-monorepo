import { NextRequest, NextResponse } from 'next/server';
import { history } from '@/lib/mandiStore';

export async function GET(req: NextRequest) {
  const params = req.nextUrl.searchParams;
  const series = params.get('series') || '';
  const days = Number(params.get('days'));
  if (!/^[a-f0-9]{64}$/.test(series) || ![7, 30, 90, 365].includes(days)) {
    return NextResponse.json({ error: 'Invalid market or date range' }, { status: 400 });
  }
  try {
    return NextResponse.json({ rows: await history(series, days) });
  } catch {
    return NextResponse.json({ error: 'History unavailable' }, { status: 503 });
  }
}
