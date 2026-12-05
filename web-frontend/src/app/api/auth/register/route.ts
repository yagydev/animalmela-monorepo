import { NextRequest } from 'next/server';
import { authCompleteSignup } from '@/lib/auth/service';
import { clientMeta, failResponse, readJson, sessionResponse } from '@/lib/auth/session';

export const runtime = 'nodejs';

/**
 * POST /api/auth/register — finish creating an account after OTP verification.
 * Body: { signupToken, name, role?, email?, mobile?, rememberMe? }
 * The signup token comes from /api/auth/otp/verify (status 'needs_profile') and is single-use.
 */
export async function POST(request: NextRequest) {
  const body = await readJson(request);
  if (!body) return failResponse({ ok: false, message: 'Invalid JSON body', status: 400 });
  try {
    const r = await authCompleteSignup(body, clientMeta(request));
    if (!r.ok) return failResponse(r);
    return sessionResponse(r.data, r.message || 'Account created', {
      rememberMe: body.rememberMe === true,
      status: 201,
    });
  } catch (e) {
    console.error('auth/register', e);
    return failResponse({ ok: false, message: 'Something went wrong. Please try again.', status: 500 });
  }
}
