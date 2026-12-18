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
