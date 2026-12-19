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
/* eslint-disable @typescript-eslint/no-var-requires */
const chat = require('../../src/app/api/ai/chat/route');
const profileRoute = require('../../src/app/api/ai/profile/route');
const listRoute = require('../../src/app/api/ai/conversations/route');
const oneRoute = require('../../src/app/api/ai/conversations/[id]/route');
/* eslint-enable @typescript-eslint/no-var-requires */

const env = { ...process.env };
let prompts: { system: string; user: string }[] = [];
const provider: LlmProvider = {
  async *stream({ system, user }) {
    prompts.push({ system, user });
    yield { type: 'delta', text: 'Sow in the window the calendar gives for your state. ' };
    yield { type: 'usage', inputTokens: 50, outputTokens: 10 };
  },
};
let memory: ReturnType<typeof memoryMemoryStore>;

beforeEach(() => {
  process.env.AI_FEATURE_ENABLED = 'true';
  // These tests sign in as ordinary users; admin-only access is tested in adminOnly.test.ts.
  process.env.AI_OPEN_TO_ALL = 'true';
  process.env.OPENAI_API_KEY = 'test-only';
  process.env.AI_DAILY_QUERY_LIMIT = '50';
  memory = memoryMemoryStore();
  aiDeps.store = memoryUsageStore();
  aiDeps.memory = memory;
  aiDeps.provider = () => provider;
  aiDeps.corpus = async () => buildCorpus([...schemeDocs(new Date('2026-12-17')), ...calendarDocs()]);
  aiDeps.vector = () => undefined;
  prompts = [];
  as('alice');
  jest.spyOn(global, 'fetch').mockRejectedValue(new Error('no network in tests'));
});
afterEach(() => {
  process.env = { ...env };
  jest.restoreAllMocks();
});

const as = (id: string) => requireUser.mockResolvedValue({ ok: true, user: { id } });
const req = (url: string, method = 'GET', body?: unknown) =>
  new NextRequest('http://localhost' + url, { method, body: body === undefined ? undefined : JSON.stringify(body) });
const ask = (body: Record<string, unknown>) => chat.POST(req('/api/ai/chat', 'POST', body));
async function events(res: Response) {
  const text = await res.text();
  return text
    .split('\n\n')
    .filter(Boolean)
    .map((block) => JSON.parse(block.split('\n').find((l) => l.startsWith('data: '))!.slice(6)));
}
const params = (id: string) => ({ params: Promise.resolve({ id }) });
const lastUser = () => JSON.parse(prompts[prompts.length - 1].user);

test('a follow-up in the same conversation keeps the earlier turn as bounded context (AC-38)', async () => {
  const first = await events(await ask({ question: 'When to sow wheat in Punjab?' }));
  const id = first[0].conversationId;
  expect(id).toMatch(/^[0-9a-f-]{36}$/);
  expect(lastUser().HISTORY).toEqual([]);
  const second = await events(await ask({ question: 'When to harvest?', conversationId: id }));
  // The follow-up names no crop: the topic comes from the previous turn.
  expect(second[0]).toMatchObject({ conversationId: id, matched: true, context: { intent: 'wheat' } });
  expect(lastUser().HISTORY).toEqual([{ Q: 'When to sow wheat in Punjab?', A: 'Sow in the window the calendar gives for your state.' }]);
  const stored = await memory.recentTurns('alice', id, 10);
  expect(stored.map((t) => [t.question, t.ai])).toEqual([
    ['When to sow wheat in Punjab?', true],
    ['When to harvest?', true],
  ]);
});

test('another user cannot read, continue or delete a conversation (AC-39)', async () => {
  const id = (await events(await ask({ question: 'When to sow wheat in Punjab?' })))[0].conversationId;
  as('bob');
  const before = prompts.length;
  expect((await ask({ question: 'When to harvest?', conversationId: id })).status).toBe(404);
  expect(prompts.length).toBe(before);
  expect((await oneRoute.GET(req('/api/ai/conversations/' + id), params(id))).status).toBe(404);
  expect((await oneRoute.DELETE(req('/api/ai/conversations/' + id, 'DELETE'), params(id))).status).toBe(404);
  expect((await (await listRoute.GET(req('/api/ai/conversations'))).json()).conversations).toEqual([]);
  expect(await (await profileRoute.GET(req('/api/ai/profile'))).json()).toMatchObject({ state: '', version: 0 });
  as('alice');
  const own = await (await oneRoute.GET(req('/api/ai/conversations/' + id), params(id))).json();
  expect(own.turns).toHaveLength(1);
  expect((await oneRoute.DELETE(req('/api/ai/conversations/' + id, 'DELETE'), params(id))).status).toBe(200);
  expect(await memory.recentTurns('alice', id, 10)).toEqual([]);
});

