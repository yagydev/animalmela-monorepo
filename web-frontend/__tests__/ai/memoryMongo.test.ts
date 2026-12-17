import { MongoMemoryServer } from 'mongodb-memory-server';
import mongoose from 'mongoose';
import os from 'node:os';
import type { Turn } from '../../lib/ai/memory';
import { EMPTY_PROFILE } from '../../lib/ai/profile';

jest.setTimeout(60000);
let server: MongoMemoryServer;
beforeAll(async () => {
  server = await MongoMemoryServer.create({ binary: { version: '7.0.24' } });
  await mongoose.connect(server.getUri('ai_memory_test'), { serverSelectionTimeoutMS: 4000, runtimeAdapters: { os } } as never);
  (global as unknown as { mongoose: unknown }).mongoose = { conn: mongoose, promise: Promise.resolve(mongoose) };
});
afterAll(async () => {
  await mongoose.disconnect();
  await server?.stop();
});

const turn = (requestId: string): Turn => ({
  requestId,
  question: 'When to sow wheat?',
  answer: 'October to December in Punjab.',
  ai: true,
  sources: [{ label: 'Wheat calendar', href: '/crops/wheat' }],
  context: { intent: 'wheat', state: 'PB', city: '', market: false },
  createdAt: new Date(),
});

test('MongoDB memory: owner isolation, ordering, duplicates, expiry indexes, cascading delete, profile versions', async () => {
  const { mongoMemoryStore: s, DuplicateRequest } = await import('../../lib/ai/memory');
  const c = await s.createConversation('alice', 'pa', 'Wheat');
  await s.appendTurn('alice', c.id, turn('a'));
  await s.appendTurn('alice', c.id, { ...turn('b'), createdAt: new Date(Date.now() + 1000) });
  expect((await s.recentTurns('alice', c.id, 10)).map((t) => t.requestId)).toEqual(['a', 'b']);
  expect((await s.recentTurns('alice', c.id, 1)).map((t) => t.requestId)).toEqual(['b']);
  await expect(s.appendTurn('alice', c.id, turn('a'))).rejects.toBeInstanceOf(DuplicateRequest);
  expect(await s.getConversation('bob', c.id)).toBeNull();
  expect(await s.recentTurns('bob', c.id, 10)).toEqual([]);
  expect(await s.deleteConversation('bob', c.id)).toBe(false);
  const db = mongoose.connection.db!;
  const ttl = async (name: string) => (await db.collection(name).indexes()).some((i) => i.key.expiresAt === 1 && i.expireAfterSeconds === 0);
  expect(await ttl('ai_conversations')).toBe(true);
  expect(await ttl('ai_messages')).toBe(true);
  expect(await s.getConversation('alice', c.id, new Date(Date.now() + 31 * 864e5))).toBeNull();
  expect(await s.deleteConversation('alice', c.id)).toBe(true);
  expect(await db.collection('ai_messages').countDocuments({ conversationId: c.id })).toBe(0);

  const fields = { ...EMPTY_PROFILE, state: 'PB' as const, district: 'Ludhiana', crops: ['wheat' as const], landAcres: 5 };
  // Two first saves at once: exactly one wins.
  const first = await Promise.all([s.saveProfile('alice', fields, 0), s.saveProfile('alice', { ...fields, district: 'Patiala' }, 0)]);
  expect(first.filter(Boolean)).toHaveLength(1);
  expect(await s.saveProfile('alice', fields, 0)).toBeNull();
  expect(await s.saveProfile('alice', { ...fields, landAcres: 6 }, 1)).toMatchObject({ landAcres: 6, version: 2 });
  expect(await s.getProfile('bob')).toBeNull();
  expect(await s.deleteProfile('alice')).toBe(true);
  expect(await s.getProfile('alice')).toBeNull();
});
