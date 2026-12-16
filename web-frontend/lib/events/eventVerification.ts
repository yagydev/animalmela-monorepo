import type { CmsEventListItem, EventVerification } from '@/lib/cmsEventTypes';

/**
 * Event verification rules from the website improvement plan: every time-sensitive record has a
 * source, a verification date and an expiry policy, and nothing unverified is presented as confirmed.
 *
 * Pure functions only (no DB, no React), so listings, detail pages, structured data and the sitemap
 * all apply the same rules.
 */

export const EVENT_STATUSES = ['confirmed', 'tentative', 'postponed', 'cancelled'] as const;
export type EventStatus = (typeof EVENT_STATUSES)[number];

/** A check older than this, on an event that hasn't ended, is shown as possibly out of date. */
export const VERIFICATION_MAX_AGE_DAYS = 90;

const DAY_MS = 24 * 60 * 60 * 1000;

export type EventTrust = {
  /** What the organiser has said about the event. Unknown when nobody has checked. */
  status: EventStatus | 'unverified';
  /** The organiser (or an official source) confirmed the dates. Required for structured data and year pages. */
  datesConfirmed: boolean;
  /** Only the usual month is known (e.g. recurring melas from the seed list): show the month, never a day. */
  datesApproximate: boolean;
  lastVerified: Date | null;
  /** Checked, but more than VERIFICATION_MAX_AGE_DAYS ago and the event is not over yet. */
  stale: boolean;
  officialSourceUrl?: string;
  registrationUrl?: string;
  organiserName?: string;
};

function validDate(v: unknown): Date | null {
  if (!v) return null;
  const d = new Date(v as string);
  return Number.isNaN(d.getTime()) ? null : d;
}

/** Only http(s) links are shown or followed; anything else is dropped. */
export function safeHttpUrl(v: unknown): string | undefined {
  if (typeof v !== 'string' || !v.trim()) return undefined;
  try {
    const u = new URL(v.trim());
    return u.protocol === 'https:' || u.protocol === 'http:' ? u.toString() : undefined;
  } catch {
    return undefined;
  }
}

export function eventEnd(e: Pick<CmsEventListItem, 'date' | 'endDate'>): Date | null {
  return validDate(e.endDate) ?? validDate(e.date);
}

function startOfDay(d: Date) {
  const x = new Date(d);
  x.setHours(0, 0, 0, 0);
  return x;
}

/** A multi-day mela is not past until its last day is over. Events without a date are never past. */
export function isPastEvent(e: Pick<CmsEventListItem, 'date' | 'endDate'>, now = new Date()): boolean {
  const end = eventEnd(e);
  return !!end && end < startOfDay(now);
}

export function getEventTrust(e: Pick<CmsEventListItem, 'date' | 'endDate' | 'verification'>, now = new Date()): EventTrust {
  const v: EventVerification = e.verification ?? {};
  const lastVerified = validDate(v.lastVerified);
  const status: EventTrust['status'] =
    v.eventStatus && (EVENT_STATUSES as readonly string[]).includes(v.eventStatus)
      ? (v.eventStatus as EventStatus)
      : 'unverified';
  // Dates count as confirmed only when someone said so; an organiser saying "confirmed" also confirms them.
  const datesConfirmed = v.datesConfirmed === true || (v.datesConfirmed !== false && status === 'confirmed');
  const stale =
    !!lastVerified &&
    !isPastEvent(e, now) &&
    now.getTime() - lastVerified.getTime() > VERIFICATION_MAX_AGE_DAYS * DAY_MS;

  return {
    status,
    datesConfirmed,
    datesApproximate: v.datesConfirmed === false,
    lastVerified,
    stale,
    officialSourceUrl: safeHttpUrl(v.officialSourceUrl),
    registrationUrl: safeHttpUrl(v.registrationUrl),
    organiserName: v.organiserName?.trim() || undefined,
  };
}

/**
 * Search engines get Event structured data only for events whose dates are known and that are
 * still happening: no invented dates, no cancelled melas advertised as scheduled.
 */
export function shouldEmitEventStructuredData(e: Pick<CmsEventListItem, 'date' | 'endDate' | 'verification'>): boolean {
  const trust = getEventTrust(e);
  return trust.datesConfirmed && trust.status !== 'cancelled';
}

export const SCHEMA_EVENT_STATUS: Record<EventStatus | 'unverified', string> = {
  confirmed: 'https://schema.org/EventScheduled',
  tentative: 'https://schema.org/EventScheduled',
  unverified: 'https://schema.org/EventScheduled',
  postponed: 'https://schema.org/EventPostponed',
  cancelled: 'https://schema.org/EventCancelled',
};

