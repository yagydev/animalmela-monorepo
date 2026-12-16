import jwt from 'jsonwebtoken';
import mongoose from 'mongoose';
import OtpChallenge from '../../models/OtpChallenge';
import { sendOtpEmail } from './email';
import {
  OTP_MAX_ATTEMPTS,
  OTP_MAX_SENDS_PER_CHALLENGE,
  OTP_RESEND_COOLDOWN_SEC,
  OTP_TTL_SEC,
  SIGNUP_TOKEN_TTL_SEC,
  exposeOtpForTesting,
  generateOtp,
  hashOtp,
  maskIdentifier,
  otpMatches,
  type OtpChannel,
} from './otp';
import { RateLimitError, assertOtpSendAllowed } from './rateLimitOtp';
import { sendOtpSms } from './sms';

export class OtpError extends Error {
  statusCode: number;
  code: string;
  constructor(code: string, message: string, statusCode = 400) {
    super(message);
    this.code = code;
    this.statusCode = statusCode;
  }
}

export type OtpRequestResult = {
  challengeId: string;
  channel: OtpChannel;
  sentTo: string;
  expiresInSec: number;
  resendInSec: number;
  /** Only when EXPOSE_OTP_IN_API=true outside production (local testing / e2e). */
  devCode?: string;
};

async function deliver(channel: OtpChannel, identifier: string, code: string) {
  return channel === 'sms' ? sendOtpSms(identifier, code) : sendOtpEmail(identifier, code);
}

/**
 * Create (or re-send) the pending challenge for a mobile/email.
 * Response is the same whether or not an account exists, so it cannot be
 * used to discover which numbers/emails are registered.
 */
export async function requestOtp(
  channel: OtpChannel,
  identifier: string,
  meta: { ip?: string } = {}
): Promise<OtpRequestResult> {
  const now = Date.now();
  const existing = await OtpChallenge.findOne({ channel, identifier, status: 'pending' }).sort({ createdAt: -1 });

  if (existing) {
    const sinceLast = (now - existing.lastSentAt.getTime()) / 1000;
    if (sinceLast < OTP_RESEND_COOLDOWN_SEC) {
      throw new RateLimitError(
        `Please wait ${Math.ceil(OTP_RESEND_COOLDOWN_SEC - sinceLast)}s before requesting another code.`,
        Math.ceil(OTP_RESEND_COOLDOWN_SEC - sinceLast)
      );
    }
    if (existing.sendCount >= OTP_MAX_SENDS_PER_CHALLENGE) {
      existing.status = 'locked';
      await existing.save();
    }
  }

  await assertOtpSendAllowed(channel, identifier, meta.ip);

  const code = generateOtp();
  const codeHash = hashOtp(channel, identifier, code);
  const expiresAt = new Date(now + OTP_TTL_SEC * 1000);
  const purgeAt = new Date(now + (OTP_TTL_SEC + SIGNUP_TOKEN_TTL_SEC + 600) * 1000);

  let challenge;
  if (existing && existing.status === 'pending') {
    // Resend: new code, fresh attempts, same challenge id.
    existing.set({ codeHash, expiresAt, purgeAt, attempts: 0, lastSentAt: new Date(now), ip: meta.ip });
    existing.sendCount += 1;
    challenge = existing;
  } else {
    challenge = new OtpChallenge({
      channel,
      identifier,
      codeHash,
      expiresAt,
      purgeAt,
      maxAttempts: OTP_MAX_ATTEMPTS,
      ip: meta.ip,
    });
  }

  const { provider } = await deliver(channel, identifier, code);
  challenge.provider = provider;
  await challenge.save();

  return {
    challengeId: String(challenge._id),
    channel,
    sentTo: maskIdentifier(channel, identifier),
    expiresInSec: OTP_TTL_SEC,
    resendInSec: OTP_RESEND_COOLDOWN_SEC,
    ...(exposeOtpForTesting() ? { devCode: code } : {}),
  };
}

export type VerifiedChallenge = { challengeId: string; channel: OtpChannel; identifier: string };

/**
 * Check a submitted code. Look up by challengeId (web) or by channel+identifier
 * (legacy mobile clients that only send { mobile, otp }).
 * On success the challenge moves pending -> verified exactly once.
 */
