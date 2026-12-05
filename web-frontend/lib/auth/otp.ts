import crypto from 'crypto';

export const OTP_LENGTH = 6;
export const OTP_TTL_SEC = 5 * 60; // code can be entered for 5 minutes
export const OTP_MAX_ATTEMPTS = 5; // wrong codes before the challenge locks
export const OTP_RESEND_COOLDOWN_SEC = 30;
export const OTP_MAX_SENDS_PER_CHALLENGE = 5;
export const SIGNUP_TOKEN_TTL_SEC = 15 * 60; // time a new user has to enter their name

function pepper(): string {
  const p = process.env.OTP_PEPPER?.trim() || process.env.JWT_SECRET?.trim();
  if (p) return p;
  if (process.env.NODE_ENV === 'production') {
    throw new Error('OTP_PEPPER (or JWT_SECRET) must be set in production');
  }
  return 'dev-otp-pepper';
}

/** HMAC the code with a server secret, bound to channel + identifier. Never store the plain code. */
export function hashOtp(channel: string, identifier: string, otp: string): string {
  return crypto.createHmac('sha256', pepper()).update(`${channel}:${identifier}:${otp}`).digest('hex');
}

/** Constant-time comparison of a submitted code against the stored HMAC. */
export function otpMatches(channel: string, identifier: string, otp: string, storedHash: string): boolean {
  const a = Buffer.from(hashOtp(channel, identifier, otp), 'hex');
  const b = Buffer.from(storedHash || '', 'hex');
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

/** Cryptographically secure 6-digit code (crypto.randomInt, not Math.random). */
export function generateOtp(): string {
  return String(crypto.randomInt(0, 10 ** OTP_LENGTH)).padStart(OTP_LENGTH, '0');
}

/** Backwards-compatible alias used by older imports. */
export const generateOtp6 = generateOtp;

export type OtpChannel = 'sms' | 'email';

/** 10-digit Indian mobile from "+91 98765 43210", "09876543210", etc. Returns null if invalid. */
export function normalizeMobile(input: string): string | null {
  const digits = String(input || '').replace(/\D/g, '');
  const ten = digits.length > 10 ? digits.slice(-10) : digits;
  return /^[6-9]\d{9}$/.test(ten) ? ten : null;
}

export function normalizeEmail(input: string): string | null {
  const e = String(input || '').trim().toLowerCase();
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(e) && e.length <= 254 ? e : null;
}

export function normalizeIdentifier(channel: OtpChannel, input: string): string | null {
  return channel === 'sms' ? normalizeMobile(input) : normalizeEmail(input);
}

/** "98•••••210" / "ra•••@gmail.com" for UI confirmation without echoing the full value. */
export function maskIdentifier(channel: OtpChannel, id: string): string {
  if (channel === 'sms') return `+91 ${id.slice(0, 2)}•••••${id.slice(-3)}`;
  const [user, domain] = id.split('@');
  return `${user.slice(0, 2)}•••@${domain}`;
}

/** True only outside production when explicitly allowed: return the code in API responses for testing. */
export function exposeOtpForTesting(): boolean {
  return process.env.NODE_ENV !== 'production' && process.env.EXPOSE_OTP_IN_API === 'true';
}
