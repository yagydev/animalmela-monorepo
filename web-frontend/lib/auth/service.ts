import crypto from 'crypto';
import jwt from 'jsonwebtoken';
import { connectDB } from '../database';
import User from '../../models/User';
import RefreshToken from '../../models/RefreshToken';
import { signAccessToken, signRefreshToken, verifyRefreshToken, verifyToken } from '../jwt';
import { normalizeIdentifier, normalizeMobile, type OtpChannel } from './otp';
import {
  OtpError,
  consumeChallenge,
  readSignupToken,
  requestOtp,
  signSignupToken,
  verifyOtp,
  type OtpRequestResult,
  type VerifiedChallenge,
} from './otpChallenge';
import { RateLimitError, hit } from './rateLimitOtp';
import { OtpDeliveryError } from './sms';
import {
  completeSignupSchema,
  loginPasswordSchema,
  otpRequestSchema,
  roleIn,
  signupPasswordSchema,
  verifyOtpSchema,
} from './schemas';
import { demoLoginAllowed } from './demoOfflineLogin';

export type ServiceResult<T> =
  | { ok: true; data: T; message?: string }
  | { ok: false; message: string; status: number };

function publicUser(u: {
  _id: unknown;
  name: string;
  email?: string | null;
  username?: string | null;
  mobile?: string | null;
  role: string;
  authRole?: string;
  isVerified?: boolean;
  mobileVerified?: boolean;
  emailVerified?: boolean;
  profileComplete?: boolean;
  location?: unknown;
  rating?: number;
  totalRatings?: number;
}) {
  const authRole =
    u.authRole === 'ADMIN' || u.role === 'admin' ? ('ADMIN' as const) : ('USER' as const);
  return {
    id: String(u._id),
    _id: String(u._id),
    name: u.name,
    email: u.email ?? null,
    username: u.username ?? null,
    mobile: u.mobile ?? null,
    role: u.role,
    authRole,
    isVerified: Boolean(u.isVerified),
    mobileVerified: Boolean(u.mobileVerified),
    emailVerified: Boolean(u.emailVerified),
    profileComplete: Boolean(u.profileComplete),
    location: u.location ?? null,
    rating: u.rating ?? 0,
    totalRatings: u.totalRatings ?? 0,
  };
}

async function issueTokens(
  user: {
    _id: unknown;
    name: string;
    email?: string | null;
    mobile?: string | null;
    role: string;
    authRole?: string;
    tokenVersion?: number;
    profileComplete?: boolean;
    location?: unknown;
    rating?: number;
    totalRatings?: number;
  },
  opts: { rememberMe?: boolean; userAgent?: string; ip?: string }
) {
  const authRole =
    user.authRole === 'ADMIN' || user.role === 'admin' ? ('ADMIN' as const) : ('USER' as const);
  const accessToken = signAccessToken({
    sub: String(user._id),
    id: String(user._id),
    name: user.name,
    email: user.email,
    mobile: user.mobile,
    role: user.role,
    authRole,
    tv: user.tokenVersion ?? 0,
  });
  const jti = crypto.randomUUID();
  const refreshExp = opts.rememberMe ? '30d' : undefined;
  const refreshToken = signRefreshToken(
    {
      sub: String(user._id),
      jti,
      ...(opts.rememberMe ? { rm: true } : {}),
    },
    refreshExp
  );
  const decoded = jwt.decode(refreshToken) as { exp?: number };
  const expSec = decoded?.exp ?? Math.floor(Date.now() / 1000) + 7 * 24 * 3600;
  const expiresAt = new Date(expSec * 1000);
  await RefreshToken.create({
    userId: user._id,
    jti,
    expiresAt,
    revoked: false,
    userAgent: opts.userAgent,
    ip: opts.ip,
  });
  return { accessToken, refreshToken, user: publicUser(user) };
}

