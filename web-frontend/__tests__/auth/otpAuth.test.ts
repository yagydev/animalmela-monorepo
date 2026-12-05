/**
 * OTP login / registration / logout — service-level tests with in-memory models.
 * The SMS and email senders run in mock mode (no provider env), and the code is
 * read from their console output exactly as a developer would locally.
 */
import { makeFakeModel } from './fakeModel';

process.env.JWT_SECRET = 'test-secret-that-is-long-enough-123456';
process.env.OTP_PEPPER = 'test-pepper';

jest.mock('../../lib/database', () => ({ connectDB: async () => null }));
jest.mock('../../models/OtpChallenge', () => {
  const { makeFakeModel: m } = jest.requireActual('./fakeModel');
  return { __esModule: true, default: m({ status: 'pending', attempts: 0, sendCount: 1, lastSentAt: new Date() }) };
});
jest.mock('../../models/RateWindow', () => {
  const { makeFakeModel: m } = jest.requireActual('./fakeModel');
  return { __esModule: true, default: m({ count: 0 }) };
});
jest.mock('../../models/User', () => {
  const { makeFakeModel: m } = jest.requireActual('./fakeModel');
  return { __esModule: true, default: m({ isActive: true, tokenVersion: 0, role: 'buyer' }) };
});
jest.mock('../../models/RefreshToken', () => {
  const { makeFakeModel: m } = jest.requireActual('./fakeModel');
  return { __esModule: true, default: m({ revoked: false }) };
});

import OtpChallenge from '../../models/OtpChallenge';
import RateWindow from '../../models/RateWindow';
import User from '../../models/User';
import RefreshToken from '../../models/RefreshToken';
import {
  authCompleteSignup,
  authLogout,
  authLogoutAll,
  authMe,
  authRefresh,
  authRequestOtp,
  authVerifyOtp,
  authVerifyOtpLogin,
} from '../../lib/auth/service';
import { generateOtp, hashOtp, maskIdentifier, normalizeEmail, normalizeMobile, otpMatches } from '../../lib/auth/otp';
import { safeRedirect } from '../../src/components/auth/AuthParts';

const fakes = [OtpChallenge, RateWindow, User, RefreshToken] as unknown as { store: Map<string, unknown> }[];
let logged: string[] = [];

beforeEach(() => {
  fakes.forEach((m) => m.store.clear());
  logged = [];
  jest.spyOn(console, 'info').mockImplementation((msg: string) => {
    logged.push(String(msg));
  });
  jest.spyOn(console, 'error').mockImplementation(() => undefined);
});
afterEach(() => jest.restoreAllMocks());

const lastCode = () => {
  const m = logged.join('\n').match(/OTP for .*?: (\d{6})/g);
  return m ? m[m.length - 1].slice(-6) : '';
};
const wrong = (c: string) => String((Number(c) + 1) % 1e6).padStart(6, '0');
const ageChallenges = (sec: number) => {
  for (const d of Array.from((OtpChallenge as any).store.values()) as any[]) d.lastSentAt = new Date(Date.now() - sec * 1000);
};

async function request(channel: 'sms' | 'email', identifier: string) {
  const r = await authRequestOtp({ channel, identifier }, { ip: '10.0.0.1' });
  if (!r.ok) throw new Error(r.message);
  return { ...r.data, code: lastCode() };
}

describe('OTP primitives', () => {
  test('codes are 6 digits and hashing is bound to channel + identifier', () => {
    for (let i = 0; i < 200; i++) expect(generateOtp()).toMatch(/^\d{6}$/);
    const h = hashOtp('sms', '9876543210', '123456');
    expect(h).not.toContain('123456');
    expect(otpMatches('sms', '9876543210', '123456', h)).toBe(true);
    expect(otpMatches('sms', '9876543211', '123456', h)).toBe(false);
    expect(otpMatches('email', '9876543210', '123456', h)).toBe(false);
    expect(otpMatches('sms', '9876543210', '123456', 'not-hex')).toBe(false);
  });

  test('normalises Indian mobiles and emails', () => {
    expect(normalizeMobile('+91 98765-43210')).toBe('9876543210');
    expect(normalizeMobile('09876543210')).toBe('9876543210');
    expect(normalizeMobile('5876543210')).toBeNull();
    expect(normalizeEmail('  Ramesh@Example.COM ')).toBe('ramesh@example.com');
    expect(normalizeEmail('nope@')).toBeNull();
    expect(maskIdentifier('sms', '9876543210')).toBe('+91 98•••••210');
    expect(maskIdentifier('email', 'ramesh@example.com')).toBe('ra•••@example.com');
  });

  test('redirects stay on site', () => {
    expect(safeRedirect('/marketplace')).toBe('/marketplace');
    expect(safeRedirect('//evil.com')).toBe('/dashboard');
    expect(safeRedirect('https://evil.com')).toBe('/dashboard');
    expect(safeRedirect('/\\evil.com')).toBe('/dashboard');
  });
});

