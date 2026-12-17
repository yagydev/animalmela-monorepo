import { forecastSummary } from '../lib/kisaan/forecastSummary';
import { topic } from '../lib/kisaan/language';
import { townIn } from '../lib/kisaan/weather';
const now = Date.parse('2026-12-17T12:00:00+05:30');
const slots = Array.from({ length: 8 }, (_, i) => ({
  day: '2026-12-18',
  at: now + (13 + 3 * i) * 3600000,
  temp: i ? 22.13 : 9.93,
  wind: 14,
  humidity: 50,
  probability: 0,
  rain: 0,
  description: 'clear',
}));
test('answers the Mathura rain question in plain language', () => {
  const q = 'ain tomorrow in mathura?';
  expect(topic(q)).toBe('weather');
  expect(townIn(q)).toBe('Mathura');
  expect(forecastSummary('Mathura', slots, 'en', now)).toBe(
    'Rain looks unlikely in Mathura tomorrow. Temperatures should be between 10°C and 22°C. Winds could reach 14 km/h.',
  );
});
test('accounts for precipitation probability even without a rainfall amount', () => {
  const text = forecastSummary('Mathura', [{ ...slots[0], probability: 70 }], 'en', now);
  expect(text).toContain('Rain is possible');
  expect(text).toContain('only part');
  expect(text).not.toContain('0.0 mm');
});
test.each(['hi', 'pa'] as const)('localizes the rain answer in %s', (lang) => {
  const name = lang === 'hi' ? 'मथुरा' : 'ਮਥੁਰਾ';
  expect(townIn(name)).toBe('Mathura');
  const text = forecastSummary(name, [{ ...slots[0], rain: 2.5, probability: null }], lang, now);
  expect(text).toContain('2.5');
  expect(text).toContain(lang === 'hi' ? 'बारिश' : 'ਮੀਂਹ');
  expect(text).not.toContain('Forecast');
});
