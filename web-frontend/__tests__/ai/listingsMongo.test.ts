import { MongoMemoryServer } from 'mongodb-memory-server';
import mongoose from 'mongoose';
import os from 'node:os';

jest.setTimeout(60000);
let server: MongoMemoryServer;
beforeAll(async () => {
  server = await MongoMemoryServer.create({ binary: { version: '7.0.24' } });
  await mongoose.connect(server.getUri('ai_listings_test'), { serverSelectionTimeoutMS: 4000, runtimeAdapters: { os } } as never);
  (global as unknown as { mongoose: unknown }).mongoose = { conn: mongoose, promise: Promise.resolve(mongoose) };
});
afterAll(async () => {
  await mongoose.disconnect();
  await server?.stop();
});

// SYNTHETIC TEST FIXTURES, not real listings.
const base = {
  description: 'SYNTHETIC TEST FIXTURE',
  category: 'product',
  condition: 'new',
  images: ['/images/placeholder.jpg'],
  location: 'Ludhiana, Punjab',
  sellerId: 'seller-1',
  sellerPhone: '9999999999',
  tags: ['wheat', 'seed'],
};

test('MongoDB listings: only approved, unexpired listings, filters applied, no seller phone, paid boost marked', async () => {
  const { default: MarketplaceListing } = await import('../../lib/models/MarketplaceListing');
  const { mongoListingSource } = await import('../../lib/ai/listingStore');
  const day = 864e5;
  await MarketplaceListing.create([
    { ...base, name: 'Approved wheat seed', price: 450, unit: 'kg', status: 'approved', expiresAt: new Date(Date.now() + day) },
    { ...base, name: 'Boosted wheat seed', price: 480, status: 'approved', boostedUntil: new Date(Date.now() + day) },
    { ...base, name: 'Pending wheat seed', price: 400, status: 'pending' },
    { ...base, name: 'Sold wheat seed', price: 400, status: 'sold' },
    { ...base, name: 'Rejected wheat seed', price: 400, status: 'rejected' },
    { ...base, name: 'Expired wheat seed', price: 400, status: 'approved', expiresAt: new Date(Date.now() - day) },
    { ...base, name: 'Expensive wheat seed', price: 900, status: 'approved' },
    { ...base, name: 'Karnal wheat seed', price: 450, status: 'approved', location: 'Karnal, Haryana' },
    { ...base, name: 'Seed drill', price: 40000, status: 'approved', category: 'equipment' },
  ]);
  const names = async (f: Parameters<typeof mongoListingSource>[0]) => (await mongoListingSource(f)).map((r) => r.name).sort();
  expect(await names({ category: 'product', maxPrice: 500, location: 'Ludhiana' })).toEqual(['Approved wheat seed', 'Boosted wheat seed']);
  expect(await names({ category: 'equipment' })).toEqual(['Seed drill']);
  const rows = await mongoListingSource({});
  expect(rows.map((r) => r.name)).not.toEqual(expect.arrayContaining(['Pending wheat seed']));
  expect(rows.some((r) => /Pending|Sold|Rejected|Expired/.test(r.name))).toBe(false);
  expect(JSON.stringify(rows)).not.toMatch(/9999999999/);
  expect(rows.find((r) => r.name === 'Boosted wheat seed')?.sponsored).toBe(true);
  expect(rows.find((r) => r.name === 'Approved wheat seed')).toMatchObject({ sponsored: false, price: 450, unit: 'kg', quantity: null });
});

test('MongoDB rentals: only approved equipment with valid terms whose offered dates have not ended', async () => {
  const { default: MarketplaceListing } = await import('../../lib/models/MarketplaceListing');
  const { mongoRentalSource } = await import('../../lib/ai/listingStore');
  const { indiaToday } = await import('../../lib/ai/rentals');
  const day = (n: number) => indiaToday(new Date(Date.now() + n * 864e5));
  const rental = (from: number, until: number) => ({
    dailyRate: 2500, radius: 20, operator: 'Included', fuel: 'Not included', from: day(from), until: day(until), terms: 'Minimum two days.',
  });
  const machine = { ...base, category: 'equipment', tags: ['tractor'], price: 500000 };
  await MarketplaceListing.create([
    { ...machine, name: 'Rental tractor', status: 'approved', specifications: { rental: rental(-5, 30) } },
    { ...machine, name: 'Ended rental tractor', status: 'approved', specifications: { rental: rental(-30, -1) } },
    { ...machine, name: 'Pending rental tractor', status: 'pending', specifications: { rental: rental(-5, 30) } },
    { ...machine, name: 'Bad terms tractor', status: 'approved', specifications: { rental: { dailyRate: -1, until: day(30) } } },
    { ...machine, name: 'Karnal rental tractor', status: 'approved', location: 'Karnal, Haryana', specifications: { rental: rental(0, 30) } },
  ]);
  const rows = await mongoRentalSource({ location: 'Ludhiana', today: day(0) });
  expect(rows.map((r) => r.name)).toEqual(['Rental tractor']);
  expect(rows[0]).toMatchObject({ dailyRate: 2500, operator: 'Included', fuel: 'Not included', radius: 20 });
  expect(JSON.stringify(rows)).not.toMatch(/9999999999/);
});

test('MongoDB own listings: only the caller’s listings, any status, no contact details', async () => {
  const { default: MarketplaceListing } = await import('../../lib/models/MarketplaceListing');
  const { mongoOwnListingSource } = await import('../../lib/ai/listingStore');
  await MarketplaceListing.create([
    { ...base, name: 'Owner pending goat', price: 9000, status: 'pending', sellerId: 'owner-7' },
    { ...base, name: 'Owner rejected cow', price: 50000, status: 'rejected', sellerId: 'owner-7', moderationNote: 'Blurry photos.' },
    { ...base, name: 'Someone else cow', price: 50000, status: 'approved', sellerId: 'owner-8' },
  ]);
  const rows = await mongoOwnListingSource('owner-7');
  expect(rows.map((r) => r.name).sort()).toEqual(['Owner pending goat', 'Owner rejected cow']);
  expect(rows.find((r) => r.name === 'Owner rejected cow')).toMatchObject({ status: 'rejected', note: 'Blurry photos.' });
  expect(JSON.stringify(rows)).not.toMatch(/9999999999|sellerId/);
  expect(await mongoOwnListingSource('')).toEqual([]);
});
