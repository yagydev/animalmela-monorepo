import type { NextRequest } from 'next/server';
import { COOKIE_ACCESS, COOKIE_REFRESH, COOKIE_LEGACY } from './cookies';

const looksLikeJwt = (t?: string | null) => !!t && t.split('.').length === 3;

/**
 * Access token source, in order:
 * 1. km_access httpOnly cookie (web app; kept fresh by /api/auth/refresh)
 * 2. Authorization: Bearer <jwt> (React Native app, older pages) — "Bearer null" etc. ignored
 * 3. legacy `token` cookie
 */
export function readAccessToken(request: NextRequest): string | undefined {
  const cookie = request.cookies.get(COOKIE_ACCESS)?.value;
  if (looksLikeJwt(cookie)) return cookie;
  const h = request.headers.get('authorization');
  if (h?.toLowerCase().startsWith('bearer ')) {
    const bearer = h.slice(7).trim();
    if (looksLikeJwt(bearer)) return bearer;
  }
  const legacy = request.cookies.get(COOKIE_LEGACY)?.value;
  return looksLikeJwt(legacy) ? legacy : undefined;
}

export function readRefreshToken(request: NextRequest): string | undefined {
  return request.cookies.get(COOKIE_REFRESH)?.value || undefined;
}
