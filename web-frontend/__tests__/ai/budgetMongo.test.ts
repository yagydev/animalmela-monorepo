import { MongoMemoryServer } from 'mongodb-memory-server';
import mongoose from 'mongoose';
import os from 'node:os';

jest.setTimeout(60000);
let server: MongoMemoryServer;

beforeAll(async () => {
  server = await MongoMemoryServer.create({ binary: { version: '7.0.24' } });
  // Connect here the way the other MongoDB tests do; dbConnect() then reuses this connection.
  await mongoose.connect(server.getUri('ai_budget_test'), { serverSelectionTimeoutMS: 4000, runtimeAdapters: { os } } as never);
  (global as unknown as { mongoose: unknown }).mongoose = { conn: mongoose, promise: Promise.resolve(mongoose) } as never;
});
afterAll(async () => {
  await mongoose.disconnect();
  await server?.stop();
});

test('the MongoDB counter never passes its limit, even with parallel requests', async () => {
  const { mongoUsageStore } = await import('../../lib/ai/budget');
  const expires = new Date(Date.now() + 864e5);
  const results = await Promise.all(
    Array.from({ length: 12 }, () => mongoUsageStore.tryIncrement('user:x:2026-12-17', 5, expires)),
  );
  expect(results.filter(Boolean)).toHaveLength(5);
  expect(await mongoUsageStore.get('user:x:2026-12-17')).toEqual({ count: 5, tokens: 0 });
  await mongoUsageStore.add('user:x:2026-12-17', 'tokens', 321);
  expect((await mongoUsageStore.get('user:x:2026-12-17')).tokens).toBe(321);
  const indexes = await mongoose.connection.db!.collection('ai_usage').indexes();
  expect(indexes.some((i) => i.key.expiresAt === 1 && i.expireAfterSeconds === 0)).toBe(true);
});
