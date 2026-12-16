import { NextRequest, NextResponse } from 'next/server';
import { refreshWatches } from '@/lib/mandiStore';

export const maxDuration = 60;
export async function GET(req: NextRequest) {
  const secret = process.env.CRON_SECRET;
  if (!secret || req.headers.get('authorization') !== 'Bearer ' + secret) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }
  if (!process.env.DATA_GOV_IN_API_KEY) return NextResponse.json({ error: 'Feed unavailable' }, { status: 503 });
  const result = await refreshWatches();
  return NextResponse.json(result, { status: result.failed ? 503 : 200, headers: { 'Cache-Control': 'no-store' } });
}