test('a repeated request id is refused without spending (idempotency)', async () => {
  const requestId = '7f1f8a52-5f3e-4b6a-9a52-0d1c1a3a2b11';
  const id = (await events(await ask({ question: 'When to sow wheat in Punjab?', requestId })))[0].conversationId;
  const before = prompts.length;
  expect((await ask({ question: 'When to sow wheat in Punjab?', requestId, conversationId: id })).status).toBe(409);
  expect(prompts.length).toBe(before);
});

test('profile corrections and deletion change the next answer (AC-40); invalid or stale saves are refused', async () => {
  const save = (profile: unknown, version: number) => profileRoute.PATCH(req('/api/ai/profile', 'PATCH', { profile, version }));
  const p = { state: 'PB', district: 'Ludhiana', crops: ['wheat'], landAcres: 5 };
  expect((await save({ ...p, state: 'XX' }, 0)).status).toBe(400);
  expect((await save({ ...p, secret: 1 }, 0)).status).toBe(400);
  const saved = await (await save(p, 0)).json();
  expect(saved).toMatchObject({ state: 'PB', version: 1 });
  expect((await save({ ...p, state: 'HR' }, 0)).status).toBe(409);

  await events(await ask({ question: 'When to sow wheat?' }));
  expect(lastUser().FARMER).toBe('State: Punjab. District: Ludhiana. Crops: Wheat. Land: 5 acres');
  await save({ ...p, state: 'HR' }, 1);
  await events(await ask({ question: 'When to sow wheat?' }));
  expect(lastUser().FARMER).toMatch(/^State: Haryana/);
  expect((await profileRoute.DELETE(req('/api/ai/profile', 'DELETE'))).status).toBe(200);
  await events(await ask({ question: 'When to sow wheat in Punjab?' }));
  expect(lastUser().FARMER).toBe('');
});

test('a state or crop in the question is only suggested; nothing is saved without the farmer (AC-42)', async () => {
  const ev = await events(await ask({ question: 'When to sow wheat in Punjab?' }));
  expect(ev[1]).toEqual({ type: 'suggest', state: 'PB', crops: ['wheat'] });
  expect(await memory.getProfile('alice')).toBeNull();
});

test('returning: only the owner’s own conversations are listed, newest first, and can all be deleted (AC-43)', async () => {
  const a = (await events(await ask({ question: 'When to sow wheat in Punjab?' })))[0].conversationId;
  as('bob');
  await events(await ask({ question: 'PM-KISAN' }));
  as('alice');
  const b = (await events(await ask({ question: 'PM-KISAN' })))[0].conversationId;
  const list = (await (await listRoute.GET(req('/api/ai/conversations'))).json()).conversations;
  expect(list.map((c: { id: string }) => c.id)).toEqual([b, a]);
  expect((await (await listRoute.DELETE(req('/api/ai/conversations', 'DELETE'))).json()).deleted).toBe(2);
  as('bob');
  expect((await (await listRoute.GET(req('/api/ai/conversations'))).json()).conversations).toHaveLength(1);
});

test('memory endpoints are off with the feature, and need sign-in', async () => {
  process.env.AI_FEATURE_ENABLED = 'false';
  expect((await profileRoute.GET(req('/api/ai/profile'))).status).toBe(404);
  expect((await listRoute.GET(req('/api/ai/conversations'))).status).toBe(404);
  process.env.AI_FEATURE_ENABLED = 'true';
  requireUser.mockResolvedValue({ ok: false, response: Response.json({ error: 'Authentication required' }, { status: 401 }) });
  expect((await profileRoute.GET(req('/api/ai/profile'))).status).toBe(401);
  expect((await listRoute.DELETE(req('/api/ai/conversations', 'DELETE'))).status).toBe(401);
});

test('private responses are not cached; a broken memory store blocks only continuing a conversation', async () => {
  as('alice');
  expect((await profileRoute.GET(req('/api/ai/profile'))).headers.get('cache-control')).toBe('private, no-store');
  const down = async () => Promise.reject(new Error('db down'));
  aiDeps.memory = { ...memory, getProfile: down, getConversation: down };
  const ev = await events(await ask({ question: 'PM-KISAN' }));
  expect(ev[0].conversationId).toBeUndefined();
  expect(ev.at(-1).type).toBe('done');
  expect((await ask({ question: 'PM-KISAN', conversationId: '7f1f8a52-5f3e-4b6a-9a52-0d1c1a3a2b11' })).status).toBe(503);
});
