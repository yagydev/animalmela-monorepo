import mongoose from 'mongoose';
import dbConnect from '../dbConnect';
import { indiaDay } from '../mandi';
import type { AiConfig } from './config';

/**
 * Daily AI budget. Every paid answer first reserves one query for the user and one for the site.
 * Query counts are reserved atomically, so neither limit can be exceeded, even by parallel requests.
 * Tokens are added after each answer; once the site's token budget for the day is used up, new
 * reservations are refused. In-flight answers can overshoot it by at most their max output tokens.
 */
export interface UsageStore {
  /** Adds one to `count` of `key` if it is below `limit`, creating it if missing. False when at the limit. */
  tryIncrement(key: string, limit: number, expiresAt: Date): Promise<boolean>;
  add(key: string, field: 'count' | 'tokens', n: number): Promise<void>;
  get(key: string): Promise<{ count: number; tokens: number }>;
}

export type Reservation = {
  /** Answers the user has left today after this one. */
  remainingToday: number;
  /** Call when no answer was delivered, to give the query back. */
  release(): Promise<void>;
  /** Call once with the tokens the provider reported. */
  settle(tokens: number): Promise<void>;
};

export type Refusal = { reason: 'user-limit' | 'site-limit' | 'token-budget' };

export const keys = (userId: string, day: string) => ({
  user: `user:${userId}:${day}`,
  site: `site:${day}`,
});

export async function reserveQuery(
  store: UsageStore,
  userId: string,
  config: Pick<AiConfig, 'AI_DAILY_QUERY_LIMIT' | 'AI_GLOBAL_DAILY_QUERY_LIMIT' | 'AI_GLOBAL_DAILY_TOKEN_BUDGET'>,
  now = Date.now(),
): Promise<Reservation | Refusal> {
  const day = indiaDay(now);
  const k = keys(userId, day);
  // Keep counters two days, then let MongoDB's TTL index remove them.
  const expiresAt = new Date(now + 2 * 864e5);
  if ((await store.get(k.site)).tokens >= config.AI_GLOBAL_DAILY_TOKEN_BUDGET) return { reason: 'token-budget' };
  if (!(await store.tryIncrement(k.user, config.AI_DAILY_QUERY_LIMIT, expiresAt))) return { reason: 'user-limit' };
  if (!(await store.tryIncrement(k.site, config.AI_GLOBAL_DAILY_QUERY_LIMIT, expiresAt))) {
    await store.add(k.user, 'count', -1);
    return { reason: 'site-limit' };
  }
  const used = (await store.get(k.user)).count;
  let finished = false;
  return {
    remainingToday: Math.max(0, config.AI_DAILY_QUERY_LIMIT - used),
    async release() {
      if (finished) return;
      finished = true;
      await Promise.all([store.add(k.user, 'count', -1), store.add(k.site, 'count', -1)]);
    },
    async settle(tokens) {
      if (finished) return;
      finished = true;
      const n = Math.max(0, Math.round(tokens));
      await Promise.all([store.add(k.user, 'tokens', n), store.add(k.site, 'tokens', n)]);
    },
  };
}

type UsageDoc = { _id: string; count: number; tokens: number; expiresAt: Date };

let indexed: Promise<unknown> | undefined;
async function collection() {
  await dbConnect();
  const c = mongoose.connection.db!.collection<UsageDoc>('ai_usage');
  indexed ??= c.createIndex({ expiresAt: 1 }, { expireAfterSeconds: 0 });
  await indexed;
  return c;
}

export const mongoUsageStore: UsageStore = {
  async tryIncrement(key, limit, expiresAt) {
    const c = await collection();
    try {
      // When the counter is at the limit the filter misses, the upsert tries to insert the same _id,
      // and MongoDB refuses it as a duplicate: that refusal is the "limit reached" answer.
      await c.updateOne(
        { _id: key, count: { $lt: limit } },
        { $inc: { count: 1 }, $setOnInsert: { tokens: 0, expiresAt } },
        { upsert: true },
      );
      return true;
    } catch (e) {
      if ((e as { code?: number }).code === 11000) return false;
      throw e;
    }
  },
  async add(key, field, n) {
    const c = await collection();
    await c.updateOne({ _id: key }, { $inc: { [field]: n } });
  },
  async get(key) {
    const c = await collection();
    const doc = await c.findOne({ _id: key });
    return { count: doc?.count ?? 0, tokens: doc?.tokens ?? 0 };
  },
};

/** In-memory store with the same semantics, for tests. */
export function memoryUsageStore(): UsageStore & { data: Map<string, { count: number; tokens: number }> } {
  const data = new Map<string, { count: number; tokens: number }>();
  return {
    data,
    async tryIncrement(key, limit) {
      const doc = data.get(key) ?? { count: 0, tokens: 0 };
      if (doc.count >= limit) return false;
      data.set(key, { ...doc, count: doc.count + 1 });
      return true;
    },
    async add(key, field, n) {
      const doc = data.get(key);
      if (doc) doc[field] += n;
    },
    async get(key) {
      return { ...(data.get(key) ?? { count: 0, tokens: 0 }) };
    },
  };
}
