import os from 'node:os';
import mongoose from 'mongoose';
import { MongoMemoryServer } from 'mongodb-memory-server';
import { Event } from '../lib/models/CMSModels';
import { command, changeApplication, applications, openMelas } from '../lib/events/exhibitors';

let db: MongoMemoryServer;
beforeAll(async () => {
  db = await MongoMemoryServer.create({ binary: { version: '7.0.24' } });
  await mongoose.connect(db.getUri(), { serverSelectionTimeoutMS: 4000, runtimeAdapters: { os } });
  await Event.collection.insertOne({
    title: 'Test fair',
    slug: 'test-fair',
    status: 'published',
    date: new Date('2099-04-15'),
    verification: { eventStatus: 'confirmed' },
  });
}, 60000);
afterAll(async () => {
  await mongoose.disconnect();
  await db?.stop();
});
const admin = { id: 'admin', isAdmin: true };
const users = ['a', 'b'].map((id) => ({ id, email: id + '@example.org' }));
test('only one exhibitor can hold a stall and cancellation releases it', async () => {
  const [mela] = await openMelas();
  const request = {
    action: 'apply',
    business: 'Farm',
    exhibit: 'Seeds',
    consent: true,
    event: mela.id,
    schedule: mela.schedule,
  };
  expect(command.safeParse({ ...request, consent: false }).success).toBe(false);
  for (const u of users) expect(await changeApplication(command.parse(request), u)).toBe(true);
  expect(await changeApplication(command.parse(request), users[0])).toBe(false);
  const rows = await Promise.all(
    users.map(async (u) => {
      const list = await applications(u.id, false);
      expect(list).toHaveLength(1);
      expect(list[0].contact).toBeUndefined();
      return list[0];
    }),
  );
  expect((await applications(admin.id, true))[0].contact).toBeTruthy();
  const offers = rows.map((r, n) =>
    command.parse({ action: 'offer', id: r.id, stall: n ? 'A-1' : 'a-1', fee: 750, terms: '3m booth' }),
  );
  expect(await changeApplication(offers[0], users[1])).toBe(false);
  const results = await Promise.all(offers.map((c) => changeApplication(c, admin)));
  expect(results.filter(Boolean)).toHaveLength(1);
  const win = results.indexOf(true),
    other = 1 - win;
  const accept = { action: 'accept' as const, id: rows[win].id, fee: 750, stall: 'A-1' };
  expect(await changeApplication(accept, users[other])).toBe(false);
  expect(await changeApplication({ ...accept, fee: 0 }, users[win])).toBe(false);
  expect(await changeApplication(accept, users[win])).toBe(true);
  expect(await changeApplication({ action: 'cancel', id: accept.id }, users[win])).toBe(true);
  expect(await changeApplication(offers[other], admin)).toBe(true);
  await Event.collection.updateOne(
    { slug: 'test-fair' },
    { $set: { 'verification.eventStatus': 'cancelled' } },
  );
  expect(await openMelas()).toEqual([]);
  expect(await changeApplication({ ...accept, id: rows[other].id }, users[other])).toBe(false);
  expect(await changeApplication(command.parse(request), users[win])).toBe(false);
});
