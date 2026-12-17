import { ground, runChat } from '../../lib/ai/chat';
import { buildCorpus, calendarDocs, schemeDocs } from '../../lib/ai/knowledge/corpus';
import { evidence, hybridSearch } from '../../lib/ai/knowledge/search';
import type { ChatEvent, ChatRequest, LlmEvent, LlmProvider, ToolCall } from '../../src/modules/ai/contracts';

const corpus = buildCorpus([...schemeDocs(new Date('2026-12-17')), ...calendarDocs()]);
const ask = (question: string): ChatRequest => ({ question, language: 'en', state: '', city: '' });
let remote: jest.SpyInstance;
beforeEach(() => {
  remote = jest.spyOn(global, 'fetch').mockRejectedValue(new Error('no network in tests'));
});
afterEach(() => jest.restoreAllMocks());

test('when the site matching finds nothing, the knowledge base answers, for free', async () => {
  const q = ask('are kusum yojana websites asking for money fake?');
  expect((await ground(q)).reply.matched).toBe(false);
  const g = await ground(q, corpus);
  expect(g.reply).toMatchObject({ matched: true, href: '/schemes/pm-kusum', checked: '2026-12-16' });
  expect(g.reply.text).toMatch(/fake/i);
  expect(remote).not.toHaveBeenCalled();
});

function fake(chunks: string[], calls: ToolCall[] = []) {
  const seen: { toolUser?: string; answerUser?: string } = {};
  const p: LlmProvider = {
    async chooseTools(input) {
      seen.toolUser = input.user;
      return { calls, inputTokens: 10, outputTokens: 2 };
    },
    async *stream(input): AsyncGenerator<LlmEvent> {
      seen.answerUser = input.user;
      for (const text of chunks) yield { type: 'delta', text };
      yield { type: 'usage', inputTokens: 40, outputTokens: 8 };
    },
  };
  return { p, seen };
}
async function run(req: ChatRequest, p: LlmProvider) {
  const g = await ground(req, corpus);
  const searches: string[] = [];
  const r = runChat({
    req,
    grounding: g,
    provider: p,
    maxOutputTokens: 200,
    remainingToday: 2,
    knowledge: async (query, spend) => {
      searches.push(query);
      spend(5);
      return evidence((await hybridSearch(corpus, query)).hits);
    },
  });
  const events: ChatEvent[] = [];
  for await (const e of r.events) events.push(e);
  return { events, r, g, searches };
}

test('a weak site match gets the reviewed guide added as a cited source', async () => {
  // The site matching sends this to buyer requests; the knowledge base finds the e-NAM guide.
  const { p, seen } = fake(['e-NAM links APMC mandis so farmers can sell to more buyers. ']);
  const { events, r } = await run(ask('sell my crop online to buyers in other mandis'), p);
  expect(events[0]).toMatchObject({ type: 'meta', href: '/marketplace/requests' });
  const sources = events.filter((e) => e.type === 'source') as Extract<ChatEvent, { type: 'source' }>[];
  expect(sources[0]).toMatchObject({ href: '/schemes/e-nam', checked: '2026-12-16' });
  expect(sources[0].source).toMatch(/^https:/);
  expect(JSON.parse(seen.answerUser!).FACTS.map((f: { TOPIC: string }) => f.TOPIC).join()).toMatch(/e-NAM/);
  expect(JSON.parse(seen.toolUser!).FOUND).toMatch(/APMC/); // the tool step sees what was found
  expect(events.at(-1)).toMatchObject({ type: 'done' });
  expect(r.tokens()).toBe(5 + 12 + 48); // knowledge embedding + tool step + answer
});

test('numbers from knowledge facts may be used; others still stop the answer', async () => {
  const ok = await run(ask('subsidy for drip or sprinkler irrigation'), fake(['Micro-irrigation help varies by state. ']).p);
  expect(ok.events.at(-1)!.type).toBe('done');
  const bad = await run(ask('subsidy for drip or sprinkler irrigation'), fake(['You get 90% subsidy. ']).p);
  expect(bad.events.at(-1)).toMatchObject({ type: 'error', fallback: expect.stringMatching(/drip or sprinkler irrigation/) });
});

test('the model can reformulate the knowledge search once, not more', async () => {
  const again = (query: string): ToolCall => ({ name: 'search_knowledge', arguments: JSON.stringify({ query }) });
  const { p } = fake(['Organic clusters may give training. '], [again('organic farming cluster'), again('organic certification')]);
  const { searches, events } = await run(ask('जैविक खेती के लिए सहायता'), p);
  expect(searches).toEqual(['जैविक खेती के लिए सहायता', 'organic farming cluster']);
  // PKVY is cited once: either as the site's own answer or as a looked-up source.
  const cited = events.flatMap((e) => (e.type === 'meta' || e.type === 'source' ? [e.href] : []));
  expect(cited.filter((h) => h === '/schemes/pkvy')).toHaveLength(1);
});

test('more sections of a page already listed reach the answer, without listing the page twice', async () => {
  const { p, seen } = fake(['PM-KISAN pays ₹6,000 a year in instalments of ₹2,000. ']);
  const { events, searches } = await run(ask('How much money does PM-KISAN give every year?'), p);
  expect(searches).toHaveLength(1);
  expect(events.filter((e) => e.type === 'source' && e.href === '/schemes/pm-kisan')).toEqual([]);
  // The benefits section came from the knowledge base, so its amounts may be used.
  expect(seen.answerUser).toMatch(/6,000/);
  expect(events.at(-1)!.type).toBe('done');
});