/** Password + profile signup (email optional). */
export async function authSignupPassword(
  body: unknown
): Promise<
  ServiceResult<{ user: ReturnType<typeof publicUser>; accessToken: string; refreshToken: string }>
> {
  const parsed = signupPasswordSchema.safeParse(body);
  if (!parsed.success) {
    return { ok: false, message: parsed.error.issues[0]?.message || 'Invalid input', status: 400 };
  }
  const { name, mobile, password, role } = parsed.data;
  const email = parsed.data.email?.trim() || undefined;
  const username = parsed.data.username?.trim() || undefined;

  await connectDB();

  const dup = await User.findOne({
    $or: [
      { mobile },
      ...(email ? [{ email: email.toLowerCase() }] : []),
      ...(username ? [{ username: username.toLowerCase() }] : []),
    ],
  });
  if (dup) {
    return { ok: false, message: 'An account with this phone, email, or username already exists', status: 409 };
  }

  const doc: Record<string, unknown> = {
    name,
    mobile,
    password,
    role: role || 'buyer',
    isVerified: true,
    isActive: true,
    profileComplete: false,
  };
  if (email) doc.email = email.toLowerCase();
  if (username) doc.username = username.toLowerCase();
  const user = await User.create(doc);

  const tokens = await issueTokens(user, {});
  return { ok: true, message: 'Registered successfully', data: tokens };
}

type TokenBundle = { user: ReturnType<typeof publicUser>; accessToken: string; refreshToken: string };

/** Result of verifying a code: either signed in, or proof of ownership for a new user to finish sign-up. */
export type OtpLoginResult =
  | ({ status: 'logged_in'; isNewUser: boolean } & TokenBundle)
  | { status: 'needs_profile'; signupToken: string; channel: OtpChannel; identifier: string };

function otpFail(e: unknown): { ok: false; message: string; status: number; code?: string; retryAfterSec?: number } {
  if (e instanceof OtpError) return { ok: false, message: e.message, status: e.statusCode, code: e.code };
  if (e instanceof RateLimitError) {
    return { ok: false, message: e.message, status: 429, code: 'RATE_LIMITED', retryAfterSec: e.retryAfterSec };
  }
  if (e instanceof OtpDeliveryError) {
    return { ok: false, message: 'We could not send the code right now. Please try again.', status: 502, code: 'OTP_DELIVERY_FAILED' };
  }
  throw e;
}

/** Step 1 (login and register): send a code to a mobile number or email. */
export async function authRequestOtp(
  body: unknown,
  meta: { ip?: string } = {}
): Promise<ServiceResult<OtpRequestResult> & { code?: string; retryAfterSec?: number }> {
  const parsed = otpRequestSchema.safeParse(body);
  if (!parsed.success) {
    return { ok: false, message: parsed.error.issues[0]?.message || 'Invalid input', status: 400 };
  }
  const { channel } = parsed.data;
  const identifier = normalizeIdentifier(channel, parsed.data.identifier);
  if (!identifier) {
    return {
      ok: false,
      status: 400,
      message: channel === 'sms' ? 'Enter a valid 10-digit Indian mobile number' : 'Enter a valid email address',
    };
  }
  await connectDB();
  try {
    const data = await requestOtp(channel, identifier, meta);
    return { ok: true, message: 'Code sent', data };
  } catch (e) {
    return otpFail(e);
  }
}

async function findUserFor(channel: OtpChannel, identifier: string) {
  return channel === 'sms' ? User.findOne({ mobile: identifier }) : User.findOne({ email: identifier });
}

function buildUserDoc(
  v: VerifiedChallenge,
  profile: { name: string; role?: string; email?: string; mobile?: string }
): Record<string, unknown> {
  const doc: Record<string, unknown> = {
    name: profile.name,
    role: profile.role || 'buyer',
    isActive: true,
    isVerified: true,
    profileComplete: false,
  };
  if (v.channel === 'sms') {
    doc.mobile = v.identifier;
    doc.mobileVerified = true;
    if (profile.email) doc.email = profile.email.toLowerCase();
  } else {
    doc.email = v.identifier;
    doc.emailVerified = true;
    if (profile.mobile) doc.mobile = profile.mobile;
  }
  return doc;
}

