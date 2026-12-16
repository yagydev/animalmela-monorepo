import {
  eventsInYear,
  eventYears,
  getEventTrust,
  groupEventsByCity,
  groupEventsByState,
  isPastEvent,
  placeSlug,
  sanitizeVerificationInput,
  shouldEmitEventStructuredData,
  sortForPlacePage,
  VERIFICATION_MAX_AGE_DAYS,
} from '../../lib/events/eventVerification';
import { getStaticMelaEventsForListing } from '../../lib/melaStaticFallback';
import type { CmsEventListItem } from '../../lib/cmsEventTypes';

const NOW = new Date('2027-03-01T10:00:00Z');
const daysAgo = (n: number) => new Date(NOW.getTime() - n * 864e5).toISOString();

const ev = (over: Partial<CmsEventListItem>): CmsEventListItem => ({
  title: 'Mela',
  slug: 'mela',
  date: '2027-04-10',
  endDate: '2027-04-12',
  location: { name: 'Mandi', city: 'Karnal', state: 'Haryana' },
  ...over,
});

describe('getEventTrust', () => {
  it('treats an event nobody has checked as unverified, with dates not confirmed', () => {
    const t = getEventTrust(ev({}), NOW);
    expect(t).toMatchObject({ status: 'unverified', datesConfirmed: false, datesApproximate: false, lastVerified: null, stale: false });
  });

  it('confirmed status confirms the dates unless the editor said otherwise', () => {
    expect(getEventTrust(ev({ verification: { eventStatus: 'confirmed' } }), NOW).datesConfirmed).toBe(true);
    expect(getEventTrust(ev({ verification: { eventStatus: 'confirmed', datesConfirmed: false } }), NOW).datesConfirmed).toBe(false);
    expect(getEventTrust(ev({ verification: { eventStatus: 'tentative', datesConfirmed: true } }), NOW).datesConfirmed).toBe(true);
  });

  it('ignores unknown statuses and non-http links', () => {
    const t = getEventTrust(
      ev({ verification: { eventStatus: 'happening!!', officialSourceUrl: 'javascript:alert(1)', registrationUrl: 'https://pau.edu/mela' } }),
      NOW
    );
    expect(t.status).toBe('unverified');
    expect(t.officialSourceUrl).toBeUndefined();
    expect(t.registrationUrl).toBe('https://pau.edu/mela');
  });

  it(`marks a check older than ${VERIFICATION_MAX_AGE_DAYS} days as stale, but only while the event is not over`, () => {
    const old = { eventStatus: 'confirmed', lastVerified: daysAgo(VERIFICATION_MAX_AGE_DAYS + 1) };
    expect(getEventTrust(ev({ verification: old }), NOW).stale).toBe(true);
    expect(getEventTrust(ev({ verification: { ...old, lastVerified: daysAgo(10) } }), NOW).stale).toBe(false);
    expect(getEventTrust(ev({ date: '2026-01-01', endDate: '2026-01-02', verification: old }), NOW).stale).toBe(false);
  });
});

describe('isPastEvent', () => {
  it('keeps a multi-day mela current until its last day is over', () => {
    expect(isPastEvent(ev({ date: '2027-02-27', endDate: '2027-03-01' }), NOW)).toBe(false);
    expect(isPastEvent(ev({ date: '2027-02-20', endDate: '2027-02-22' }), NOW)).toBe(true);
    expect(isPastEvent(ev({ date: undefined, endDate: undefined }), NOW)).toBe(false);
  });
});

describe('structured data rules', () => {
  it('needs confirmed dates and a non-cancelled event', () => {
    expect(shouldEmitEventStructuredData(ev({}))).toBe(false);
    expect(shouldEmitEventStructuredData(ev({ verification: { eventStatus: 'confirmed' } }))).toBe(true);
    expect(shouldEmitEventStructuredData(ev({ verification: { eventStatus: 'cancelled', datesConfirmed: true } }))).toBe(false);
  });

  it('never emits the invented dates of the seed mela list', () => {
    const seed = getStaticMelaEventsForListing();
    expect(seed.length).toBeGreaterThan(0);
    for (const e of seed) {
      expect(getEventTrust(e).datesApproximate).toBe(true);
      expect(shouldEmitEventStructuredData(e)).toBe(false);
      expect(e.description).not.toMatch(/visitors/i);
    }
    expect(eventYears(seed)).toEqual([]);
  });
});

