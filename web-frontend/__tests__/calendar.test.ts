import { eventCalendar } from '../lib/events/calendar';
import { GET } from '../src/app/api/events/[slug]/calendar/route';
import { fetchPublishedEventBySlug } from '../lib/cmsEvents';

jest.mock('../lib/cmsEvents', () => ({ fetchPublishedEventBySlug: jest.fn() }));
const now = new Date('2027-01-01T03:00:00Z');
const event = {
  title: 'किसान मेला',
  date: '2027-01-30T18:30:00Z',
  endDate: '2027-02-02',
  verification: { eventStatus: 'confirmed', lastVerified: '2026-12-31' },
};

test('calendar covers the entire India date range and includes an alarm', () => {
  const file = eventCalendar(event, 'fair', now);
  expect(file).toContain('DTSTART;VALUE=DATE:20270131');
  expect(file).toContain('DTEND;VALUE=DATE:20270203');
  expect(file).toContain('TRIGGER:-P1D');
  expect(eventCalendar({ ...event, endDate: undefined }, 'fair', now)).toContain(
    'DTEND;VALUE=DATE:20270201',
  );
});
test('long Hindi titles are folded by byte count and cannot add calendar properties', () => {
  const title = event.title.repeat(12) + ',;\r\nATTENDEE:test';
  const file = eventCalendar({ ...event, title }, 'fair', now)!;
  expect(file.split('\r\n').every((line) => Buffer.byteLength(line) <= 75)).toBe(true);
  expect(file.replace(/\r\n /g, '')).toContain(event.title.repeat(12) + '\\,\\;\\nATTENDEE:test');
});
test.each(['tentative', 'postponed', 'cancelled', 'unverified'])('blocks %s', (eventStatus) => {
  expect(
    eventCalendar({ ...event, verification: { eventStatus, datesConfirmed: true } }, 'fair', now),
  ).toBeNull();
});
test('blocks stale, approximate, malformed and ended events', () => {
  for (const patch of [{ lastVerified: '2025-01-01' }, { datesConfirmed: false }]) {
    expect(
      eventCalendar({ ...event, verification: { ...event.verification, ...patch } }, 'fair', now),
    ).toBeNull();
  }
  for (const endDate of ['bad', '2027-01-01']) {
    expect(eventCalendar({ ...event, endDate }, 'fair', now)).toBeNull();
  }
  expect(eventCalendar(event, 'fair', new Date('2027-02-02T18:30:00Z'))).toBeNull();
});
test('download checks publication again on every request', async () => {
  const request = new Request('https://example.com/api/events/fair/calendar');
  const context = { params: Promise.resolve({ slug: 'fair' }) };
  jest
    .mocked(fetchPublishedEventBySlug)
    .mockResolvedValueOnce({
      ...event,
      date: '2099-01-01',
      endDate: undefined,
      verification: { eventStatus: 'confirmed' },
    })
    .mockResolvedValueOnce(null);
  const response = await GET(request, context);
  expect(response.headers.get('Content-Type')).toContain('text/calendar');
  expect(response.headers.get('Cache-Control')).toBe('no-store');
  expect((await GET(request, context)).status).toBe(404);
});