async function contactTaken(doc: Record<string, unknown>) {
  const or = [
    ...(doc.mobile ? [{ mobile: doc.mobile }] : []),
    ...(doc.email ? [{ email: doc.email }] : []),
  ];
  return or.length > 0 && Boolean(await User.findOne({ $or: or }));
}

/** Create the account. Checks for clashes first so the verification is not burned on a 409. */
async function createUserFromChallenge(
  v: VerifiedChallenge,
  profile: { name: string; role?: string; email?: string; mobile?: string }
) {
  const doc = buildUserDoc(v, profile);
  if (await contactTaken(doc)) return { clash: true as const };
  await consumeChallenge(v.challengeId); // single use; throws if already used
  try {
    return { user: await User.create(doc) };
  } catch (e) {
    if ((e as { code?: number }).code === 11000) return { clash: true as const }; // lost a race
    throw e;
  }
}

/**
 * Step 2: verify the code.
 * - Existing account  -> signed in.
 * - New + name given  -> account created and signed in (register page).
 * - New + no name     -> `needs_profile` with a 15-minute signup token (login page).
 */
export async function authVerifyOtpLogin(
  input: {
    code: string;
    challengeId?: string;
    channel?: OtpChannel;
    identifier?: string;
    name?: string;
    role?: string;
  },
  opts: { rememberMe?: boolean; userAgent?: string; ip?: string }
): Promise<ServiceResult<OtpLoginResult> & { code?: string; retryAfterSec?: number }> {
  await connectDB();
  let v: VerifiedChallenge;
  try {
    v = await verifyOtp(input);
  } catch (e) {
    return otpFail(e);
  }

  const existing = await findUserFor(v.channel, v.identifier);
  if (existing) {
    if (!existing.isActive) return { ok: false, message: 'Account is deactivated', status: 403 };
    await consumeChallenge(v.challengeId);
    if (v.channel === 'sms') existing.mobileVerified = true;
    else existing.emailVerified = true;
    existing.isVerified = true;
    existing.lastLogin = new Date();
    await existing.save();
    const t = await issueTokens(existing, opts);
    return { ok: true, message: 'Signed in', data: { status: 'logged_in', isNewUser: false, ...t } };
  }

  if (input.name) {
    let created;
    try {
      created = await createUserFromChallenge(v, { name: input.name, role: input.role });
    } catch (e) {
      return otpFail(e);
    }
    if ('clash' in created) return { ok: false, message: 'An account already exists. Please sign in.', status: 409 };
    const user = created.user;
    user.lastLogin = new Date();
    await user.save();
    const t = await issueTokens(user, opts);
    return { ok: true, message: 'Account created', data: { status: 'logged_in', isNewUser: true, ...t } };
  }

  return {
    ok: true,
    message: 'Verified. Tell us your name to finish creating your account.',
    data: { status: 'needs_profile', signupToken: signSignupToken(v), channel: v.channel, identifier: v.identifier },
  };
}

/** Step 3 (new users from the login page): finish sign-up with the signup token. */
export async function authCompleteSignup(
  body: unknown,
  opts: { userAgent?: string; ip?: string } = {}
): Promise<ServiceResult<TokenBundle & { isNewUser: true }> & { code?: string }> {
  const parsed = completeSignupSchema.safeParse(body);
  if (!parsed.success) {
    return { ok: false, message: parsed.error.issues[0]?.message || 'Invalid input', status: 400 };
  }
  await connectDB();
  let created;
  try {
    const v = readSignupToken(parsed.data.signupToken);
    created = await createUserFromChallenge(v, parsed.data);
  } catch (e) {
    return otpFail(e);
  }
  if ('clash' in created) {
    return { ok: false, message: 'That mobile number or email is already registered. Please sign in.', status: 409 };
  }
  const user = created.user;
  user.lastLogin = new Date();
  await user.save();
  const t = await issueTokens(user, { rememberMe: parsed.data.rememberMe, ...opts });
  return { ok: true, message: 'Account created', data: { ...t, isNewUser: true } };
}

