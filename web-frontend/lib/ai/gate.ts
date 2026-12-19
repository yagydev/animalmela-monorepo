import { NextRequest, NextResponse } from 'next/server';
import { requireUser, type AuthUser, type GuardResult } from '../auth/guard';
import { checkRateLimit } from '../rateLimit';
import { aiChatEnabled, aiOpenToAll } from './config';

/**
 * Signed-in user allowed to use Kisaan AI: admins only until AI_OPEN_TO_ALL is "true".
 * Other signed-in users get 403; guests get 401.
 */
export async function aiAccess(req: NextRequest): Promise<GuardResult> {
  const auth = await requireUser(req);
  if (!auth.ok || auth.user.isAdmin || aiOpenToAll()) return auth;
  const message = 'Kisaan AI is open to admins only for now.';
  return { ok: false, response: NextResponse.json({ success: false, error: message, message }, { status: 403 }) };
}

/** Shared checks for the Kisaan AI memory endpoints: feature on (else 404), rate limit, signed in. */
export async function aiUser(req: NextRequest, prefix: string): Promise<{ user: AuthUser } | { response: Response }> {
  if (!aiChatEnabled()) return { response: NextResponse.json({ error: 'Not found' }, { status: 404 }) };
  const limited = checkRateLimit(req, { prefix, limit: 30, windowMs: 60000 });
  if (limited) return { response: limited };
  const auth = await aiAccess(req);
  return auth.ok ? { user: auth.user } : { response: auth.response };
}

export const privateJson = (body: unknown, status = 200) =>
  NextResponse.json(body, { status, headers: { 'Cache-Control': 'private, no-store' } });
