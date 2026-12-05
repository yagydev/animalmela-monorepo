import mongoose from 'mongoose';

/**
 * One OTP challenge per (channel, identifier) while pending.
 *
 * Lifecycle: pending -> verified -> consumed
 *            pending -> locked (too many wrong attempts)
 *
 * - The OTP itself is never stored, only an HMAC (`codeHash`).
 * - `expiresAt` bounds when the code can be entered (5 min).
 * - `purgeAt` is a TTL index so Mongo deletes the document later; a verified
 *   challenge must outlive the code so a new user can finish sign-up with the
 *   signup token (15 min).
 */
const otpChallengeSchema = new mongoose.Schema(
  {
    channel: { type: String, enum: ['sms', 'email'], required: true },
    identifier: { type: String, required: true }, // 10-digit mobile or lower-cased email
    codeHash: { type: String, required: true, select: false },
    status: {
      type: String,
      enum: ['pending', 'verified', 'consumed', 'locked'],
      default: 'pending',
      index: true,
    },
    attempts: { type: Number, default: 0 },
    maxAttempts: { type: Number, default: 5 },
    sendCount: { type: Number, default: 1 },
    lastSentAt: { type: Date, default: Date.now },
    expiresAt: { type: Date, required: true },
    verifiedAt: { type: Date },
    consumedAt: { type: Date },
    provider: { type: String },
    ip: { type: String },
    purgeAt: { type: Date, required: true },
  },
  { timestamps: true }
);

otpChallengeSchema.index({ channel: 1, identifier: 1, status: 1 });
otpChallengeSchema.index({ purgeAt: 1 }, { expireAfterSeconds: 0 });

export default mongoose.models.OtpChallenge || mongoose.model('OtpChallenge', otpChallengeSchema);
