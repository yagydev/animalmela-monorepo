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

describe('Kisaan AI conversation and live data', () => {
  const original = { ...process.env };
  beforeEach(() => {
    delete process.env.DATA_GOV_IN_API_KEY;
    delete process.env.OPENWEATHER_API_KEY;
  });
  afterEach(() => {
    process.env = { ...original };
  });
  test('retains a crop, handles location changes and keeps MSP separate', async () => {
    const first = await (await ask('Wheat in Punjab')).json();
    const next = await (await ask('And in Haryana?', { context: first.context })).json();
    expect(next.text).toContain('Haryana');
    expect(next.text).not.toContain('Punjab');
    const prices = await (await ask('What is the current price?', { context: next.context })).json();
    expect(prices.text).toContain('Live market feed unavailable');
    expect(prices.text).toContain('MSP');
    expect(prices.href).toContain('state=Haryana');
  });
  test('localized scheme documents and Punjabi crop calendar', async () => {
    const first = await (await ask('फसल बीमा', { language: 'hi' })).json();
    expect(first.text).not.toMatch(/[A-Za-z]/);
    const docs = await (await ask('दस्तावेज', { language: 'hi', context: first.context })).json();
    expect(docs.text).toContain('बैंक');
    const pa = await (await ask('ਪੰਜਾਬ ਵਿੱਚ ਕਣਕ', { language: 'pa' })).json();
    expect(pa.text).toContain('ਬਿਜਾਈ');
    expect(pa.text).toContain('ਅਕਤੂਬਰ');
  });
  test('uses dated matching reports only, never passing user text to the market provider', async () => {
    process.env.DATA_GOV_IN_API_KEY = 'test';
    const row = {
      state: 'Punjab',
      market: 'Test market',
      district: 'Ludhiana',
      commodity: 'Wheat',
      variety: 'Test',
      modal_price: 2200,
      min_price: 2100,
      max_price: 2300,
      arrival_date: '01/02/2025',
    };
    const remote = jest
      .spyOn(global, 'fetch')
      .mockResolvedValueOnce(
        Response.json({ records: [row, { ...row, state: 'Other', market: 'Wrong market' }] }),
      );
    const result = await (await ask('Wheat price in Punjab', { city: 'Ludhiana' })).json();
    expect(result.text).toContain('Historical · 2025-02-01');
    expect(result.text).toContain('₹2200');
    expect(result.text).not.toContain('Wrong market');
    expect(new URL(String(remote.mock.calls[0][0])).searchParams.get('filters[district]')).toBe(
      'Ludhiana',
    );
  });
  test('umbrella question uses a town-centre forecast without keys and omits private text', async () => {
    const time = new Date(Date.now() + 86400000).toISOString();
    const remote = jest
      .spyOn(global, 'fetch')
      .mockResolvedValueOnce(
        Response.json({
          properties: {
            timeseries: [
              {
                time,
                data: {
                  instant: { details: { air_temperature: 22, relative_humidity: 50, wind_speed: 2 } },
                  next_1_hours: { details: { precipitation_amount: 3 } },
                },
              },
            ],
          },
        }),
      );
    const result = await (await ask('Do I need an umbrella in Ludhiana tomorrow?')).json();
    expect(result.provider).toBe('MET Norway');
    expect(result.text).toContain('3.0 mm');
    expect(String(remote.mock.calls[0][0])).not.toContain('umbrella');
  });
  test('constrains consented photo output and never renders arbitrary model content', async () => {
    const remote = jest
      .spyOn(global, 'fetch')
      .mockResolvedValueOnce(
        Response.json({ content: [{ text: 'yellowing, spots, unsafe extra instructions' }] }),
      );
    const result = await (await ask('Crop photo', { consent: true, image: '/9j/AAAA' })).json();
    expect(result.text).toContain('Possible spots');
    expect(result.text).not.toContain('unsafe');
    expect(remote).toHaveBeenCalledTimes(1);
  });
  test('AI ranking can select only passages in a checked source', async () => {
    const remote = jest
      .spyOn(global, 'fetch')
      .mockResolvedValueOnce(Response.json({ content: [{ text: '2,0,1' }] }));
    const result = await (await ask('PM-KISAN documents', { consent: true })).json();
    expect(result.text).toMatch(/^Savings bank account/);
    expect(result.source).toMatch(/^https:/);
    expect(remote).toHaveBeenCalledTimes(1);
  });
  test('sensitive requests route to expert support even with previous context', async () => {
    const remote = jest.spyOn(global, 'fetch').mockRejectedValue(new Error());
    const result = await (
      await ask('pesticide dose for rice', { context: { intent: 'wheat' }, consent: true })
    ).json();
    expect(result.href).toBe('/contact');
    expect(remote).not.toHaveBeenCalled();
  });
});

test('retrieval builds an answer exclusively from evidence, ignoring fabricated references', async () => {
  const fetcher = jest
    .spyOn(global, 'fetch')
    .mockResolvedValueOnce(Response.json({ content: [{ text: '1,999,1' }] }));
  const response = await (await ask('Tell me about PM-KISAN', { consent: true })).json();
  const sent = JSON.parse(String(fetcher.mock.calls[0][1]?.body));
  const facts = JSON.parse(sent.messages[0].content).facts;
  expect(facts.length).toBeGreaterThan(4);
  expect(response.text.split('\n')[0]).toBe(facts[1]);
  expect(response.text).not.toContain('999');
});
test('availability errors are explicit and do not block the checked guide', async () => {
  jest.spyOn(global, 'fetch').mockRejectedValue(new Error('provider offline'));
  const response = await (await ask('PM-KISAN', { consent: true })).json();
  expect(response.unavailable).toBe(true);
  expect(response.href).toBe('/schemes/pm-kisan');
});
