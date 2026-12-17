import { MongoMemoryServer } from 'mongodb-memory-server';
import mongoose from 'mongoose';
import os from 'node:os';
import { buildCorpus, calendarDocs, schemeDocs } from '../../lib/ai/knowledge/corpus';

jest.setTimeout(60000);
let server: MongoMemoryServer;
beforeAll(async () => {
  server = await MongoMemoryServer.create({ binary: { version: '7.0.24' } });
  await mongoose.connect(server.getUri('ai_knowledge_test'), { serverSelectionTimeoutMS: 4000, runtimeAdapters: { os } } as never);
  (global as unknown as { mongoose: unknown }).mongoose = { conn: mongoose, promise: Promise.resolve(mongoose) };
});
afterAll(async () => {
  await mongoose.disconnect();
  await server?.stop();
});

test('MongoDB store: versioned publish, shared chunks, stored embeddings and rollback', async () => {
  const { mongoKnowledgeStore: store } = await import('../../lib/ai/knowledge/store');
  const now = new Date('2026-12-17');
  const v1 = buildCorpus([...schemeDocs(now), ...calendarDocs()]);
  const v2 = buildCorpus(calendarDocs());
  expect(await store.active()).toBeNull();

  const vectors = new Map([[v1.chunks[0].chunkId, [0.1, 0.2]]]);
  await store.publish(v1, vectors, true);
  expect(await store.active()).toMatchObject({ version: v1.version, embedded: true });
  expect(await store.missingVectors(v1.chunks.slice(0, 2).map((c) => c.chunkId))).toEqual([v1.chunks[1].chunkId]);
  expect(await store.vectorsOf([v1.chunks[0].chunkId])).toEqual(vectors);

  await store.publish(v2, new Map(), false);
  expect(await store.active()).toMatchObject({ version: v2.version, previous: v1.version });
  // Calendar chunks are in both versions, stored once.
  const db = mongoose.connection.db!;
  const shared = await db.collection('ai_knowledge_chunks').findOne({ _id: v2.chunks[0].chunkId as never });
  expect(shared!.versions).toEqual([v1.version, v2.version]);
  expect(await db.collection('ai_knowledge_chunks').countDocuments()).toBe(v1.chunks.length);
  const source = await db.collection('ai_knowledge_sources').findOne({ docId: 'calendar:wheat' });
  expect(source).toMatchObject({ edition: '2024–25', rights: expect.stringMatching(/Government of India/) });
  expect(source!.sections).toBeUndefined();

  expect(await store.rollback()).toMatchObject({ version: v1.version, previous: v2.version });
  expect((await store.active())!.version).toBe(v1.version);
});
