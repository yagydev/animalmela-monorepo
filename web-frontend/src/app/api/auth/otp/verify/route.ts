import { NextRequest, NextResponse } from 'next/server';
import { otpVerifySchema } from '@/lib/auth/schemas';
import { authVerifyOtp, authVerifyOtpLogin } from '@/lib/auth/service';
import { clientMeta, failResponse, readJson, sessionResponse } from '@/lib/auth/session';

export const runtime = 'nodejs';

/**
 * POST /api/auth/otp/verify
 * New:    { challengeId, code, name?, role?, rememberMe? }
 * Legacy: { mobile|phone, otp, name? }  (React Native app)
 *
 * 200 { status: 'logged_in', user, ... }           – existing user, or new user with name
 * 200 { status: 'needs_profile', signupToken, ... } – new user; finish at /api/auth/register
 */
export async function POST(request: NextRequest) {
  const body = await readJson(request);
  if (!body) return failResponse({ ok: false, message: 'Invalid JSON body', status: 400 });
  const meta = clientMeta(request);
  const rememberMe = body.rememberMe === true;

  try {
    let r;
    if (typeof body.challengeId === 'string') {
      const parsed = otpVerifySchema.safeParse(body);
      if (!parsed.success) {
        return failResponse({ ok: false, message: parsed.error.issues[0]?.message || 'Invalid input', status: 400 });
      }
      r = await authVerifyOtpLogin(parsed.data, { ...meta, rememberMe });
    } else {
      r = await authVerifyOtp(body, { ...meta, rememberMe });
      // Legacy clients expect an error when a name is still needed.
      if (r.ok && r.data.status === 'needs_profile') {
        return NextResponse.json(
          {
            success: false,
            message: 'Name is required to create a new account',
            data: { code: 'NEEDS_PROFILE', needsProfile: true, signupToken: r.data.signupToken },
          },
          { status: 400 }
        );
      }
    }

    if (!r.ok) return failResponse(r);
    if (r.data.status === 'needs_profile') {
      return NextResponse.json(
        { success: true, message: r.message, data: r.data },
        { headers: { 'Cache-Control': 'no-store' } }
      );
    }
    return sessionResponse(r.data, r.message || 'Signed in', { rememberMe });
  } catch (e) {
    console.error('otp/verify', e);
    return failResponse({ ok: false, message: 'Something went wrong. Please try again.', status: 500 });
  }
}
