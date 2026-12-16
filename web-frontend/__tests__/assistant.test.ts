import { NextRequest } from 'next/server';
import { POST } from '../src/app/api/assistant/route';

jest.mock('../lib/usage', () => ({ countEvent: jest.fn() }));
const originalKey = process.env.ANTHROPIC_API_KEY;
beforeEach(() => {
  process.env.ANTHROPIC_API_KEY = 'test-only';
});
afterEach(() => {
  jest.restoreAllMocks();
  if (originalKey === undefined) delete process.env.ANTHROPIC_API_KEY;
  else process.env.ANTHROPIC_API_KEY = originalKey;
});
function ask(question: string, options = {}) {
  return POST(
    new NextRequest('http://localhost/api/assistant', {
      method: 'POST',
      body: JSON.stringify({ question, ...options }),
    }),
  );
}
test('guide search works locally and photos require consent', async () => {
  const remote = jest.spyOn(global, 'fetch').mockRejectedValue(new Error());
  expect(await (await ask('फसल बीमा', { hindi: true })).json()).toMatchObject({
    href: '/schemes/pmfby',
    source: expect.stringMatching(/^https:/),
  });
  expect((await ask('plant', { image: '/9j/AAAA' })).status).toBe(400);
  expect((await (await ask('xyz')).json()).matched).toBe(false);
  expect(remote).not.toHaveBeenCalled();
});
test('only known classifications reach guide search', async () => {
  const remote = jest.spyOn(global, 'fetch');
  for (const text of ['untrusted response', 'weather']) {
    remote.mockResolvedValueOnce(Response.json({ content: [{ text }] }));
    const result = await (await ask('xyz', { consent: true })).json();
    expect(result.matched).toBe(text === 'weather');
    expect(result.text).not.toContain('untrusted response');
  }
});
