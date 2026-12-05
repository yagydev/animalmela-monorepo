import { NextRequest, NextResponse } from 'next/server';
import { authRequestOtp } from '@/lib/auth/service';
import { clientMeta, failResponse, readJson } from '@/lib/auth/session';

export const runtime = 'nodejs';

/**
 * POST /api/auth/otp/request
 * Body: { channel: 'sms' | 'email', identifier: '9876543210' | 'name@example.com' }
 * Same response whether or not an account exists (no account enumeration).
 */
export async function POST(request: NextRequest) {
  const body = await readJson(request);
  if (!body) return failResponse({ ok: false, message: 'Invalid JSON body', status: 400 });
  try {
    const r = await authRequestOtp(body, { ip: clientMeta(request).ip });
    if (!r.ok) return failResponse(r);
    return NextResponse.json({ success: true, message: r.message, data: r.data }, { headers: { 'Cache-Control': 'no-store' } });
  } catch (e) {
    console.error('otp/request', e);
    return failResponse({ ok: false, message: 'Something went wrong. Please try again.', status: 500 });
  }
}
