import { NextRequest } from 'next/server';
import { memoryUsageStore } from '../../lib/ai/budget';
import { aiDeps } from '../../lib/ai/deps';
import { buildCorpus, calendarDocs, schemeDocs } from '../../lib/ai/knowledge/corpus';
import { memoryMemoryStore } from '../../lib/ai/memory';
import type { LlmProvider } from '../../src/modules/ai/contracts';

jest.mock('../../lib/rateLimit', () => ({ checkRateLimit: () => null }));
jest.mock('../../lib/usage', () => ({ countEvent: jest.fn() }));
const requireUser = jest.fn();
jest.mock('../../lib/auth/guard', () => ({
  requireUser: (...a: unknown[]) => requireUser(...a),
  optionalUser: async () => null,
}));
// eslint-disable-next-line @typescript-eslint/no-var-requires
const { POST } = require('../../src/app/api/ai/chat/route');

const env = { ...process.env };
let store: ReturnType<typeof memoryUsageStore>;
let calls = 0;
const provider: LlmProvider = {
  async *stream() {
    calls++;
    yield { type: 'delta', text: 'PM-KISAN is income support for landholding farmer families, paid into their bank accounts. ' };
    yield { type: 'usage', inputTokens: 50, outputTokens: 10 };
  },
};

beforeEach(() => {
  process.env.AI_FEATURE_ENABLED = 'true';
  // These tests sign in as ordinary users; admin-only access is tested in adminOnly.test.ts.
  process.env.AI_OPEN_TO_ALL = 'true';
  process.env.OPENAI_API_KEY = 'test-only';
  process.env.AI_DAILY_QUERY_LIMIT = '1';
  store = memoryUsageStore();
  aiDeps.store = store;
  aiDeps.memory = memoryMemoryStore();
  aiDeps.provider = () => provider;
  aiDeps.corpus = async () => buildCorpus([...schemeDocs(new Date('2026-12-17')), ...calendarDocs()]);
  aiDeps.vector = () => undefined;
  calls = 0;
  requireUser.mockResolvedValue({ ok: true, user: { id: 'u1' } });
  jest.spyOn(global, 'fetch').mockRejectedValue(new Error('no network in tests'));
});
afterEach(() => {
  process.env = { ...env };
  jest.restoreAllMocks();
});

const ask = (question: string) =>
  POST(new NextRequest('http://localhost/api/ai/chat', { method: 'POST', body: JSON.stringify({ question }) }));
async function events(res: Response) {
  const text = await res.text();
  return text
    .split('\n\n')
    .filter(Boolean)
    .map((block) => JSON.parse(block.split('\n').find((l) => l.startsWith('data: '))!.slice(6)));
}

test('off unless switched on and a key is set', async () => {
  process.env.AI_FEATURE_ENABLED = 'false';
  expect((await ask('PM-KISAN')).status).toBe(404);
  process.env.AI_FEATURE_ENABLED = 'true';
  delete process.env.OPENAI_API_KEY;
  expect((await ask('PM-KISAN')).status).toBe(404);
  expect(requireUser).not.toHaveBeenCalled();
  expect(calls).toBe(0);
});

test('signed-out visitors are refused before any spending', async () => {
  requireUser.mockResolvedValue({ ok: false, response: Response.json({ error: 'Authentication required' }, { status: 401 }) });
  expect((await ask('PM-KISAN')).status).toBe(401);
  expect(calls).toBe(0);
  expect(store.data.size).toBe(0);
});

test('a checked question streams an AI answer and uses one query', async () => {
  const res = await ask('PM-KISAN');
  expect(res.headers.get('content-type')).toMatch(/text\/event-stream/);
  const ev = await events(res);
  const types = ev.map((e) => e.type);
  expect(types[0]).toBe('meta');
  expect(types.slice(-2)).toEqual(['delta', 'done']);
  expect(ev[0]).toMatchObject({ href: '/schemes/pm-kisan', matched: true });
  expect(ev.at(-1)).toEqual({ type: 'done', remainingToday: 0 });
  expect(calls).toBe(1);
  expect(Array.from(store.data.values()).map((v) => v.tokens)).toEqual([60, 60]);
});

test('over the daily limit: 429 and no model call', async () => {
  await events(await ask('PM-KISAN'));
  const res = await ask('PM-KISAN');
  expect(res.status).toBe(429);
  expect((await res.json()).reason).toBe('user-limit');
  expect(calls).toBe(1);
});

test('questions with nothing checked to answer get the guide reply, free', async () => {
  const ev = await events(await ask('xyzzy plugh'));
  expect(ev.map((e) => e.type)).toEqual(['meta', 'delta', 'done']);
  expect(ev[0].matched).toBe(false);
  expect(calls).toBe(0);
  expect(store.data.size).toBe(0);
});

test('with AI_AGENT_GRAPH on, the LangGraph workflow chooses registry tools and its facts reach the answer', async () => {
  process.env.AI_AGENT_GRAPH = 'true';
  const offered: string[][] = [];
  aiDeps.provider = () => ({
    ...provider,
    async chooseTools({ tools }) {
      offered.push(tools.map((t) => t.name));
      return offered.length === 1
        ? { calls: [{ name: 'check_scheme_rules', arguments: JSON.stringify({ scheme: 'pm-kisan' }) }], inputTokens: 20, outputTokens: 5 }
        : { calls: [], inputTokens: 20, outputTokens: 5 };
    },
  });
  const ev = await events(await ask('PM-KISAN'));
  expect(offered[0]).toEqual(['search_schemes', 'check_scheme_rules']); // the scheme route's tools only
  expect(ev.filter((e) => e.type === 'source').map((e) => e.label)).toContain('Scheme rules');
  expect(ev.at(-1)).toEqual({ type: 'done', remainingToday: 0 });
  expect(calls).toBe(1);
  // Both tool rounds and the answer count against the budget.
  expect(Array.from(store.data.values()).map((v) => v.tokens)).toEqual([110, 110]);
});
