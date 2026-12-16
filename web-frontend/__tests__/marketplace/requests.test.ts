import os from "node:os";
import mongoose from 'mongoose';
import { MongoMemoryServer } from 'mongodb-memory-server';
import { applyRequest, command, deadline, Requests, visible } from '../../lib/marketplace/requests';

const post = {
  action: 'post',
  crop: 'गेहूँ',
  grade: 'A',
  location: 'Mathura',
  quantity: 5,
  unit: 'quintal',
  budget: 2300,
  deadline: new Date(Date.now() + 86400000).toISOString().slice(0, 10),
  consent: true
} as const;

test('checks consent, amount, dates and IST cutoff', () => {
  expect(command.safeParse(post).success).toBe(true);
  for (const value of [{ consent: false }, { budget: 0 }, { location: '9999999999' }, { quantity: -1 }])
    expect(command.safeParse({ ...post, ...value }).success).toBe(false);
  const now = new Date('2026-02-28T18:29:59Z');
  expect(deadline('2026-02-28', now)?.toISOString()).toBe('2026-02-28T18:29:59.999Z');
  for (const date of ['2026-02-27', '2026-02-30', '2027-02-28']) expect(deadline(date, now)).toBeNull();
});

describe('request lifecycle', () => {
  let db: MongoMemoryServer;
  beforeAll(async () => {
    db = await MongoMemoryServer.create({ binary: { version: '7.0.24' } });
    await mongoose.connect(db.getUri(), { serverSelectionTimeoutMS: 4000, runtimeAdapters: { os } });
  }, 60000);
  afterAll(async () => {
    await mongoose.disconnect();
    await db?.stop();
  });
  test('prevents self bidding, duplicate bids, disclosure, stale acceptance and double selection', async () => {
    await applyRequest(post, 'buyer', 'buyerContact');
    const id = String((await Requests.findOne().orFail())._id);
    const quote = { action: 'quote', id, amount: 2250, consent: true } as const;
    expect(await applyRequest(quote, 'buyer', 'buyerContact')).toBe(false);
    expect(await applyRequest(quote, 'seller', 'sellerContact')).toBe(true);
    expect(await applyRequest(quote, 'seller', 'sellerContact')).toBe(false);
    await applyRequest(quote, 'other', 'otherContact');
    const row = await Requests.findById(id)
      .lean()
      .orFail();
    expect(visible(row, 'stranger').offers).toHaveLength(0);
    expect(visible(row, 'seller').offers).toHaveLength(1);
    expect(JSON.stringify(visible(row, 'buyer'))).not.toContain('Contact');
    const offer = row.offers[0].key;
    const counter = { action: 'counter', id, offer, amount: 2100 } as const;
    expect(await applyRequest(counter, 'other', '')).toBe(false);
    expect(await applyRequest(counter, 'buyer', '')).toBe(true);
    const accept = { ...counter, action: 'accept' } as const;
    expect(await applyRequest({ ...accept, amount: 2250 }, 'buyer', '')).toBe(false);
    expect(await applyRequest(accept, 'other', '')).toBe(false);
    expect(await applyRequest(accept, 'seller', '')).toBe(true);
    expect(await applyRequest({ ...accept, offer: row.offers[1].key, amount: 2250 }, 'buyer', '')).toBe(
      false
    );
    const closed = await Requests.findById(id)
      .lean()
      .orFail();
    expect(visible(closed, 'buyer').offers[0].contact).toBe('sellerContact');
    expect(visible(closed, 'seller').offers[0].contact).toBe('buyerContact');
    expect(JSON.stringify(visible(closed, 'other'))).not.toContain('Contact');
  });
});

import { activeListing, listingExpiry, parseListingInput } from '../../lib/marketplace/listingInput';

test('produce specifications respect available quantity and moisture range', () => {
  const parse = (moisture: string, minimumOrder: string) => parseListingInput({
    quantity: 10, specifications: { moisture, minimumOrder }
  }, { partial: true });
  expect(parse('12.5', '5').ok).toBe(true);
  expect(parse('101', '5').ok).toBe(false);
  expect(parse('5', '11').ok).toBe(false);
  expect(parse('abc', '1').ok).toBe(false);
  expect(listingExpiry('product')!.getTime()).toBeGreaterThan(Date.now());
  expect(activeListing().status).toBe('approved');
});