describe('state, city and year pages', () => {
  const events = [
    ev({ slug: 'a', location: { state: 'Uttar Pradesh', city: 'Mathura' }, verification: { eventStatus: 'confirmed' } }),
    ev({ slug: 'b', location: { state: 'Uttar Pradesh', city: 'Meerut' }, date: '2028-01-05', endDate: '2028-01-06', verification: { eventStatus: 'confirmed' } }),
    ev({ slug: 'c', location: { state: 'Tamil Nadu', city: 'Coimbatore' } }),
  ];

  it('slugs places for URLs', () => {
    expect(placeSlug('Uttar Pradesh')).toBe('uttar-pradesh');
    expect(placeSlug('Jammu & Kashmir')).toBe('jammu-and-kashmir');
    expect(placeSlug('  Dadra and Nagar Haveli ')).toBe('dadra-and-nagar-haveli');
  });

  it('groups only states and cities that have events', () => {
    const states = groupEventsByState(events);
    expect(states.map((s) => [s.slug, s.events.length])).toEqual([
      ['tamil-nadu', 1],
      ['uttar-pradesh', 2],
    ]);
    expect(groupEventsByCity(states[1].events).map((c) => c.slug)).toEqual(['mathura', 'meerut']);
  });

  it('files only events with confirmed dates under a year', () => {
    expect(eventYears(events)).toEqual([2027, 2028]);
    expect(eventsInYear(events, 2027).map((e) => e.slug)).toEqual(['a']);
  });

  it('lists upcoming events soonest first, then past ones most recent first', () => {
    const { upcoming, past } = sortForPlacePage(
      [
        ev({ slug: 'later', date: '2027-06-01', endDate: '2027-06-01' }),
        ev({ slug: 'soon', date: '2027-03-05', endDate: '2027-03-05' }),
        ev({ slug: 'old', date: '2026-01-01', endDate: '2026-01-01' }),
        ev({ slug: 'recent', date: '2027-02-01', endDate: '2027-02-01' }),
      ],
      NOW
    );
    expect(upcoming.map((e) => e.slug)).toEqual(['soon', 'later']);
    expect(past.map((e) => e.slug)).toEqual(['recent', 'old']);
  });
});

describe('sanitizeVerificationInput', () => {
  it('stamps who checked and when, and drops invalid fields', () => {
    const v = sanitizeVerificationInput(
      {
        eventStatus: 'confirmed',
        datesConfirmed: true,
        officialSourceUrl: 'https://www.pau.edu/kisan-mela',
        registrationUrl: 'ftp://nope',
        contactEmail: 'not-an-email',
        contactPhone: '+91 98765 43210',
        organiserName: '  Punjab   Agricultural University ',
        lastVerified: '2001-01-01',
        verifiedBy: 'someone-else',
      },
      'admin-1',
      NOW
    );
    expect(v).toEqual({
      eventStatus: 'confirmed',
      datesConfirmed: true,
      officialSourceUrl: 'https://www.pau.edu/kisan-mela',
      contactPhone: '+91 98765 43210',
      organiserName: 'Punjab Agricultural University',
      lastVerified: NOW.toISOString(),
      verifiedBy: 'admin-1',
    });
  });

  it('requires a valid status and a source link', () => {
    expect(() => sanitizeVerificationInput({ officialSourceUrl: 'https://x.in' }, 'a')).toThrow(/eventStatus/);
    expect(() => sanitizeVerificationInput({ eventStatus: 'confirmed' }, 'a')).toThrow(/officialSourceUrl/);
  });
});