export async function verifyOtp(input: {
  code: string;
  challengeId?: string;
  channel?: OtpChannel;
  identifier?: string;
}): Promise<VerifiedChallenge> {
  const filter: Record<string, unknown> = { status: 'pending' };
  if (input.challengeId) {
    if (!mongoose.isValidObjectId(input.challengeId)) {
      throw new OtpError('OTP_NOT_FOUND', 'This code has expired. Request a new one.');
    }
    filter._id = input.challengeId;
  } else if (input.channel && input.identifier) {
    filter.channel = input.channel;
    filter.identifier = input.identifier;
  } else {
    throw new OtpError('OTP_NOT_FOUND', 'Request a code first.');
  }

  // Count the attempt atomically before comparing, so parallel guesses cannot exceed the limit.
  const challenge = await OtpChallenge.findOneAndUpdate(
    { ...filter, attempts: { $lt: OTP_MAX_ATTEMPTS } },
    { $inc: { attempts: 1 } },
    { returnDocument: 'after', sort: { createdAt: -1 } }
  ).select('+codeHash');

  if (!challenge) {
    const stale = await OtpChallenge.findOne(filter).sort({ createdAt: -1 });
    if (stale) {
      stale.status = 'locked';
      await stale.save();
      throw new OtpError('OTP_LOCKED', 'Too many wrong attempts. Request a new code.', 429);
    }
    throw new OtpError('OTP_NOT_FOUND', 'This code has expired. Request a new one.');
  }

  if (challenge.expiresAt.getTime() < Date.now()) {
    throw new OtpError('OTP_EXPIRED', 'This code has expired. Request a new one.');
  }

  if (!otpMatches(challenge.channel, challenge.identifier, input.code, challenge.codeHash)) {
    const left = OTP_MAX_ATTEMPTS - challenge.attempts;
    if (left <= 0) {
      challenge.status = 'locked';
      await challenge.save();
      throw new OtpError('OTP_LOCKED', 'Too many wrong attempts. Request a new code.', 429);
    }
    throw new OtpError('OTP_INVALID', `Incorrect code. ${left} attempt${left === 1 ? '' : 's'} left.`);
  }

  const won = await OtpChallenge.findOneAndUpdate(
    { _id: challenge._id, status: 'pending' },
    { $set: { status: 'verified', verifiedAt: new Date() } },
    { returnDocument: 'after' }
  );
  if (!won) throw new OtpError('OTP_NOT_FOUND', 'This code was already used. Request a new one.');

  return { challengeId: String(won._id), channel: won.channel, identifier: won.identifier };
}

/** Mark a verified challenge as used (login done or account created). Single use. */
export async function consumeChallenge(challengeId: string): Promise<VerifiedChallenge> {
  const c = await OtpChallenge.findOneAndUpdate(
    { _id: challengeId, status: 'verified' },
    { $set: { status: 'consumed', consumedAt: new Date() } },
    { returnDocument: 'after' }
  );
  if (!c) throw new OtpError('SIGNUP_EXPIRED', 'Verification expired. Please verify again.', 401);
  return { challengeId: String(c._id), channel: c.channel, identifier: c.identifier };
}

function signupSecret() {
  const s = process.env.JWT_SECRET?.trim() || process.env.JWT_ACCESS_SECRET?.trim();
  if (!s) throw new Error('JWT_SECRET environment variable is not set');
  return `${s}_signup`;
}

/** Short-lived proof that the caller owns the identifier; used to finish sign-up. */
export function signSignupToken(v: VerifiedChallenge): string {
  return jwt.sign({ typ: 'signup', sub: v.challengeId, ch: v.channel, id: v.identifier }, signupSecret(), {
    expiresIn: SIGNUP_TOKEN_TTL_SEC,
  });
}

export function readSignupToken(token: string): VerifiedChallenge {
  try {
    const p = jwt.verify(token, signupSecret()) as { typ?: string; sub: string; ch: OtpChannel; id: string };
    if (p.typ !== 'signup') throw new Error('wrong type');
    return { challengeId: p.sub, channel: p.ch, identifier: p.id };
  } catch {
    throw new OtpError('SIGNUP_EXPIRED', 'Verification expired. Please verify again.', 401);
  }
}
