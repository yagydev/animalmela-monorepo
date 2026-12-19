import { NextRequest } from 'next/server';
import { memoryUsageStore } from '../../lib/ai/budget';
import { aiDeps } from '../../lib/ai/deps';
import { memoryMemoryStore } from '../../lib/ai/memory';

jest.mock('../../lib/rateLimit', () => ({ checkRateLimit: () => null }));
jest.mock('../../lib/usage', () => ({ countEvent: jest.fn() }));
const requireUser = jest.fn();
jest.mock('../../lib/auth/guard', () => ({
  requireUser: (...a: unknown[]) => requireUser(...a),
  optionalUser: async () => null,
}));
/* eslint-disable @typescript-eslint/no-var-requires */
const routes: [string, (req: NextRequest) => Promise<Response>][] = [
  ['chat', require('../../src/app/api/ai/chat/route').POST],
  ['photo', require('../../src/app/api/ai/photo/route').POST],
  ['transcribe', require('../../src/app/api/ai/transcribe/route').POST],
  ['speak', require('../../src/app/api/ai/speak/route').POST],
  ['profile', require('../../src/app/api/ai/profile/route').GET],
  ['conversations', require('../../src/app/api/ai/conversations/route').GET],
];
/* eslint-enable @typescript-eslint/no-var-requires */

const env = { ...process.env };
const user = (isAdmin: boolean) =>
  requireUser.mockResolvedValue({ ok: true, user: { id: isAdmin ? 'admin1' : 'farmer1', isAdmin } });
const call = (name: string, handler: (req: NextRequest) => Promise<Response>) =>
  handler(
    new NextRequest('http://localhost/api/ai/' + name, {
      method: ['profile', 'conversations'].includes(name) ? 'GET' : 'POST',
      ...(['profile', 'conversations'].includes(name) ? {} : { body: JSON.stringify({ question: 'PM-KISAN' }) }),
    }),
  );

beforeEach(() => {
  process.env.AI_FEATURE_ENABLED = 'true';
  process.env.AI_PHOTO_ENABLED = 'true';
  process.env.AI_VOICE_ENABLED = 'true';
  process.env.OPENAI_API_KEY = 'test-only';
  delete process.env.AI_OPEN_TO_ALL;
  aiDeps.store = memoryUsageStore();
  aiDeps.memory = memoryMemoryStore();
  aiDeps.provider = () => ({
    async *stream() {
      yield { type: 'delta', text: 'ok' };
    },
  });
  aiDeps.vector = () => undefined;
  jest.spyOn(global, 'fetch').mockRejectedValue(new Error('no network in tests'));
  jest.spyOn(console, 'info').mockImplementation(() => undefined);
});
afterEach(() => {
  process.env = { ...env };
  jest.restoreAllMocks();
});

describe('Kisaan AI is admin-only until release', () => {
  test.each(routes)('%s refuses a signed-in user who is not an admin', async (name, handler) => {
    user(false);
    const res = await call(name, handler);
    expect(res.status).toBe(403);
    expect(await res.json()).toMatchObject({ error: 'Kisaan AI is open to admins only for now.' });
  });

  test.each(routes)('%s lets an admin through', async (name, handler) => {
    user(true);
    expect((await call(name, handler)).status).not.toBe(403);
  });

  test.each(routes)('%s opens to everyone signed in once AI_OPEN_TO_ALL is "true"', async (name, handler) => {
    process.env.AI_OPEN_TO_ALL = 'true';
    user(false);
    expect((await call(name, handler)).status).not.toBe(403);
  });

  test.each(routes)('%s still asks guests to sign in', async (name, handler) => {
    requireUser.mockResolvedValue({
      ok: false,
      response: Response.json({ error: 'Authentication required' }, { status: 401 }),
    });
    expect((await call(name, handler)).status).toBe(401);
  });

  test('anything but exactly "true" keeps it admin-only', async () => {
    process.env.AI_OPEN_TO_ALL = 'yes';
    user(false);
    expect((await call('chat', routes[0][1])).status).toBe(403);
  });
});
