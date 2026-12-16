import RateWindow from '../../models/RateWindow';

export class RateLimitError extends Error {
  statusCode = 429;
  retryAfterSec: number;
  constructor(message: string, retryAfterSec: number) {
    super(message);
    this.retryAfterSec = retryAfterSec;
  }
}

const PER_IDENTIFIER_PER_HOUR = Math.max(1, Number(process.env.OTP_RATE_LIMIT_PER_HOUR || 5));
const PER_IP_PER_HOUR = Math.max(1, Number(process.env.OTP_IP_RATE_LIMIT_PER_HOUR || 30));

function hourWindow(now = new Date()) {
  return now.toISOString().slice(0, 13);
}

function secondsToNextHour(now = new Date()) {
  return 3600 - (now.getUTCMinutes() * 60 + now.getUTCSeconds());
}

/** Atomically increments the counter and throws RateLimitError once `limit` is exceeded. */
export async function hit(key: string, limit: number, message: string) {
  const window = hourWindow();
  const doc = await RateWindow.findOneAndUpdate(
    { key, window },
    { $inc: { count: 1 }, $setOnInsert: { expireAt: new Date(Date.now() + 2 * 3600 * 1000) } },
    { upsert: true, returnDocument: 'after' }
  );
  if (doc.count > limit) {
    throw new RateLimitError(message, secondsToNextHour());
  }
}

/** Limits OTP sends per mobile/email and per client IP (per UTC hour). */
export async function assertOtpSendAllowed(channel: string, identifier: string, ip?: string) {
  await hit(
    `otp:id:${channel}:${identifier}`,
    PER_IDENTIFIER_PER_HOUR,
    'Too many codes requested for this number or email. Try again later.'
  );
  if (ip) {
    await hit(`otp:ip:${ip}`, PER_IP_PER_HOUR, 'Too many requests from your network. Try again later.');
  }
}