describe('registration', () => {
  test('mobile OTP: new user registers in one step with name + role', async () => {
    const c = await request('sms', '9876543210');
    expect(c.sentTo).toBe('+91 98•••••210');
    expect(c.code).toMatch(/^\d{6}$/);
    expect((c as Record<string, unknown>).devCode).toBeUndefined(); // never exposed unless EXPOSE_OTP_IN_API

    const r = await authVerifyOtpLogin(
      { challengeId: c.challengeId, code: c.code, name: 'Ramesh Kumar', role: 'farmer' },
      {}
    );
    if (!r.ok) throw new Error(`verify failed: ${r.message}`);
    if (r.data.status !== 'logged_in') throw new Error('expected login');
    expect(r.data.isNewUser).toBe(true);
    expect(r.data.user).toMatchObject({ name: 'Ramesh Kumar', role: 'farmer', mobile: '9876543210', mobileVerified: true });
    expect(r.data.accessToken.split('.')).toHaveLength(3);
  });

  test('email OTP: verify without name returns signup token, then register', async () => {
    const c = await request('email', 'Seeta@Example.com');
    const v = await authVerifyOtpLogin({ challengeId: c.challengeId, code: c.code }, {});
    if (!v.ok || v.data.status !== 'needs_profile') throw new Error('expected needs_profile');
    expect(v.data.identifier).toBe('seeta@example.com');
    expect((User as any).store.size).toBe(0); // no unverified account created

    const done = await authCompleteSignup({ signupToken: v.data.signupToken, name: 'Seeta Devi', role: 'buyer' });
    expect(done.ok).toBe(true);
    if (!done.ok) return;
    expect(done.data.user).toMatchObject({ email: 'seeta@example.com', emailVerified: true, mobile: null });

    // Signup token is single use.
    const again = await authCompleteSignup({ signupToken: v.data.signupToken, name: 'Someone Else' });
    expect(again.ok).toBe(false);
    expect((User as any).store.size).toBe(1);
  });

  test('registering with a number that already has an account signs in instead of duplicating', async () => {
    await User.create({ name: 'Old', mobile: '9876500000' });
    const c = await request('sms', '9876500000');
    const r = await authVerifyOtpLogin({ challengeId: c.challengeId, code: c.code, name: 'New Name' }, {});
    if (!r.ok || r.data.status !== 'logged_in') throw new Error('expected login');
    expect(r.data.isNewUser).toBe(false);
    expect(r.data.user.name).toBe('Old');
    expect((User as any).store.size).toBe(1);
  });

  test('secondary contact already used by another account is rejected', async () => {
    await User.create({ name: 'A', email: 'taken@example.com', mobile: '9000000001' });
    const c = await request('sms', '9876511111');
    const v = await authVerifyOtpLogin({ challengeId: c.challengeId, code: c.code }, {});
    if (!v.ok || v.data.status !== 'needs_profile') throw new Error('expected needs_profile');
    const r = await authCompleteSignup({ signupToken: v.data.signupToken, name: 'Bina', email: 'taken@example.com' });
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.status).toBe(409);
    // Token was not burned: the user can retry without the clashing email.
    const retry = await authCompleteSignup({ signupToken: v.data.signupToken, name: 'Bina' });
    expect(retry.ok).toBe(true);
  });
});

