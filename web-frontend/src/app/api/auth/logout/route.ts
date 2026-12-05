import { NextRequest, NextResponse } from 'next/server';
import { clearAuthCookies } from '@/lib/auth/cookies';
import { readRefreshToken } from '@/lib/auth/request';
import { authLogout } from '@/lib/auth/service';
import { readJson } from '@/lib/auth/session';

export const runtime = 'nodejs';

/**
 * POST /api/auth/logout — end this device's session.
 * Revokes the refresh token (cookie, or body.refreshToken for the mobile app) and clears cookies.
 * Always clears cookies, even if revocation fails, so the browser is signed out.
 */
export async function POST(request: NextRequest) {
  const body = await readJson(request);
  const refresh =
    readRefreshToken(request) || (typeof body?.refreshToken === 'string' ? body.refreshToken : undefined);
  const res = NextResponse.json({ success: true, message: 'Logged out', data: { loggedOut: true } });
  try {
    await authLogout(refresh);
  } catch (e) {
    console.error('auth logout', e);
  }
  res.headers.set('Cache-Control', 'no-store');
  clearAuthCookies(res);
  return res;
}
