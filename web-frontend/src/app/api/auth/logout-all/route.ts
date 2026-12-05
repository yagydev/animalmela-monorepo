import { NextRequest, NextResponse } from 'next/server';
import { clearAuthCookies } from '@/lib/auth/cookies';
import { readAccessToken } from '@/lib/auth/request';
import { authLogoutAll, authMe } from '@/lib/auth/service';
import { failResponse } from '@/lib/auth/session';

export const runtime = 'nodejs';

/**
 * POST /api/auth/logout-all — sign out on every device.
 * Revokes all refresh tokens and bumps the user's tokenVersion so access tokens
 * already issued stop working at their next check.
 */
export async function POST(request: NextRequest) {
  try {
    const me = await authMe(readAccessToken(request));
    if (!me.ok) return failResponse({ ok: false, message: 'Please sign in again.', status: 401 });
    await authLogoutAll(me.data.user.id);
    const res = NextResponse.json({ success: true, message: 'Signed out on all devices', data: { loggedOut: true } });
    clearAuthCookies(res);
    return res;
  } catch (e) {
    console.error('auth logout-all', e);
    return failResponse({ ok: false, message: 'Something went wrong. Please try again.', status: 500 });
  }
}
