'use client';

import Link from 'next/link';
import { useTranslation } from '@/lib/useTranslation';
import type { CmsEventListItem } from '@/lib/cmsEvents';
import { getEventTrust, type EventTrust } from '@/lib/events/eventVerification';

const STATUS_STYLE: Record<EventTrust['status'], string> = {
  confirmed: 'bg-green-100 text-green-900',
  tentative: 'bg-amber-100 text-amber-900',
  postponed: 'bg-orange-100 text-orange-900',
  cancelled: 'bg-red-100 text-red-900',
  unverified: 'bg-gray-100 text-gray-700',
};

export function EventStatusBadge({ trust }: { trust: EventTrust }) {
  const { t } = useTranslation();
  return (
    <span className={`rounded-md px-2 py-0.5 text-xs font-semibold ${STATUS_STYLE[trust.status]}`}>
      {t(`events.status.${trust.status}`)}
    </span>
  );
}

function formatVisitors(n: number | undefined, locale: string) {
  if (n == null || Number.isNaN(n)) return null;
  return n.toLocaleString(locale);
}

export function EventCard({ event }: { event: CmsEventListItem }) {
  const { t, i18n } = useTranslation();
  const locale = i18n.language?.startsWith('hi') ? 'hi-IN' : 'en-IN';
  const trust = getEventTrust(event);
  // Attendance figures from the seed list are estimates nobody has checked: show them only once verified.
  const visitors = trust.lastVerified ? formatVisitors(event.melaMeta?.visitors, locale) : null;
  const href = event.slug ? `/events/${event.slug}` : '/events/upcoming';
  const dateStr = !event.date
    ? t('events.dateTba')
    : trust.datesApproximate
      ? t('events.usuallyIn', { month: new Date(event.date).toLocaleDateString(locale, { month: 'long' }) })
      : new Date(event.date).toLocaleDateString(locale, { day: 'numeric', month: 'short', year: 'numeric' });
  const endStr =
    !trust.datesApproximate &&
    event.endDate &&
    event.date &&
    new Date(event.endDate).getTime() !== new Date(event.date).getTime()
      ? new Date(event.endDate).toLocaleDateString(locale, { day: 'numeric', month: 'short' })
      : null;
  const city = event.location?.city;
  const state = event.location?.state;
  const mandi = event.location?.name || event.melaMeta?.mandi;
  const meta = event.melaMeta;

  return (
    <article className="group flex h-full flex-col overflow-hidden rounded-2xl border border-gray-200 bg-white shadow-sm transition-shadow hover:shadow-md">
      <Link href={href} className="relative block aspect-[16/10] w-full overflow-hidden bg-gray-100">
        {event.image?.url ? (
          // eslint-disable-next-line @next/next/no-img-element -- list pages: many remote URLs; avoids RSC/Image pipeline load in dev
          <img
            src={event.image.url}
            alt={event.image.alt || event.title || ''}
            loading="lazy"
            decoding="async"
            className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.02]"
          />
        ) : (
          <div className="flex h-full min-h-[140px] items-center justify-center bg-gradient-to-br from-green-700 to-green-900 text-5xl">
            🌾
          </div>
        )}
        {event.featured && (
          <span className="absolute left-3 top-3 rounded-full bg-amber-400 px-2.5 py-0.5 text-xs font-bold text-amber-950 shadow">
            {t('events.featuredBadge')}
          </span>
        )}
      </Link>

      <div className="flex flex-1 flex-col p-4 sm:p-5">
        <div className="mb-2 flex flex-wrap gap-1.5">
          <EventStatusBadge trust={trust} />
          {meta?.focusType && (
            <span className="rounded-md bg-green-50 px-2 py-0.5 text-xs font-medium text-green-800">{meta.focusType}</span>
          )}
          {meta?.month && !trust.datesApproximate && (
            <span className="rounded-md bg-gray-100 px-2 py-0.5 text-xs text-gray-700">{meta.month}</span>
          )}
          {meta?.isRecurring && (
            <span className="rounded-md bg-blue-50 px-2 py-0.5 text-xs text-blue-800">{t('events.recurring')}</span>
          )}
        </div>

        <h3 className="text-lg font-bold leading-snug text-gray-900 line-clamp-2">
          <Link href={href} className="hover:text-green-800">
            {event.title || t('events.untitled')}
          </Link>
        </h3>

        <p className="mt-2 flex-1 text-sm text-gray-600 line-clamp-3">{event.description || t('events.defaultDescription')}</p>

        <ul className="mt-4 space-y-1.5 text-sm text-gray-700">
          <li className="flex items-start gap-2">
            <span className="shrink-0" aria-hidden>
              📍
            </span>
            <span>
              {mandi && <span className="font-medium">{mandi}</span>}
              {city && (
                <>
                  {mandi ? ' · ' : ''}
                  {city}
                  {state ? `, ${state}` : ''}
                </>
              )}
              {!mandi && !city && (state || t('events.locationTba'))}
            </span>
          </li>
          <li className="flex items-start gap-2">
            <span className="shrink-0" aria-hidden>
              🗓
            </span>
            <span>
              {dateStr}
              {endStr ? ` → ${endStr}` : ''}
              {trust.datesApproximate && (
                <span className="block text-xs text-gray-500">{t('events.datesNotConfirmed')}</span>
              )}
            </span>
          </li>
          {visitors && (
            <li className="flex items-start gap-2 text-gray-600">
              <span className="shrink-0" aria-hidden>
                👥
              </span>
              <span>{t('events.visitors', { n: visitors })}</span>
            </li>
          )}
        </ul>

        <Link
          href={href}
          className="mt-4 inline-flex min-h-11 w-full items-center justify-center rounded-xl bg-green-700 px-4 text-sm font-semibold text-white transition-colors hover:bg-green-800"
        >
          {t('pages.viewDetails')}
        </Link>
      </div>
    </article>
  );
}
