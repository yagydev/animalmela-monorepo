import os from 'node:os';
import mongoose from 'mongoose';
import { MongoMemoryServer } from 'mongodb-memory-server';
import { benchmark, indiaDay, marketRows } from '../../lib/mandi';
import { history, listWatches, recordReports, refreshWatches, seriesId, setWatch, windowStart } from '../../lib/mandiStore';
import { GET as refresh } from '../../src/app/api/mandi/refresh/route';
import { NextRequest } from 'next/server';

jest.mock('../../lib/dbConnect', () => ({ __esModule: true, default: async () => mongoose }));
let db: MongoMemoryServer;
beforeAll(async () => {
  db = await MongoMemoryServer.create({ binary: { version: '7.0.24' } });
  await mongoose.connect(db.getUri(), { serverSelectionTimeoutMS: 4000, runtimeAdapters: { os } });
}, 60000);
afterAll(async () => { await mongoose.disconnect(); await db?.stop(); });
const today = indiaDay();
const base = {
  commodity: 'Wheat', state: 'Uttar Pradesh', district: 'Mathura', market: 'Mathura', grade: 'FAQ',
  variety: 'Local', min_price: 2000, modal_price: 2300, max_price: 3000,
  arrival_date: today.split('-').reverse().join('/')
};
const report = marketRows([base], today)[0];
const series = seriesId(report);

test('season references only match supported commodities, including explicit grades', () => {
  expect(benchmark(' wheat ')).toBe(2585);
  expect(benchmark('Paddy')).toBeUndefined();
  expect(benchmark('Paddy (Grade A)')).toBe(2461);
  expect(benchmark('Cotton')).toBeUndefined();
  expect(indiaDay(Date.parse('2026-01-01T18:30:00Z'))).toBe('2026-01-02');
  expect(windowStart('2026-01-02', 7)).toBe('2025-12-27');
});

test('daily history separates varieties and grades and keeps gaps and corrections', async () => {
  const old = windowStart(today, 8);
  await recordReports([report, { ...report, date: old }, { ...report, grade: 'Other' },
    { ...report, variety: 'Hybrid' }, { ...report, date: windowStart(today, 366) }]);
  await recordReports([{ ...report, modal_price: 2320 }]);
  expect((await history(series, 7)).map(p => p.modal_price)).toEqual([2320]);
  expect((await history(series, 365)).map(p => p.date)).toEqual([old, today]);
});

test('one refresh serves both subscribers and only same-day threshold matches are saved', async () => {
  await recordReports([report]);
  expect(await setWatch('alice', 'unknown', 2400)).toBe(false);
  await setWatch('alice', series, 2400);
  await setWatch('bob', series, 2600);
  await recordReports([{ ...report, date: windowStart(today, 2), modal_price: 2900 }]);
  expect((await listWatches('alice'))[0].hit).toBeUndefined();
  const original = process.env.DATA_GOV_IN_API_KEY;
  process.env.DATA_GOV_IN_API_KEY = 'test-only';
  const mock = jest.spyOn(global, 'fetch').mockResolvedValue(Response.json({
    records: [{ ...base, modal_price: 2400 }]
  }));
  try {
    expect(await refreshWatches()).toEqual({ attempted: 1, failed: 0 });
    expect(mock).toHaveBeenCalledTimes(1);
    expect((await listWatches('alice'))[0].hit).toEqual({ date: today, price: 2400 });
    expect((await listWatches('bob'))[0].hit).toBeUndefined();
    await setWatch('alice', series, null);
    expect(await listWatches('alice')).toEqual([]);
    expect(await listWatches('bob')).toHaveLength(1);
  } finally {
    mock.mockRestore();
    if (original === undefined) delete process.env.DATA_GOV_IN_API_KEY;
    else process.env.DATA_GOV_IN_API_KEY = original;
  }
});

test('refresh rejects unauthenticated requests', async () => {
  expect((await refresh(new NextRequest('http://localhost/api/mandi/refresh'))).status).toBe(401);
});