/** Legacy `{ phone|mobile }` send used by the mobile app and older pages. */
export async function authSendOtp(body: unknown, meta: { ip?: string } = {}) {
  const b = (body || {}) as { phone?: string; mobile?: string };
  return authRequestOtp({ channel: 'sms', identifier: b.phone || b.mobile || '' }, meta);
}

/** Legacy `{ phone|mobile, otp, name? }` verify. */
export async function authVerifyOtp(
  body: unknown,
  opts: { rememberMe?: boolean; userAgent?: string; ip?: string }
) {
  const parsed = verifyOtpSchema.safeParse({
    ...(body as object),
    phone: normalizeMobile(String((body as { phone?: string; mobile?: string })?.phone || (body as { mobile?: string })?.mobile || '')) || '',
  });
  if (!parsed.success) {
    return { ok: false as const, message: parsed.error.issues[0]?.message || 'Invalid input', status: 400 };
  }
  const role = (body as { role?: string })?.role;
  return authVerifyOtpLogin(
    {
      code: parsed.data.otp,
      channel: 'sms',
      identifier: parsed.data.phone,
      name: parsed.data.name,
      role: roleIn.safeParse(role).success ? role : undefined,
    },
    opts
  );
}

export async function authLoginPassword(
  body: unknown,
  opts: { rememberMe?: boolean; userAgent?: string; ip?: string }
): Promise<
  ServiceResult<{ user: ReturnType<typeof publicUser>; accessToken: string; refreshToken: string }>
> {
  const parsed = loginPasswordSchema.safeParse(body);
  if (!parsed.success) {
    return { ok: false, message: parsed.error.issues[0]?.message || 'Invalid input', status: 400 };
  }
  const login = parsed.data.login.toLowerCase();
  const { password, rememberMe } = parsed.data;

  await connectDB();

  // Brute-force protection (DB-backed, so it holds across serverless instances).
  try {
    await hit(`login:id:${login}`, Number(process.env.LOGIN_RATE_LIMIT_PER_HOUR || 10), 'Too many sign-in attempts. Try again later.');
    if (opts.ip) {
      await hit(`login:ip:${opts.ip}`, Number(process.env.LOGIN_IP_RATE_LIMIT_PER_HOUR || 50), 'Too many sign-in attempts. Try again later.');
    }
  } catch (e) {
    if (e instanceof RateLimitError) return { ok: false, message: e.message, status: 429 };
    throw e;
  }

  const user = await User.findOne({
    $or: [{ email: login }, { username: login }],
  }).select('+password');

  if (!user || !user.password) {
    return { ok: false, message: 'Invalid credentials', status: 401 };
  }
  if (!user.isActive) {
    return { ok: false, message: 'Account is deactivated', status: 401 };
  }
  const ok = await user.comparePassword(password);
  if (!ok) {
    return { ok: false, message: 'Invalid credentials', status: 401 };
  }

  user.lastLogin = new Date();
  await user.save();

  const tokens = await issueTokens(user, { rememberMe, ...opts });
  return { ok: true, message: 'Login successful', data: tokens };
}

export async function authRefresh(
  refreshToken: string | undefined,
  opts: { rememberMe?: boolean; userAgent?: string; ip?: string }
): Promise<
  ServiceResult<{ accessToken: string; refreshToken: string; user: ReturnType<typeof publicUser>; rememberMe: boolean }>
