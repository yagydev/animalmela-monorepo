import os from "node:os";
import { NextRequest } from 'next/server';
import mongoose from 'mongoose';
import { MongoMemoryServer } from 'mongodb-memory-server';
import { POST } from '../src/app/api/cms/editorial/route';
import { GET } from '../src/app/api/news/route';
import { pastWorkshop, publicContent, workshop } from '../lib/editorial';
import { NewsUpdate } from '../lib/models/CMSModels';

let actor = 'author';
jest.mock('../lib/auth/guard', () => ({
  requireAdmin: async () => ({ ok: true, user: { id: actor } })
}));
jest.mock('../lib/dbConnect', () => ({ __esModule: true, default: async () => mongoose }));
let db: MongoMemoryServer;
beforeAll(async () => {
  db = await MongoMemoryServer.create({ binary: { version: '7.0.24' } });
  await mongoose.connect(db.getUri(), { serverSelectionTimeoutMS: 4000, runtimeAdapters: { os } });
}, 60000);
afterAll(async () => {
  await mongoose.disconnect();
  await db?.stop();
});
const common = {
  title: 'Article',
  slug: 'news-test',
  source: 'https://example.org/report',
  checkedOn: '2025-01-01',
  publishedAt: new Date(Date.now() - 60000).toISOString(),
  expiresAt: new Date(Date.now() + 86400000).toISOString()
};
function send(action: string, revision: number, content?: unknown) {
  return POST(
    new NextRequest('http://localhost/api/cms/editorial', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ action, revision, content, kind: 'news', slug: common.slug })
    })
  );
}
test('review, separation of duties, time window, public projection and rollback', async () => {
  const article = {
    ...common,
    kind: 'news',
    author: { name: 'Writer' },
    excerpt: 'Summary',
    category: 'technology',
    content: 'Body',
    readTime: '1 min'
  };
  expect((await send('save', 0, { ...article, source: '' })).status).toBe(400);
  expect((await send('save', 0, article)).status).toBe(200);
  expect((await send('save', 0, article)).status).toBe(409);
  expect((await send('publish', 1)).status).toBe(409);
  expect((await send('review', 1)).status).toBe(200);
  expect((await send('approve', 2)).status).toBe(403);
  actor = 'reviewer';
  expect((await send('approve', 2)).status).toBe(200);
  expect((await send('publish', 3)).status).toBe(200);
  const res = await GET(new NextRequest('http://localhost/api/news'));
  const json = await res.json();
  expect(json.data.articles).toHaveLength(1);
  expect(json.data.articles[0].source).toBe(article.source);
  expect(json.data.articles[0].audit).toBeUndefined();
  expect(await NewsUpdate.countDocuments(publicContent(new Date(0)))).toBe(0);
  expect(await NewsUpdate.countDocuments(publicContent(new Date(common.expiresAt)))).toBe(0);
  expect((await send('archive', 4)).status).toBe(200);
  expect((await send('save', 5, { ...article, title: 'Second' })).status).toBe(200);
  expect((await send('rollback', 6)).status).toBe(200);
  expect((await NewsUpdate.findOne().orFail()).title).toBe('Article');
  expect(await NewsUpdate.countDocuments(publicContent())).toBe(0);
});
test('workshops close at midnight India time after their final day', () => {
  const w = workshop.parse({
    ...common,
    kind: 'workshop',
    date: '2026-12-12',
    durationDays: 2,
    mode: 'Online',
    registration: 'https://example.org/register',
    price: 0,
    instructor: 'Instructor',
    category: 'Technology',
    description: 'Description'
  });
  expect(pastWorkshop(w, Date.parse('2026-12-13T18:29:59Z'))).toBe(false);
  expect(pastWorkshop(w, Date.parse('2026-12-13T18:30:00Z'))).toBe(true);
});

test('crop drafts require an independent confirmation of agronomist review before publication', async () => {
  const guide = {
    ...common, slug: 'wheat', kind: 'crop', region: 'Punjab', agronomist: 'Test reviewer',
    credentials: 'Test institution', description: 'Overview', climate: 'Soil', varieties: 'Seed',
    sowing: 'Planting', water: 'Irrigation', health: 'Symptoms', harvest: 'Storage', economics: 'Costs',
  };
  function change(action: string, revision: number, content?: unknown, confirmedReview = false) {
    return POST(new NextRequest('http://localhost/api/cms/editorial', {
      method: 'POST', headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ action, revision, content, kind: 'crop', slug: 'wheat', confirmedReview }),
    }));
  }
  actor = 'writer';
  expect((await change('save', 0, { ...guide, credentials: '' })).status).toBe(400);
  expect((await change('save', 0, { ...guide, slug: 'unknown' })).status).toBe(400);
  expect((await change('save', 0, guide)).status).toBe(200);
  expect((await change('review', 1)).status).toBe(200);
  expect((await change('approve', 2, undefined, true)).status).toBe(403);
  actor = 'editor';
  expect((await change('approve', 2)).status).toBe(400);
  expect((await change('approve', 2, undefined, true)).status).toBe(200);
  const guides = mongoose.connection.collection('cropguides');
  expect(await guides.countDocuments(publicContent())).toBe(0);
  expect((await change('publish', 3)).status).toBe(200);
  expect(await guides.countDocuments(publicContent())).toBe(1);
  expect((await change('archive', 4)).status).toBe(200);
  expect(await guides.countDocuments(publicContent())).toBe(0);
});