describe('login and OTP abuse controls', () => {
  test('request response is identical for registered and unknown numbers (no enumeration)', async () => {
    await User.create({ name: 'Known', mobile: '9811111111' });
    const a = await authRequestOtp({ channel: 'sms', identifier: '9811111111' });
    const b = await authRequestOtp({ channel: 'sms', identifier: '9822222222' });
    expect(a.ok && b.ok).toBe(true);
    if (a.ok && b.ok) expect(Object.keys(a.data).sort()).toEqual(Object.keys(b.data).sort());
  });

  test('wrong codes count down and lock the challenge after 5 attempts', async () => {
    const c = await request('sms', '9876543210');
    for (let i = 4; i >= 1; i--) {
      const r = await authVerifyOtpLogin({ challengeId: c.challengeId, code: wrong(c.code) }, {});
      expect(r.ok).toBe(false);
      if (!r.ok) expect(r.message).toContain(`${i} attempt`);
    }
    const fifth = await authVerifyOtpLogin({ challengeId: c.challengeId, code: wrong(c.code) }, {});
    expect(!fifth.ok && fifth.status).toBe(429);
    const correctAfterLock = await authVerifyOtpLogin({ challengeId: c.challengeId, code: c.code }, {});
    expect(correctAfterLock.ok).toBe(false);
  });

  test('parallel guesses cannot exceed the attempt limit', async () => {
    const c = await request('sms', '9876543210');
    const results = await Promise.all(
      Array.from({ length: 12 }, (_, i) =>
        authVerifyOtpLogin({ challengeId: c.challengeId, code: String(i).padStart(6, '9') }, {})
      )
    );
    const doc = (Array.from((OtpChallenge as any).store.values()) as any[])[0];
    expect(doc.attempts).toBeLessThanOrEqual(5);
    expect(results.every((r) => !r.ok)).toBe(true);
  });

  test('a code works once', async () => {
    await User.create({ name: 'Ravi', mobile: '9876543210' });
    const c = await request('sms', '9876543210');
    const first = await authVerifyOtpLogin({ challengeId: c.challengeId, code: c.code }, {});
    const second = await authVerifyOtpLogin({ challengeId: c.challengeId, code: c.code }, {});
    expect(first.ok).toBe(true);
    expect(second.ok).toBe(false);
  });

  test('expired code is rejected', async () => {
    const c = await request('sms', '9876543210');
    for (const d of Array.from((OtpChallenge as any).store.values()) as any[]) d.expiresAt = new Date(Date.now() - 1000);
    const r = await authVerifyOtpLogin({ challengeId: c.challengeId, code: c.code }, {});
    expect(!r.ok && r.message).toMatch(/expired/i);
  });

  test('resend has a 30s cooldown, then issues a new code on the same challenge', async () => {
    const c1 = await request('sms', '9876543210');
    const tooSoon = await authRequestOtp({ channel: 'sms', identifier: '9876543210' });
    expect(!tooSoon.ok && tooSoon.status).toBe(429);

    ageChallenges(31);
    const c2 = await request('sms', '9876543210');
    expect(c2.challengeId).toBe(c1.challengeId);
    const old = await authVerifyOtpLogin({ challengeId: c1.challengeId, code: c1.code === c2.code ? wrong(c2.code) : c1.code }, {});
    expect(old.ok).toBe(false);
  });

  test('per-number hourly limit (5 sends) returns 429 with retry-after', async () => {
    for (let i = 0; i < 5; i++) {
      ageChallenges(31);
      const r = await authRequestOtp({ channel: 'sms', identifier: '9876543210' });
      expect(r.ok).toBe(true);
    }
    ageChallenges(31);
    const sixth = await authRequestOtp({ channel: 'sms', identifier: '9876543210' });
    expect(sixth.ok).toBe(false);
    if (!sixth.ok) {
      expect(sixth.status).toBe(429);
      expect(sixth.retryAfterSec).toBeGreaterThan(0);
    }
  });

  test('legacy mobile-app body { mobile, otp } still works and asks for a name for new users', async () => {
    const c = await request('sms', '9123456789');
    const r = await authVerifyOtp({ mobile: '+91 91234 56789', otp: c.code }, {});
    if (!r.ok || r.data.status !== 'needs_profile') throw new Error('expected needs_profile');
  });

  test('rejects malformed input', async () => {
    const bad = await authRequestOtp({ channel: 'sms', identifier: '12345' });
    expect(!bad.ok && bad.status).toBe(400);
    const badEmail = await authRequestOtp({ channel: 'email', identifier: 'x@' });
    expect(!badEmail.ok && badEmail.status).toBe(400);
  });
});

describe('logout', () => {
  async function signIn() {
    await User.create({ name: 'Ravi', mobile: '9876543210' });
    const c = await request('sms', '9876543210');
    const r = await authVerifyOtpLogin({ challengeId: c.challengeId, code: c.code }, { rememberMe: true });
    if (!r.ok || r.data.status !== 'logged_in') throw new Error('login failed');
    return r.data;
  }

  test('logout revokes the refresh token; it cannot be used again', async () => {
    const s = await signIn();
    expect((await authMe(s.accessToken)).ok).toBe(true);
    await authLogout(s.refreshToken);
    const r = await authRefresh(s.refreshToken, {});
    expect(r.ok).toBe(false);
  });

  test('refresh rotates tokens, keeps remember-me, and a replayed refresh token fails', async () => {
    const s = await signIn();
    const r1 = await authRefresh(s.refreshToken, {});
    expect(r1.ok).toBe(true);
    if (r1.ok) expect(r1.data.rememberMe).toBe(true);
    const replay = await authRefresh(s.refreshToken, {});
    expect(replay.ok).toBe(false);
  });

  test('logout of all devices invalidates existing access tokens and refresh tokens', async () => {
    const a = await signIn();
    expect((await authMe(a.accessToken)).ok).toBe(true);
    await authLogoutAll(a.user.id);
    expect((await authMe(a.accessToken)).ok).toBe(false);
    expect((await authRefresh(a.refreshToken, {})).ok).toBe(false);
  });
});
