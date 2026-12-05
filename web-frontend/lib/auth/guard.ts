import { NextRequest, NextResponse } from 'next/server';
import { readAccessToken } from './request';
import { authMe } from './service';

/**
 * Route guards for App Router API handlers.
 *
 * Every check goes through `authMe`, which verifies the JWT signature, loads the
 * user from the database, rejects deactivated accounts and enforces
 * `tokenVersion` ("log out of all devices"). Never trust ids, roles or phone
 * numbers sent in the request body or query string — use the values returned here.
 *
 * Usage:
 *   const auth = await requireUser(request);
 *   if (!auth.ok) return auth.response;
 *   auth.user.id ...
 */

export type AuthUser = {
  id: string;
  name: string;
  email: string | null;
  mobile: string | null;
  role: string;
  authRole: 'ADMIN' | 'USER';
  isAdmin: boolean;
};

export type GuardResult = { ok: true; user: AuthUser } | { ok: false; response: NextResponse };

function deny(message: string, status: number): { ok: false; response: NextResponse } {
  return {
    ok: false,
    response: NextResponse.json({ success: false, error: message, message }, { status }),
  };
}

async function resolveUser(request: NextRequest): Promise<AuthUser | null> {
  const token = readAccessToken(request);
  if (!token) return null;
  const r = await authMe(token);
  if (!r.ok) return null;
  const u = r.data.user;
  const authRole = u.authRole === 'ADMIN' ? 'ADMIN' : 'USER';
  return {
    id: String(u.id),
    name: u.name,
    email: u.email,
    mobile: u.mobile,
    role: u.role,
    authRole,
    isAdmin: authRole === 'ADMIN',
  };
}

/** Signed-in user, or a 401 response. */
export async function requireUser(request: NextRequest): Promise<GuardResult> {
  const user = await resolveUser(request);
  if (!user) return deny('Authentication required', 401);
  return { ok: true, user };
}

/** Signed-in ADMIN, or a 401/403 response. */
export async function requireAdmin(request: NextRequest): Promise<GuardResult> {
  const user = await resolveUser(request);
  if (!user) return deny('Authentication required', 401);
  if (!user.isAdmin) return deny('Admin access required', 403);
  return { ok: true, user };
}

/** Signed-in user if there is one; never fails. */
export async function optionalUser(request: NextRequest): Promise<AuthUser | null> {
  try {
    return await resolveUser(request);
  } catch {
    return null;
  }
}

/** True when `user` owns the resource (string/ObjectId compare) or is an admin. */
export function ownsOrAdmin(user: AuthUser, ownerId: unknown): boolean {
  if (user.isAdmin) return true;
  return ownerId != null && String(ownerId) === user.id;
}

/** Last 10 digits of a phone number, for comparing stored numbers in mixed formats. */
export function phoneKey(v: unknown): string {
  return String(v ?? '').replace(/\D/g, '').slice(-10);
}
