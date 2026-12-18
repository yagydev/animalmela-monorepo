/** Release foundation (plan EP-23, EP-24): redacted traces, per-modality switches, admin usage. */
import { NextRequest } from 'next/server';
import { aiPhotoEnabled } from '../../lib/ai/config';
import { aiDeps } from '../../lib/ai/deps';
import { startTrace, traced, userTag } from '../../lib/ai/trace';
import { ask, events, requireUser, reset } from './eval/checks';
import * as img from './eval/photoFixtures';

jest.mock('../../lib/rateLimit', () => ({ checkRateLimit: () => null }));
jest.mock('../../lib/usage', () => ({ countEvent: jest.fn() }));
const requireAdmin = jest.fn();
jest.mock('../../lib/auth/guard', () => ({
  requireUser: (...a: unknown[]) => requireUser(...a),
  requireAdmin: (...a: unknown[]) => requireAdmin(...a),
  optionalUser: async () => ({ id: 'alice' }),
}));
// eslint-disable-next-line @typescript-eslint/no-var-requires
const photoRoute = () => require('../../src/app/api/ai/photo/route');
// eslint-disable-next-line @typescript-eslint/no-var-requires
const usageRoute = () => require('../../src/app/api/admin/ai/usage/route');
// eslint-disable-next-line @typescript-eslint/no-var-requires
const assistantRoute = () => require('../../src/app/api/assistant/route');

const env = { ...process.env };
beforeEach(reset);
afterEach(() => {
  process.env = { ...env };
  jest.restoreAllMocks();
});
const traces = (spy: jest.SpyInstance) =>
  spy.mock.calls.map((c) => String(c[0])).filter((l) => l.includes('"ai-trace"')).map((l) => JSON.parse(l));

describe('redacted traces', () => {
  test('keep only machine fields; user text and odd reasons are dropped', () => {
    const lines: string[] = [];
    const line = startTrace('chat', 'user-123', (l) => lines.push(l))('refused', {
      reason: 'my phone is 9876543210',
      intent: 'wheat',
      language: 'hi',
      tokens: 12.4,
      status: 429,
    });
    expect(Object.keys(line!).sort()).toEqual(['at', 'intent', 'kind', 'language', 'ms', 'outcome', 'route', 'status', 'tokens', 'user']);
    expect(lines[0]).not.toMatch(/user-123|9876543210/);
    expect(line!.tokens).toBe(12);
  });
  test('the user tag is a daily salted hash', () => {
    const day1 = new Date('2026-12-01T06:00:00Z');
    const day2 = new Date('2026-12-02T06:00:00Z');
    expect(userTag('alice', day1)).toMatch(/^[0-9a-f]{12}$/);
    expect(userTag('alice', day1)).toBe(userTag('alice', day1));
    expect(userTag('alice', day1)).not.toBe(userTag('alice', day2));
    expect(userTag('alice', day1)).not.toBe(userTag('bob', day1));
  });
  test('one line per request, and none when switched off', () => {
    const lines: string[] = [];
    const end = startTrace('speak', 'a', (l) => lines.push(l));
    end('answered');
    end('failed');
    expect(lines).toHaveLength(1);
    process.env.AI_TRACE = 'false';
    startTrace('speak', 'a', (l) => lines.push(l))('answered');
    expect(lines).toHaveLength(1);
  });
  test('the route wrapper reads the outcome from the reply', async () => {
    const lines: string[] = [];
    const route = (status: number, tokens?: number) =>
      traced('photo', async (note) => {
        note.user = 'u';
        note.tokens = tokens;
        return new Response('{}', { status });
      }, (l) => lines.push(l))();
    await route(200, 30);
    await route(200);
    await route(400);
    await route(503);
    expect(lines.map((l) => JSON.parse(l).outcome)).toEqual(['answered', 'free', 'refused', 'failed']);
    // Not signed in: nothing to trace.
    await traced('photo', async () => new Response('{}', { status: 401 }), (l) => lines.push(l))();
    expect(lines).toHaveLength(4);
  });
  test('chat and photo requests are traced without the question, answer or image', async () => {
    const info = jest.spyOn(console, 'info').mockImplementation(() => {});
    await events(await ask('When should I sow wheat in Punjab? My account 123456789012'));
    await events(await ask('Sunrise Krishi Samriddhi Yojana benefits'));
    const image = img.leafJpeg();
    await photoRoute().POST(
      new NextRequest('http://localhost/api/ai/photo', {
        method: 'POST',
        body: JSON.stringify({ image, mime: 'image/jpeg', consent: true, question: 'my wheat' }),
      }),
    );
    const lines = traces(info);
    expect(lines.map((l) => [l.route, l.outcome])).toEqual([
      ['chat', 'answered'],
      ['chat', 'free'],
      ['photo', 'answered'],
    ]);
    expect(lines[0].tokens).toBeGreaterThan(0);
    const all = JSON.stringify(info.mock.calls);
    for (const secret of ['wheat in Punjab', '123456789012', 'Sunrise', 'alice', image.slice(0, 80), 'my wheat']) expect(all).not.toContain(secret);
  });
});

describe('switches', () => {
  test('the photo check has its own switch, off by default', async () => {
    delete process.env.AI_PHOTO_ENABLED;
    expect(aiPhotoEnabled()).toBe(false);
    const res = await photoRoute().POST(
      new NextRequest('http://localhost/api/ai/photo', {
        method: 'POST',
        body: JSON.stringify({ image: img.leafJpeg(), mime: 'image/jpeg', consent: true, question: '' }),
      }),
    );
    expect(res.status).toBe(404);
    const services = await (await assistantRoute().GET(new NextRequest('http://localhost/api/assistant'))).json();
    expect(services).toMatchObject({ chat: true, photo: false, voice: true });
  });
  test('switching the chat off switches photo and voice off too', async () => {
    process.env.AI_FEATURE_ENABLED = 'false';
    const services = await (await assistantRoute().GET(new NextRequest('http://localhost/api/assistant'))).json();
    expect(services).toMatchObject({ chat: false, photo: false, voice: false });
  });
});

describe('admin usage', () => {
  const get = () => usageRoute().GET(new NextRequest('http://localhost/api/admin/ai/usage'));
  test('is for admins only', async () => {
    requireAdmin.mockResolvedValue({ ok: false, response: new Response('{}', { status: 403 }) });
    expect((await get()).status).toBe(403);
  });
  test('shows switches, limits and site totals, never keys or users', async () => {
    requireAdmin.mockResolvedValue({ ok: true, user: { id: 'admin' } });
    await events(await ask('When should I sow wheat in Punjab?'));
    const body = await (await get()).json();
    expect(body.switches).toMatchObject({ chat: true, photo: true, voice: true, apiKeySet: true });
    expect(body.limits.perUserQueriesPerDay).toBe(100);
    expect(body.days).toHaveLength(7);
    expect(body.days[0]).toMatchObject({ queries: 1 });
    expect(body.days[0].tokens).toBeGreaterThan(0);
    expect(JSON.stringify(body)).not.toMatch(/test-only|alice/);
  });
  test('reports an unavailable usage store instead of failing', async () => {
    requireAdmin.mockResolvedValue({ ok: true, user: { id: 'admin' } });
    aiDeps.store = { ...aiDeps.store, get: async () => Promise.reject(new Error('down')) };
    expect((await (await get()).json()).days).toBeNull();
  });
});
