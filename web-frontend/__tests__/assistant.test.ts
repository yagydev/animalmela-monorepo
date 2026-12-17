import sharp from 'sharp';
import { POST as livestock } from '../src/app/api/marketplace/livestock/ai/route';
import { NextRequest } from 'next/server';
import { GET, POST } from '../src/app/api/assistant/route';

jest.mock('../lib/rateLimit', () => ({ checkRateLimit: () => null }));
jest.mock('../lib/usage', () => ({ countEvent: jest.fn() }));
const originalKey = process.env.OPENAI_API_KEY;
beforeEach(() => {
  process.env.OPENAI_API_KEY = 'test-only';
});
afterEach(() => {
  jest.restoreAllMocks();
  if (originalKey === undefined) delete process.env.OPENAI_API_KEY;
  else process.env.OPENAI_API_KEY = originalKey;
});
function modelReply(text: string) {
  return Response.json({
    status: 'completed',
    output: [{ type: 'message', content: [{ type: 'output_text', text }] }],
  });
}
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
    remote.mockResolvedValueOnce(modelReply(text));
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
    const prices = await (
      await ask('What is the current price?', { context: next.context })
    ).json();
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
    const remote = jest.spyOn(global, 'fetch').mockResolvedValueOnce(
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
  test('blank and invalid photos request a retake without contacting OpenAI', async () => {
    const remote = jest.spyOn(global, 'fetch').mockRejectedValue(new Error());
    const blank = await sharp({
      create: { width: 128, height: 128, channels: 3, background: 'white' },
    })
      .jpeg()
      .toBuffer();
    for (const image of [blank.toString('base64'), '/9j/AAAA']) {
      const result = await (await ask('Crop photo', { consent: true, image })).json();
      expect(result.text).toContain('Unclear image');
    }
    expect(remote).not.toHaveBeenCalled();
  });
  test('constrains consented photo output and never renders arbitrary model content', async () => {
    const remote = jest
      .spyOn(global, 'fetch')
      .mockResolvedValueOnce(modelReply('yellowing, spots, unsafe extra instructions'));
    const pixels = Buffer.alloc(4096, 255);
    pixels.fill(0, 0, 2048);
    const image = (
      await sharp(pixels, { raw: { width: 64, height: 64, channels: 1 } })
        .jpeg()
        .toBuffer()
    ).toString('base64');
    const result = await (await ask('Crop photo', { consent: true, image })).json();
    const [url, options] = remote.mock.calls[0];
    expect(url).toBe('https://api.openai.com/v1/responses');
    expect(new Headers(options?.headers).get('authorization')).toBe('Bearer test-only');
    const request = JSON.parse(String(options?.body));
    expect(request.store).toBe(false);
    expect(request.input[0].content[1].image_url).toBe('data:image/jpeg;base64,' + image);
    expect(result.text).toContain('Possible spots');
    expect(result.text).not.toContain('unsafe');
    expect(remote).toHaveBeenCalledTimes(1);
  });
  test('AI ranking can select only passages in a checked source', async () => {
    const remote = jest.spyOn(global, 'fetch').mockResolvedValueOnce(modelReply('2,0,1'));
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
  const fetcher = jest.spyOn(global, 'fetch').mockResolvedValueOnce(modelReply('1,999,1'));
  const response = await (await ask('Tell me about PM-KISAN', { consent: true })).json();
  const sent = JSON.parse(String(fetcher.mock.calls[0][1]?.body));
  const facts = JSON.parse(sent.input[0].content).facts;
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
test('missing OpenAI key disables photo processing and retains guide search', async () => {
  delete process.env.OPENAI_API_KEY;
  const remote = jest.spyOn(global, 'fetch').mockRejectedValue(new Error());
  expect((await GET().json()).ai).toBe(false);
  expect((await ask('photo', { consent: true, image: '/9j/AAAA' })).status).toBe(503);
  expect((await (await ask('PM-KISAN', { consent: true })).json()).matched).toBe(true);
  expect(remote).not.toHaveBeenCalled();
});
test('an incomplete response cannot select a topic', async () => {
  jest.spyOn(global, 'fetch').mockResolvedValueOnce(
    Response.json({
      status: 'incomplete',
      output: [{ type: 'message', content: [{ type: 'output_text', text: 'weather' }] }],
    }),
  );
  expect(await (await ask('xyz', { consent: true })).json()).toMatchObject({
    unavailable: true,
    matched: false,
  });
});
test('livestock assistant uses the shared OpenAI client with listing context as user data', async () => {
  const remote = jest
    .spyOn(global, 'fetch')
    .mockResolvedValueOnce(modelReply('Check the ear tag.'));
  const response = await livestock(
    new NextRequest('http://localhost/api/marketplace/livestock/ai', {
      method: 'POST',
      body: JSON.stringify({ message: 'What should I check?', context: 'Murrah' }),
    }),
  );
  expect(await response.json()).toEqual({ success: true, reply: 'Check the ear tag.' });
  const payload = JSON.parse(String(remote.mock.calls[0][1]?.body));
  expect(payload.instructions).not.toContain('Murrah');
  expect(payload.input[0].content).toContain('Murrah');
});
