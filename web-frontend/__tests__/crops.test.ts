import { cropKeys, describe, includesMonth, matches, regions, seasons } from '../lib/crops';
import { activeGroupId } from '../src/config/megaMenu';

test('calendar windows are inclusive across New Year and preserve missing months', () => {
  expect([12, 1, 2, 3].map(m => includesMonth([12, 2], m))).toEqual([true, true, true, false]);
  expect(includesMonth(null, 1)).toBe(false);
  expect(describe([10, 10])).toBe('Oct');
  expect(describe([11, 1])).toBe('Nov–Jan');
  expect(describe(null)).toBe('Not reported');
});

test('all crops have cited, distinct seasons with valid months', () => {
  expect(new Set(seasons.map(row => row.crop))).toEqual(new Set(cropKeys));
  expect(new Set(seasons.map(row => row.state))).toEqual(new Set(regions));
  expect(new Set(seasons.map(r => [r.crop, r.state, r.season].join(':'))).size).toBe(seasons.length);
  for (const row of seasons) {
    expect(row.page).toBeGreaterThanOrEqual(443);
    expect(row.page).toBeLessThanOrEqual(467);
    for (const month of [...(row.sow || []), ...row.harvest]) {
      expect(Number.isInteger(month) && month >= 1 && month <= 12).toBe(true);
    }
    expect(activeGroupId('/crops/' + row.crop)).toBe('learning');
  }
});

test('activity filtering separates multiple maize seasons and excludes unknown planting dates', () => {
  const maize = seasons.filter(r => r.crop === 'maize' && r.state === 'UP');
  expect(maize.filter(r => matches(r, 3, 'sow')).map(r => r.season)).toEqual(['Spring']);
  expect(maize.filter(r => matches(r, 3, 'harvest')).map(r => r.season)).toEqual(['Rabi']);
  const potato = seasons.find(r => r.crop === 'potato' && r.state === 'PB')!;
  expect(matches(potato, 0, 'sow')).toBe(false);
  expect(matches(potato, 1, 'harvest')).toBe(true);
});
