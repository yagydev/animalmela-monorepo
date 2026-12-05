/**
 * One-time migration for OTP auth (email-only accounts have no mobile).
 *
 *   MONGODB_URI="mongodb+srv://..." node scripts/migrate-auth-indexes.mjs
 *
 * 1. Replaces the old unique `mobile_1` index (which allows only one user without a mobile)
 *    with a partial unique index that only applies when mobile is a string.
 * 2. Creates indexes for the new collections (otpchallenges, ratewindows) incl. TTL cleanup.
 * Safe to re-run.
 */
import mongoose from 'mongoose';

const uri = process.env.MONGODB_URI || process.env.DATABASE_URL;
if (!uri?.startsWith('mongodb')) {
  console.error('Set MONGODB_URI (mongodb:// or mongodb+srv://)');
  process.exit(1);
}

await mongoose.connect(uri);
const db = mongoose.connection.db;
const users = db.collection('users');

const existing = await users.indexes();
const old = existing.find((i) => i.name === 'mobile_1');
if (old) {
  await users.dropIndex('mobile_1');
  console.log('dropped users.mobile_1');
}
// Users saved with mobile: null/"" would block the partial index? No — partial applies to strings only,
// but empty strings would collide, so clear them.
const cleared = await users.updateMany({ mobile: { $in: [null, ''] } }, { $unset: { mobile: '' } });
if (cleared.modifiedCount) console.log(`unset empty mobile on ${cleared.modifiedCount} users`);

await users.createIndex(
  { mobile: 1 },
  { unique: true, partialFilterExpression: { mobile: { $type: 'string' } }, name: 'mobile_unique_partial' }
);
await users.updateMany({ tokenVersion: { $exists: false } }, { $set: { tokenVersion: 0 } });
// Existing OTP-verified accounts were verified by mobile.
await users.updateMany({ isVerified: true, mobile: { $type: 'string' }, mobileVerified: { $exists: false } }, { $set: { mobileVerified: true } });

const otp = db.collection('otpchallenges');
await otp.createIndex({ channel: 1, identifier: 1, status: 1 });
await otp.createIndex({ status: 1 });
await otp.createIndex({ purgeAt: 1 }, { expireAfterSeconds: 0 });

const rw = db.collection('ratewindows');
await rw.createIndex({ key: 1, window: 1 }, { unique: true });
await rw.createIndex({ expireAt: 1 }, { expireAfterSeconds: 0 });

console.log('auth indexes ready');
await mongoose.disconnect();
