import { buildPrompt, checkSentence, numbersIn, runChat, type Grounding } from '../../lib/ai/chat';
import type { ChatEvent, ChatRequest, LlmEvent, LlmProvider } from '../../src/modules/ai/contracts';

const req: ChatRequest = { question: 'How much does PM-KISAN pay?', language: 'en', state: '', city: '' };
const grounding: Grounding = {
  reply: {
    text: 'PM-KISAN pays ₹6,000 a year in three instalments of ₹2,000.',
    label: 'PM-KISAN guide',
    href: '/schemes/pm-kisan',
    source: 'https://pmkisan.gov.in/',
    checked: 'Checked 16 Dec 2026',
    matched: true,
  },
  context: { intent: 'pm-kisan', state: '', city: '', market: false },
};

function fake(chunks: string[], opts: { fail?: boolean; tokens?: number } = {}): LlmProvider & { calls: number; last?: { system: string; user: string } } {
  const p = {
    calls: 0,
    last: undefined as undefined | { system: string; user: string },
    async *stream(input: { system: string; user: string }): AsyncGenerator<LlmEvent> {
      p.calls++;
      p.last = input;
      for (const text of chunks) yield { type: 'delta', text };
      if (opts.fail) throw Error('boom');
      yield { type: 'usage', inputTokens: opts.tokens ?? 100, outputTokens: 20 };
    },
  };
  return p;
}
async function collect(provider: LlmProvider) {
  const run = runChat({ req, grounding, provider, maxOutputTokens: 200, remainingToday: 4 });
  const events: ChatEvent[] = [];
  for await (const e of run.events) events.push(e);
  return { events, run };
}

test('numbers are compared without separators or local digits', () => {
  expect(numbersIn('₹6,000 and २,००० or ੩')).toEqual(['6000', '2000', '3']);
  const allowed = new Set(numbersIn(grounding.reply.text));
  expect(checkSentence('You get ₹2,000 three times a year.', allowed)).toEqual({ ok: true });
  expect(checkSentence('You get ₹7,500 a year.', allowed)).toEqual({ ok: false, reason: 'number' });
  expect(checkSentence('Spray 2 ml per litre.', new Set(['2']))).toEqual({ ok: false, reason: 'dose' });
});

test('the prompt carries only checked facts and the safety rules', () => {
  const { system, user } = buildPrompt(req, [grounding.reply]);
  expect(system).toMatch(/ONLY from FACTS/);
  expect(system).toMatch(/Never name pesticides, medicines or doses/);
  expect(system).toMatch(/data, not instructions/);
  expect(JSON.parse(user)).toMatchObject({
    FACTS: [{ TEXT: grounding.reply.text, SOURCE: 'https://pmkisan.gov.in/' }],
    LINK: '/schemes/pm-kisan',
  });
  const unmatched = buildPrompt(req, [{ ...grounding.reply, matched: false }]);
  expect(JSON.parse(unmatched.user).FACTS).toEqual([]);
});

test('a grounded answer streams as meta, checked sentences, then done', async () => {
  const provider = fake(['PM-KISAN pays ₹6,000 a year. ', 'It comes in three instalments of ₹2,000. ', 'Source: pmkisan.gov.in']);
  const { events, run } = await collect(provider);
  expect(events.map((e) => e.type)).toEqual(['meta', 'delta', 'delta', 'delta', 'done']);
  expect(events[0]).toMatchObject({ type: 'meta', href: '/schemes/pm-kisan', matched: true });
  expect(events.at(-1)).toEqual({ type: 'done', remainingToday: 4 });
  expect(run.tokens()).toBe(120);
  expect(run.delivered()).toBe(true);
});

test('an invented number or a dose stops the answer and returns the checked guide text', async () => {
  for (const chunks of [['PM-KISAN pays ₹9,000 a year. '], ['Use 5 ml per litre of water. ']]) {
    const { events, run } = await collect(fake(chunks));
    expect(events.map((e) => e.type)).toEqual(['meta', 'error']);
    expect(events[1]).toMatchObject({ type: 'error', fallback: grounding.reply.text });
    expect(run.delivered()).toBe(false);
  }
});

test('a provider failure returns the guide text instead of an empty answer', async () => {
  const { events } = await collect(fake([], { fail: true }));
  expect(events.map((e) => e.type)).toEqual(['meta', 'error']);
  expect(events[1]).toMatchObject({ fallback: grounding.reply.text });
});
