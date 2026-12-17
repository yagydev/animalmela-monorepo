import { runTools } from '../../lib/ai/tools';

// Real answer code for the lookups that need no network.
test('calendar and scheme lookups return the checked local facts', async () => {
  const remote = jest.spyOn(global, 'fetch').mockRejectedValue(new Error('no network in tests'));
  const results = await runTools(
    [
      { name: 'crop_calendar', arguments: JSON.stringify({ crop: 'wheat', state: 'PB' }) },
      { name: 'scheme_guide', arguments: JSON.stringify({ scheme: 'pmfby' }) },
    ],
    { question: 'When to sow wheat, and is there crop insurance?', language: 'hi' },
  );
  expect(results.map((r) => [r.name, r.reply.matched])).toEqual([
    ['crop_calendar', true],
    ['scheme_guide', true],
  ]);
  expect(results[0].reply.text).not.toMatch(/₹/); // calendar, not a price report
  expect(results[1].reply).toMatchObject({ href: '/schemes/pmfby', source: expect.stringMatching(/^https:/) });
  expect(remote).not.toHaveBeenCalled();
  remote.mockRestore();
});
