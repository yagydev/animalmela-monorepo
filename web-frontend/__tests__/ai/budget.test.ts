import { memoryUsageStore, reserveQuery, keys } from '../../lib/ai/budget';

const config = { AI_DAILY_QUERY_LIMIT: 2, AI_GLOBAL_DAILY_QUERY_LIMIT: 3, AI_GLOBAL_DAILY_TOKEN_BUDGET: 1000 };
const NOW = Date.parse('2026-12-17T06:00:00Z');
const day = '2026-12-17';

test('each user gets AI_DAILY_QUERY_LIMIT answers a day, and parallel requests cannot exceed it', async () => {
  const store = memoryUsageStore();
  const results = await Promise.all(Array.from({ length: 5 }, () => reserveQuery(store, 'u1', config, NOW)));
  expect(results.filter((r) => !('reason' in r))).toHaveLength(2);
  expect(results.filter((r) => 'reason' in r && r.reason === 'user-limit')).toHaveLength(3);
  expect(store.data.get(keys('u1', day).user)!.count).toBe(2);
});

test('the site-wide limit applies across users, and a refused site slot gives the user slot back', async () => {
  const store = memoryUsageStore();
  for (const u of ['a', 'b', 'c']) expect('reason' in (await reserveQuery(store, u, config, NOW))).toBe(false);
  expect(await reserveQuery(store, 'd', config, NOW)).toEqual({ reason: 'site-limit' });
  expect(store.data.get(keys('d', day).user)!.count).toBe(0);
});

test('release gives the query back once; settle records tokens; the token budget stops new answers', async () => {
  const store = memoryUsageStore();
  const r = await reserveQuery(store, 'u1', config, NOW);
  if ('reason' in r) throw Error('expected a reservation');
  expect(r.remainingToday).toBe(1);
  await r.release();
  await r.release();
  expect(store.data.get(keys('u1', day).user)!.count).toBe(0);
  expect(store.data.get(keys('u1', day).site)!.count).toBe(0);

  const s = await reserveQuery(store, 'u1', config, NOW);
  if ('reason' in s) throw Error('expected a reservation');
  await s.settle(1200);
  await s.settle(999); // ignored: settle counts once
  expect(store.data.get(keys('u1', day).site)!.tokens).toBe(1200);
  expect(await reserveQuery(store, 'u2', config, NOW)).toEqual({ reason: 'token-budget' });
});

test('counters reset on the next India day', async () => {
  const store = memoryUsageStore();
  await reserveQuery(store, 'u1', config, NOW);
  await reserveQuery(store, 'u1', config, NOW);
  expect(await reserveQuery(store, 'u1', config, NOW)).toEqual({ reason: 'user-limit' });
  // 18:31 UTC is 00:01 the next day in India.
  expect('reason' in (await reserveQuery(store, 'u1', config, Date.parse('2026-12-17T18:31:00Z')))).toBe(false);
});