> {
  if (!refreshToken) {
    return { ok: false, message: 'Refresh token required', status: 401 };
  }
  let payload: { sub: string; jti: string; rm?: boolean };
  try {
    payload = verifyRefreshToken(refreshToken) as { sub: string; jti: string; rm?: boolean };
  } catch {
    return { ok: false, message: 'Invalid or expired refresh token', status: 401 };
  }

  await connectDB();
  const record = await RefreshToken.findOne({ jti: payload.jti, revoked: false });
  if (!record || record.expiresAt.getTime() < Date.now()) {
    return { ok: false, message: 'Refresh token revoked or expired', status: 401 };
  }

  // Atomic single use: a replayed refresh token loses the race and is rejected.
  const claimed = await RefreshToken.findOneAndUpdate(
    { _id: record._id, revoked: false },
    { $set: { revoked: true } }
  );
  if (!claimed) {
    return { ok: false, message: 'Refresh token revoked or expired', status: 401 };
  }

  const user = await User.findById(payload.sub);
  if (!user || !user.isActive) {
    return { ok: false, message: 'User not found', status: 401 };
  }

  const tokens = await issueTokens(user, { ...opts, rememberMe: Boolean(payload.rm) });
  return { ok: true, message: 'Token refreshed', data: { ...tokens, rememberMe: Boolean(payload.rm) } };
}

export async function authLogout(refreshToken: string | undefined): Promise<ServiceResult<{ loggedOut: true }>> {
  if (refreshToken) {
    try {
      const payload = verifyRefreshToken(refreshToken) as { jti: string };
      await connectDB();
      await RefreshToken.updateOne({ jti: payload.jti }, { $set: { revoked: true } });
    } catch {
      /* ignore */
    }
  }
  return { ok: true, message: 'Logged out', data: { loggedOut: true } };
}

export async function authLogoutAll(userId: string): Promise<ServiceResult<{ loggedOut: true }>> {
  await connectDB();
  await RefreshToken.updateMany({ userId, revoked: false }, { $set: { revoked: true } });
  // Invalidates access tokens already issued (checked in authMe / requireUser).
  await User.updateOne({ _id: userId }, { $inc: { tokenVersion: 1 } });
  return { ok: true, message: 'All sessions ended', data: { loggedOut: true } };
}

export async function authMe(accessToken: string | undefined): Promise<ServiceResult<{ user: ReturnType<typeof publicUser> }>> {
  if (!accessToken) {
    return { ok: false, message: 'Not authenticated', status: 401 };
  }
  try {
    const payload = verifyToken(accessToken) as {
      id?: string;
      sub?: string;
      demo?: boolean;
      name?: string;
      email?: string | null;
      mobile?: string;
      role?: string;
      authRole?: string;
      tv?: number;
    };
    if (payload.demo === true) {
      if (!demoLoginAllowed()) {
        return { ok: false, message: 'Invalid or expired token', status: 401 };
      }
      const id = String(payload.sub || payload.id || 'demo');
      return {
        ok: true,
        data: {
          user: publicUser({
            _id: id,
            name: String(payload.name || 'Demo User'),
            email: payload.email ?? null,
            username: null,
            mobile: String(payload.mobile || '9876543210'),
            role: String(payload.role || 'buyer'),
            authRole: payload.authRole === 'ADMIN' ? 'ADMIN' : 'USER',
            isVerified: true,
            profileComplete: true,
            location: null,
          }),
        },
      };
    }
    const id = payload.sub || payload.id;
    if (!id) {
      return { ok: false, message: 'Invalid token', status: 401 };
    }
    await connectDB();
    const user = await User.findById(id);
    if (!user || !user.isActive) {
      return { ok: false, message: 'User not found', status: 401 };
    }
    if ((payload.tv ?? 0) !== (user.tokenVersion ?? 0)) {
      return { ok: false, message: 'Session ended. Please sign in again.', status: 401 };
    }
    return { ok: true, data: { user: publicUser(user) } };
  } catch {
    return { ok: false, message: 'Invalid or expired token', status: 401 };
  }
}
