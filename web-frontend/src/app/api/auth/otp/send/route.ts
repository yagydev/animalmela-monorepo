import { NextRequest, NextResponse } from 'next/server';
import { authSendOtp } from '@/lib/auth/service';
import { clientMeta, failResponse, readJson } from '@/lib/auth/session';

export const runtime = 'nodejs';

/**
 * Legacy SMS OTP send — body { phone } or { mobile }. Kept for the React Native app.
 * New clients should call POST /api/auth/otp/request.
 */
export async function POST(request: NextRequest) {
  const body = await readJson(request);
  if (!body) return failResponse({ ok: false, message: 'Invalid JSON body', status: 400 });
  try {
    const r = await authSendOtp(body, { ip: clientMeta(request).ip });
    if (!r.ok) return failResponse(r);
    return NextResponse.json({ success: true, message: 'OTP sent', data: r.data });
  } catch (e) {
    console.error('legacy send-otp', e);
    return failResponse({ ok: false, message: 'Failed to send OTP', status: 500 });
  }
}
