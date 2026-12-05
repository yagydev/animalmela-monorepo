/**
 * One-off migration for the admin-only Verified badge.
 *
 * Before this change sellers could tick "verified" themselves, which stored
 * `specifications.verifiedListing: true`. Those flags were never checked by anyone.
 * This script turns each self-set flag into a *verification request* so an admin
 * reviews it at /admin/livestock, and clears the flag.
 *
 * The public APIs already ignore the old flag (they only trust
 * `verificationStatus: 'verified'`), so running this is for data hygiene and to
 * fill the admin queue — not urgent.
 *
 * Dry run (default):   MONGODB_URI=... node scripts/migrate-verified-badges.js
 * Apply:               MONGODB_URI=... node scripts/migrate-verified-badges.js --apply
 */
const mongoose = require('mongoose');

async function main() {
  const uri = process.env.MONGODB_URI || process.env.DATABASE_URL;
  if (!uri) throw new Error('Set MONGODB_URI');
  const apply = process.argv.includes('--apply');

  await mongoose.connect(uri);
  const col = mongoose.connection.db.collection('marketplacelistings');
  const filter = {
    'specifications.verifiedListing': true,
    verificationStatus: { $ne: 'verified' },
  };
  const count = await col.countDocuments(filter);
  console.log(`${count} listing(s) carry a self-set verified flag.`);

  if (apply && count > 0) {
    const res = await col.updateMany(filter, {
      $set: { verificationStatus: 'requested', 'specifications.verifiedListing': false },
    });
    console.log(`Updated ${res.modifiedCount}; they now wait in the admin verification queue.`);
  } else if (!apply) {
    console.log('Dry run. Re-run with --apply to convert them into verification requests.');
  }

  // Listings with no verificationStatus get the default, so queries stay simple.
  if (apply) {
    const res = await col.updateMany({ verificationStatus: { $exists: false } }, { $set: { verificationStatus: 'none' } });
    console.log(`Backfilled verificationStatus on ${res.modifiedCount} listing(s).`);
  }
  await mongoose.disconnect();
}

main().catch((err) => {
  console.error(err.message || err);
  process.exit(1);
});
