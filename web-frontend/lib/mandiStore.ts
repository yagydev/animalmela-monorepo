import { createHash } from 'node:crypto';
import mongoose from 'mongoose';
import dbConnect from './dbConnect';
import { getPrices, indiaDay, type Report } from './mandi';

type Observation = Report & { _id: string; series: string; fetchedAt: Date; removeAt: Date };
type Watch = Pick<Report, 'commodity'|'market'|'state'|'district'|'variety'|'grade'> & {
  _id: string; user: string; series: string; target: number; checkedAt: Date; lastAttempt?: Date; failed?: boolean;
  hit?: { date: string; price: number };
};
export function seriesId(r: Report) {
  const identity = [r.state, r.district, r.market, r.commodity, r.variety, r.grade || ''];
  return createHash('sha256').update(JSON.stringify(identity.map(x => x.toLowerCase()))).digest('hex');
}

export function windowStart(today: string, days: number) {
  return new Date(Date.parse(today) - (days - 1) * 86400000).toISOString().slice(0, 10);
}
const observations = () => mongoose.connection.db!.collection<Observation>('mandi_observations');
const watches = () => mongoose.connection.db!.collection<Watch>('mandi_watches');

let indexes: Promise<unknown> | undefined;
async function ready() {
  await dbConnect();
  indexes ??= Promise.all([
    observations().createIndex({ series: 1, date: -1 }),
    observations().createIndex({ removeAt: 1 }, { expireAfterSeconds: 0 }),
    watches().createIndex({ user: 1 }), watches().createIndex({ series: 1, target: 1 }),
    watches().createIndex({ checkedAt: 1 })
  ]).catch(error => {
    indexes = undefined;
    throw error;
  });
  await indexes;
}

// Only the upstream fetcher supplies prices. A repeated fetch replaces the day's observation.
export async function recordReports(rows: Report[], now = new Date()) {
  if (!rows.length) return;
  const today = indiaDay(+now);
  const cutoff = windowStart(today, 365);
  const unique = new Map<string, Observation>();
  for (const row of rows) {
    if (row.date < cutoff || row.date > today) continue;
    const series = seriesId(row);
    const id = series + ':' + row.date;
    unique.set(id, { ...row, series, _id: id, fetchedAt: now,
      removeAt: new Date(Date.parse(row.date) + 366 * 86400000) });
  }
  if (!unique.size) return;
  await ready();
  const docs = Array.from(unique.values());
  await observations().bulkWrite(docs.map(doc => ({
    replaceOne: { filter: { _id: doc._id }, replacement: doc, upsert: true }
  })));
  const hits = docs.filter(d => d.date === today);
  if (hits.length) {
    await watches().bulkWrite(hits.map(d => ({
      updateMany: {
        filter: { series: d.series, target: { $lte: d.modal_price } },
        update: { $set: { hit: { date: today, price: d.modal_price } } }
      }
    })));
  }
}

export async function history(series: string, days: number, today = indiaDay()) {
  await ready();
  return observations().find({ series, date: { $gte: windowStart(today, days), $lte: today } })
    .project({ _id: 0, date: 1, modal_price: 1, min_price: 1, max_price: 1, fetchedAt: 1 })
    .sort({ date: 1 }).limit(days).toArray();
}

export async function listWatches(user: string) {
  await ready();
  return watches().find({ user }).project({ _id: 0, user: 0 }).sort({ commodity: 1 }).toArray();
}

export async function setWatch(user: string, series: string, target: number | null) {
  await ready();
  const id = user + ':' + series;
  if (target === null) {
    await watches().deleteOne({ _id: id, user });
    return true;
  }
  const row = await observations().findOne({ series }, { sort: { date: -1 } });
  if (!row) return false;
  const { market, district, state, commodity, variety, grade } = row;
  const watch: Watch = { _id: id, user, series, market, district, state, commodity, variety, grade,
    target, checkedAt: row.fetchedAt };
  if (row.date === indiaDay() && row.modal_price >= target) {
    watch.hit = { date: row.date, price: row.modal_price };
  }
  await watches().replaceOne({ _id: id }, watch, { upsert: true });
  return true;
}

// Rotate through the oldest checks first. One upstream request serves all watchers of a market/crop.
export async function refreshWatches() {
  await ready();
  const groups = await watches().aggregate<Pick<Watch,'commodity'|'market'|'state'|'district'>>([
    { $group: { _id: { commodity: '$commodity', market: '$market', district: '$district', state: '$state' },
      oldest: { $min: { $ifNull: ['$lastAttempt', new Date(0)] } } } },
    { $sort: { oldest: 1, _id: 1 } }, { $limit: 20 }, { $replaceRoot: { newRoot: '$_id' } }
  ]).toArray();
  let failed = 0;
  for (let i = 0; i < groups.length; i += 4) {
    await Promise.all(groups.slice(i, i + 4).map(async filters => {
      const rows = await getPrices(filters, indiaDay());
      if (rows === null) failed++;
      else await recordReports(rows);
      const lastAttempt = new Date();
      await watches().updateMany(filters, { $set: {
        lastAttempt, failed: rows === null, ...(rows === null ? {} : { checkedAt: lastAttempt })
      } });
    }));
  }
  return { attempted: groups.length, failed };
}