// ---------------------------------------------------------------------------
// Location and year pages: /events/<state>, /events/<state>/<city>, /events/<year>
// ---------------------------------------------------------------------------

export function placeSlug(name: string): string {
  return name
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/&/g, ' and ')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

export const YEAR_SLUG = /^(19|20)\d{2}$/;

export type PlaceGroup = { slug: string; name: string; events: CmsEventListItem[] };

function groupBy(events: CmsEventListItem[], pick: (e: CmsEventListItem) => string | undefined): PlaceGroup[] {
  const groups = new Map<string, PlaceGroup>();
  for (const e of events) {
    const name = pick(e)?.trim();
    if (!name) continue;
    const slug = placeSlug(name);
    if (!slug) continue;
    const g = groups.get(slug) ?? { slug, name, events: [] };
    g.events.push(e);
    groups.set(slug, g);
  }
  return Array.from(groups.values()).sort((a, b) => a.name.localeCompare(b.name));
}

export function groupEventsByState(events: CmsEventListItem[]): PlaceGroup[] {
  return groupBy(events, (e) => e.location?.state);
}

export function groupEventsByCity(events: CmsEventListItem[]): PlaceGroup[] {
  return groupBy(events, (e) => e.location?.city);
}

/**
 * Years an event can be filed under. Only events with confirmed dates count: a seed mela "usually
 * held in January" has no year of its own, and listing it under one would repeat an invented date.
 */
export function eventYears(events: CmsEventListItem[]): number[] {
  const years = new Set<number>();
  for (const e of events) {
    const start = validDate(e.date);
    if (start && getEventTrust(e).datesConfirmed) years.add(start.getFullYear());
  }
  return Array.from(years).sort((a, b) => a - b);
}

export function eventsInYear(events: CmsEventListItem[], year: number): CmsEventListItem[] {
  return events.filter((e) => {
    const start = validDate(e.date);
    return !!start && start.getFullYear() === year && getEventTrust(e).datesConfirmed;
  });
}

/** Upcoming first (soonest first), then past (most recent first). */
export function sortForPlacePage(events: CmsEventListItem[], now = new Date()) {
  const time = (e: CmsEventListItem) => validDate(e.date)?.getTime() ?? Number.MAX_SAFE_INTEGER;
  const upcoming = events.filter((e) => !isPastEvent(e, now)).sort((a, b) => time(a) - time(b));
  const past = events.filter((e) => isPastEvent(e, now)).sort((a, b) => time(b) - time(a));
  return { upcoming, past };
}

// ---------------------------------------------------------------------------
// Editor input (admin "Verify" form → PUT /api/cms/events/[id])
// ---------------------------------------------------------------------------

function cleanText(v: unknown, max = 200): string | undefined {
  if (typeof v !== 'string') return undefined;
  const s = v.replace(/\s+/g, ' ').trim();
  return s ? s.slice(0, max) : undefined;
}

/**
 * Normalises what an editor submits. The server, not the browser, records when and by whom the
 * event was checked, so `lastVerified` can't be backdated or faked from the client.
 */
export function sanitizeVerificationInput(raw: unknown, verifiedBy: string, now = new Date()): EventVerification {
  const r = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
  const status = typeof r.eventStatus === 'string' && (EVENT_STATUSES as readonly string[]).includes(r.eventStatus)
    ? r.eventStatus
    : undefined;
  if (!status) throw new Error('eventStatus must be one of: ' + EVENT_STATUSES.join(', '));

  const email = cleanText(r.contactEmail, 120);
  const phone = cleanText(r.contactPhone, 30);
  const out: EventVerification = {
    eventStatus: status,
    datesConfirmed: r.datesConfirmed === true,
    organiserName: cleanText(r.organiserName),
    officialSourceUrl: safeHttpUrl(r.officialSourceUrl),
    registrationUrl: safeHttpUrl(r.registrationUrl),
    entryFee: cleanText(r.entryFee, 120),
    hours: cleanText(r.hours, 120),
    contactPhone: phone && /^[+\d][\d\s-]{6,}$/.test(phone) ? phone : undefined,
    contactEmail: email && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ? email : undefined,
    lastVerified: now.toISOString(),
    verifiedBy,
  };
  if (!out.officialSourceUrl) throw new Error('officialSourceUrl (an http/https link to where the details were checked) is required');
  return Object.fromEntries(Object.entries(out).filter(([, v]) => v !== undefined)) as EventVerification;
}
