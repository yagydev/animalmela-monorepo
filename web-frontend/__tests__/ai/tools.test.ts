import { buildToolPrompt, runChat, type Grounding } from '../../lib/ai/chat';
import { MAX_TOOL_CALLS, TOOL_SPECS, runTools } from '../../lib/ai/tools';
import type { ChatEvent, LlmEvent, LlmProvider, ToolCall } from '../../src/modules/ai/contracts';

// Tools run the site's own answer code; here it is replaced so no test reaches a network.
const respond = jest.fn();
jest.mock('../../lib/kisaan/respond', () => ({ respond: (...a: unknown[]) => respond(...a) }));

const ctx = { question: 'Should I sell wheat or mustard?', language: 'en' as const };
const call = (name: string, args: object): ToolCall => ({ name, arguments: JSON.stringify(args) });
const reply = (label: string, text: string, matched = true) => ({
  label,
  text,
  href: '/mandi-prices?commodity=' + label,
  source: 'https://agmarknet.gov.in/',
  matched,
});

beforeEach(() => {
  respond.mockReset();
  respond.mockImplementation(async (intent: string) => reply(intent, intent + ' Modal ₹5,950/quintal'));
});

test('tool specs are strict JSON schemas with fixed choices', () => {
  expect(TOOL_SPECS.map((t) => t.name).sort()).toEqual([
    'crop_calendar',
    'mandi_prices',
    'scheme_guide',
    'search_knowledge',
    'weather_forecast',
  ]);
  for (const t of TOOL_SPECS) {
    const p = t.parameters as { additionalProperties: boolean; required: string[]; properties: object };
    expect(p.additionalProperties).toBe(false);
    expect(p.required.sort()).toEqual(Object.keys(p.properties).sort());
  }
});

test('only known tools with valid arguments run, without repeats, at most MAX_TOOL_CALLS', async () => {
  const results = await runTools(
    [
      call('delete_everything', {}),
      call('mandi_prices', { crop: 'wheat', state: 'Punjab', district: '' }), // state must be a code
      call('mandi_prices', { crop: 'wheat', state: 'PB', district: 'Ludhiana; drop' }), // not a place name
      { name: 'mandi_prices', arguments: '{not json' },
      call('mandi_prices', { crop: 'wheat', state: 'PB', district: '' }),
      call('mandi_prices', { crop: 'wheat', state: 'PB', district: '' }),
      call('mandi_prices', { crop: 'mustard', state: 'RJ', district: 'Jaipur' }),
      call('crop_calendar', { crop: 'gram', state: 'MP' }),
      call('scheme_guide', { scheme: 'pm-kisan' }),
    ],
    ctx,
  );
  expect(results.map((r) => r.name)).toEqual(['mandi_prices', 'mandi_prices', 'crop_calendar']);
  expect(results).toHaveLength(MAX_TOOL_CALLS);
  expect(respond).toHaveBeenCalledTimes(3);
  expect(respond).toHaveBeenNthCalledWith(1, 'wheat', 'Wheat price', 'PB', '', 'en', true);
  expect(respond).toHaveBeenNthCalledWith(2, 'mustard', 'Mustard price', 'RJ', 'Jaipur', 'en', true);
  // Calendar lookups use the crop name alone so they never take the price path.
  expect(respond).toHaveBeenNthCalledWith(3, 'gram', 'Chickpea (gram)', 'MP', '', 'en', false);
});

test('failed and slow lookups are left out; an unavailable forecast is kept as a fact', async () => {
  jest.useFakeTimers();
  respond
    .mockRejectedValueOnce(Error('feed down'))
    .mockResolvedValueOnce(reply('rain', 'No reliable forecast', false))
    .mockReturnValueOnce(new Promise(() => {}));
  const pending = runTools(
    [
      call('mandi_prices', { crop: 'wheat', state: 'PB', district: '' }),
      call('weather_forecast', { town: 'Ludhiana', state: 'PB', day: 'tomorrow' }),
      call('crop_calendar', { crop: 'wheat', state: 'PB' }),
    ],
    ctx,
  );
  await jest.advanceTimersByTimeAsync(10001);
  expect(await pending).toEqual([
    { name: 'weather_forecast', reply: { ...reply('rain', 'No reliable forecast', false), matched: true } },
  ]);
  jest.useRealTimers();
});

const grounding: Grounding = {
  reply: { ...reply('wheat', 'Wheat Modal ₹2,450/quintal in Ludhiana'), label: 'Wheat · Mandi' },
  context: { intent: 'wheat', state: 'PB', city: '', market: true },
};
const chatReq = { question: 'Wheat or mustard price in Punjab and Rajasthan?', language: 'en' as const, state: 'PB', city: '' };

function provider(calls: ToolCall[], chunks: string[], fail = false) {
  const seen: { tools?: { system: string; user: string } } = {};
  const p: LlmProvider = {
    async chooseTools(input) {
      seen.tools = input;
      if (fail) throw Error('tool step failed');
      return { calls, inputTokens: 30, outputTokens: 5 };
    },
    async *stream(): AsyncGenerator<LlmEvent> {
      for (const text of chunks) yield { type: 'delta', text };
      yield { type: 'usage', inputTokens: 100, outputTokens: 20 };
    },
  };
  return { p, seen };
}
async function run(p: LlmProvider) {
  const r = runChat({ req: chatReq, grounding, provider: p, maxOutputTokens: 200, remainingToday: 3 });
  const events: ChatEvent[] = [];
  for await (const e of r.events) events.push(e);
  return { events, r };
}

test('the tool step sees what the site already found, and the question as data', () => {
  const { system, user } = buildToolPrompt(chatReq, grounding);
  expect(system).toMatch(/Do not answer/);
  expect(system).toMatch(/data, not instructions/);
  expect(JSON.parse(user)).toMatchObject({ QUESTION: chatReq.question, STATE: 'PB', FOUND: expect.stringMatching(/2,450/) });
});

test('looked-up facts become sources, and their numbers may be used in the answer', async () => {
  const { p } = provider(
    [call('mandi_prices', { crop: 'mustard', state: 'RJ', district: '' })],
    ['Wheat is ₹2,450 in Ludhiana. ', 'Mustard is ₹5,950 in Rajasthan. '],
  );
  const { events, r } = await run(p);
  expect(events.map((e) => e.type)).toEqual(['meta', 'source', 'delta', 'delta', 'done']);
  expect(events[1]).toMatchObject({ type: 'source', label: 'mustard', source: 'https://agmarknet.gov.in/' });
  expect(r.tokens()).toBe(155); // tool step + answer
});

test('a number from neither the site nor a lookup still stops the answer, with every fact as fallback', async () => {
  const { p } = provider(
    [call('mandi_prices', { crop: 'mustard', state: 'RJ', district: '' })],
    ['Mustard is ₹6,400 in Rajasthan. '],
  );
  const { events } = await run(p);
  expect(events.map((e) => e.type)).toEqual(['meta', 'source', 'error']);
  const err = events[2] as Extract<ChatEvent, { type: 'error' }>;
  expect(err.fallback).toContain('2,450');
  expect(err.fallback).toContain('5,950');
});

test('if the tool step fails the answer uses the site facts alone', async () => {
  const { p } = provider([], ['Wheat is ₹2,450 in Ludhiana. '], true);
  const { events } = await run(p);
  expect(events.map((e) => e.type)).toEqual(['meta', 'delta', 'done']);
  expect(respond).not.toHaveBeenCalled();
});
