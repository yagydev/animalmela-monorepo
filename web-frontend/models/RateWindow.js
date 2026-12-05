import mongoose from 'mongoose';

/**
 * Fixed-window counters for rate limiting (e.g. "otp:id:sms:98xxxxxx10" per UTC hour).
 * Incremented atomically with an upsert; Mongo TTL removes old windows.
 */
const rateWindowSchema = new mongoose.Schema({
  key: { type: String, required: true },
  window: { type: String, required: true }, // e.g. 2026-12-05T12 (UTC hour bucket)
  count: { type: Number, default: 0 },
  expireAt: { type: Date, required: true },
});

rateWindowSchema.index({ key: 1, window: 1 }, { unique: true });
rateWindowSchema.index({ expireAt: 1 }, { expireAfterSeconds: 0 });

export default mongoose.models.RateWindow || mongoose.model('RateWindow', rateWindowSchema);
