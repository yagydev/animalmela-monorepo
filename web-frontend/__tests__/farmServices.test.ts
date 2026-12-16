import os from 'node:os';
import mongoose from 'mongoose';
import { MongoMemoryServer } from 'mongodb-memory-server';
import { forecast, notices } from '../lib/forecast';
import { shortlist, needs } from '../lib/schemes/finder';
import { getSchemeGuide } from '../lib/schemes/schemeGuides';
import { applyRental, available, myRentals, rentalDays } from '../lib/rentals';
import { indiaDay } from '../lib/mandi';
import MarketplaceListing from '../lib/models/MarketplaceListing';

test('scheme finder limits recommendations to the stated role and goal', () => {
  expect(shortlist('insurance', 'tenant').map((g) => g.slug)).toEqual(['pmfby']);
  expect(shortlist('income', 'tenant')).toEqual([]);
  for (const slug of Object.values(needs).flat()) expect(getSchemeGuide(slug)).toBeDefined();
});
test('forecast uses IST, deduplicates, rejects stale points and handles absent rain', () => {
  const time = Date.parse('2026-12-16T19:00:00Z');
  const point = {
    dt: time / 1000,
    main: { temp: 40, humidity: 50 },
    wind: { speed: 10 },
    pop: 0.65,
    weather: [{ description: 'Cloudy' }],
  };
  const slots = forecast([point, point, { ...point, dt: point.dt - 100 }], time);
  expect(slots).toHaveLength(1);
  expect(slots[0]).toMatchObject({ day: '2026-12-17', wind: 36, rain: 0, probability: 65 });
  expect(notices(slots, 60, 35, 40)).toHaveLength(3);
  expect(notices(slots, 70, 40, 41)).toHaveLength(0);
});
test('rental dates are bounded and inclusive', () => {
  expect(rentalDays('2027-02-29', '2027-03-01', '2027-02-01')).toEqual([]);
  expect(rentalDays('2027-01-01', '2027-01-31', '2027-01-01')).toEqual([]);
  expect(rentalDays('2027-01-01', '2027-01-01', '2027-01-01')).toHaveLength(1);
});

describe('machinery rentals', () => {
  let db: MongoMemoryServer;
  beforeAll(async () => {
    db = await MongoMemoryServer.create({ binary: { version: '7.0.24' } });
    await mongoose.connect(db.getUri(), { serverSelectionTimeoutMS: 4000, runtimeAdapters: { os } });
  }, 60000);
  afterAll(async () => {
    await mongoose.disconnect();
    await db?.stop();
  });
  test('two overlapping confirmations cannot win, cancellations release dates and contacts stay private', async () => {
    const from = indiaDay(),
      until = indiaDay(Date.now() + 86400000);
    const listing = await MarketplaceListing.collection.insertOne({
      name: 'Test tractor',
      location: 'Test location',
      status: 'approved',
      category: 'equipment',
      sellerId: 'owner',
      specifications: {
        rental: {
          from,
          until,
          dailyRate: 500,
          radius: 10,
          operator: 'Included',
          fuel: 'Not included',
          terms: 'Test terms',
        },
      },
    });
    const request = {
      action: 'request',
      id: String(listing.insertedId),
      from,
      until,
      consent: true,
    } as const;
    expect(await applyRental(request, 'owner', 'ownerContact')).toBe(false);
    expect(await available('tractor', '', from, until)).toHaveLength(1);
    const users = ['first', 'second'];
    const bids = await Promise.all(
      users.map(async (user, i) => {
        await applyRental({ ...request, until: i ? from : until }, user, user + 'Contact');
        const booking = (await myRentals(user))[0];
        const quote = { action: 'quote', id: booking.id, amount: 1000, consent: true } as const;
        expect(await applyRental(quote, 'stranger', 'test')).toBe(false);
        expect(await applyRental(quote, 'owner', 'ownerContact')).toBe(true);
        expect((await myRentals(user))[0].contact).toBeUndefined();
        return { action: 'confirm', id: booking.id, amount: 1000 } as const;
      }),
    );
    const results = await Promise.all(bids.map((bid, i) => applyRental(bid, users[i], '')));
    expect(results.filter(Boolean)).toHaveLength(1);
    const winner = results.indexOf(true),
      loser = 1 - winner;
    expect((await myRentals(users[winner]))[0].contact).toBe('ownerContact');
    expect(await myRentals('stranger')).toEqual([]);
    expect(await available('tractor', '', from, until)).toHaveLength(0);
    expect(await applyRental({ action: 'cancel', id: bids[winner].id }, users[winner], '')).toBe(true);
    expect(await applyRental(bids[loser], users[loser], '')).toBe(true);
    if (loser === 0) {
      await applyRental({ action: 'cancel', id: bids[0].id }, 'owner', '');
      await applyRental({ ...request, until: from }, 'third', 'thirdContact');
      const id = (await myRentals('third'))[0].id;
      await applyRental({ action: 'quote', id, amount: 500, consent: true }, 'owner', 'ownerContact');
      await applyRental({ action: 'confirm', id, amount: 500 }, 'third', '');
    }
    const user = loser === 0 ? 'third' : 'second';
    const id = (await myRentals(user))[0].id;
    expect(await applyRental({ action: 'complete', id }, user, '')).toBe(true);
    const feedback = { action: 'feedback', id, rating: 4, comment: 'Good' } as const;
    expect(await applyRental(feedback, user, '')).toBe(true);
    expect(await applyRental(feedback, user, '')).toBe(false);
  });
});
