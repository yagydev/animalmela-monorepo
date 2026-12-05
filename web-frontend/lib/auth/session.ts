import { NextRequest, NextResponse } from 'next/server';
import { attachAuthCookies, attachLegacyTokenCookie } from './cookies';

/** Client IP for rate limiting. On Vercel the first x-forwarded-for hop is set by the edge. */
export function clientMeta(request: NextRequest) {
  const ip =
    request.headers.get('x-real-ip')?.trim() ||
    request.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ||
    undefined;
  return { ip, userAgent: request.headers.get('user-agent') || undefined };
}

export async function readJson(request: NextRequest): Promise<Record<string, unknown> | null> {
  try {
    const b = await request.json();
    return b && typeof b === 'object' ? (b as Record<string, unknown>) : null;
  } catch {
    return null;
  }
}

type Fail = { ok: false; message: string; status: number; code?: string; retryAfterSec?: number };

export function failResponse(r: Fail) {
  const res = NextResponse.json(
    { success: false, message: r.message, data: { ...(r.code ? { code: r.code } : {}), ...(r.retryAfterSec ? { retryAfterSec: r.retryAfterSec } : {}) } },
    { status: r.status }
  );
  if (r.retryAfterSec) res.headers.set('Retry-After', String(r.retryAfterSec));
  return res;
}

const DB_UNREACHABLE =
  /MongoNetwork|MongooseServerSelectionError|MongoServerSelectionError|Server selection timed out|ECONNREFUSED|ENOTFOUND|getaddrinfo|Could not connect to any servers/i;

/**
 * Response for an unexpected error in an auth route. A database outage becomes a 503 with
 * code DATABASE_UNAVAILABLE (the app shows "service temporarily unavailable") instead of a bare 500.
 */
export function unexpectedFailure(label: string, e: unknown, fallbackMessage = 'Something went wrong. Please try again.') {
  console.error(label, e);
  const msg = e instanceof Error ? `${e.name} ${e.message}` : String(e);
  if (DB_UNREACHABLE.test(msg)) {
    return failResponse({
      ok: false,
      message: 'Sign-in is temporarily unavailable (cannot reach the database). Please try again shortly.',
      status: 503,
      code: 'DATABASE_UNAVAILABLE',
    });
  }
  return failResponse({ ok: false, message: fallbackMessage, status: 500 });
}

/**
 * Signed-in response: httpOnly cookies for the web app, tokens in the body for
 * the React Native app (which cannot use cookies). Web code must not store them.
 */
export function sessionResponse(
  data: { user: unknown; accessToken: string; refreshToken: string; isNewUser?: boolean },
  message: string,
  opts: { rememberMe?: boolean; status?: number } = {}
) {
  const res = NextResponse.json(
    {
      success: true,
      message,
      data: {
        status: 'logged_in',
        user: data.user,
        isNewUser: Boolean(data.isNewUser),
        accessToken: data.accessToken,
        token: data.accessToken,
        refreshToken: data.refreshToken,
      },
    },
    { status: opts.status ?? 200 }
  );
  res.headers.set('Cache-Control', 'no-store');
  attachAuthCookies(res, { accessToken: data.accessToken, refreshToken: data.refreshToken }, { rememberMe: opts.rememberMe });
  attachLegacyTokenCookie(res, data.accessToken);
  return res;
}
