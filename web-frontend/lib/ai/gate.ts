import { NextRequest, NextResponse } from 'next/server';
import { requireUser, type AuthUser } from '../auth/guard';
import { checkRateLimit } from '../rateLimit';
import { aiChatEnabled } from './config';

/** Shared checks for the Kisaan AI memory endpoints: feature on (else 404), rate limit, signed in. */
export async function aiUser(req: NextRequest, prefix: string): Promise<{ user: AuthUser } | { response: Response }> {
  if (!aiChatEnabled()) return { response: NextResponse.json({ error: 'Not found' }, { status: 404 }) };
  const limited = checkRateLimit(req, { prefix, limit: 30, windowMs: 60000 });
  if (limited) return { response: limited };
  const auth = await requireUser(req);
  return auth.ok ? { user: auth.user } : { response: auth.response };
}

export const privateJson = (body: unknown, status = 200) =>
  NextResponse.json(body, { status, headers: { 'Cache-Control': 'private, no-store' } });
