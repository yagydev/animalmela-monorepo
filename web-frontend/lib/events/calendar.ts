import type { CmsEventListItem } from '../cmsEventTypes';
import { absoluteUrl } from '../seo/site';
import { getEventTrust } from './eventVerification';

const day = 86400000;
function indiaDate(date: Date) {
  return new Date(date.getTime() + 330 * 60000).toISOString().slice(0, 10).replace(/-/g, '');
}

export function calendarDates(event: CmsEventListItem, now = new Date()) {
  const trust = getEventTrust(event, now);
  if (
    !event.title?.trim() ||
    !event.date ||
    trust.status !== 'confirmed' ||
    !trust.datesConfirmed ||
    trust.stale
  )
    return null;
  const start = new Date(event.date);
  const end = new Date(event.endDate || event.date);
  if (
    !Number.isFinite(+start) ||
    !Number.isFinite(+end) ||
    end < start ||
    indiaDate(end) < indiaDate(now)
  )
    return null;
  // All-day iCalendar ranges end on the first day outside the event.
  return { start: indiaDate(start), exclusiveEnd: indiaDate(new Date(+end + day)) };
}

function escapeText(value: string) {
  return value.replace(/[\\,;]/g, '\\$&').replace(/\r\n?|\n/g, '\\n');
}

// RFC 5545 limits physical lines to 75 octets, including continuation spaces.
function fold(line: string) {
  let bytes = 0;
  let output = '';
  for (const char of line) {
    const size = Buffer.byteLength(char);
    if (bytes + size > 75) {
      output += '\r\n ';
      bytes = 1;
    }
    output += char;
    bytes += size;
  }
  return output;
}

export function eventCalendar(event: CmsEventListItem, slug: string, now = new Date()) {
  const dates = calendarDates(event, now);
  if (!dates) return null;
  const loc = event.location;
  const location = [loc?.name, loc?.address, loc?.city, loc?.state].filter(Boolean).join(', ');
  const url = absoluteUrl('/events/' + encodeURIComponent(slug));
  const description = [event.verification?.hours, 'Check the latest dates before travelling:', url]
    .filter(Boolean)
    .join('\n');
  return [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Kisaan Mela//Events//EN',
    'BEGIN:VEVENT',
    'UID:' + encodeURIComponent(slug) + '@kisaanmela.com',
    'DTSTAMP:' +
      now
        .toISOString()
        .replace(/[-:]/g, '')
        .replace(/\.\d+Z$/, 'Z'),
    'DTSTART;VALUE=DATE:' + dates.start,
    'DTEND;VALUE=DATE:' + dates.exclusiveEnd,
    'SUMMARY:' + escapeText(event.title!),
    'DESCRIPTION:' + escapeText(description),
    ...(location ? ['LOCATION:' + escapeText(location)] : []),
    'URL:' + url,
    'BEGIN:VALARM',
    'ACTION:DISPLAY',
    'TRIGGER:-P1D',
    'DESCRIPTION:' + escapeText(event.title!),
    'END:VALARM',
    'END:VEVENT',
    'END:VCALENDAR',
    '',
  ]
    .map(fold)
    .join('\r\n');
}
