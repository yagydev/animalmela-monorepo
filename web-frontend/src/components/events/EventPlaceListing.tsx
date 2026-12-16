import Link from 'next/link';
import { EventCard } from '@/components/events/EventCard';
import { JsonLd } from '@/components/seo/JsonLd';
import { breadcrumbJsonLd } from '@/lib/seo/site';
import type { CmsEventListItem } from '@/lib/cmsEventTypes';
import { sortForPlacePage, type PlaceGroup } from '@/lib/events/eventVerification';

type Crumb = { name: string; path: string };

/**
 * Shared layout for /events/<state>, /events/<state>/<city> and /events/<year>:
 * upcoming melas first, past ones below, and links one level down (cities) or across (other states).
 */
export function EventPlaceListing({
  heading,
  intro,
  events,
  crumbs,
  subPlaces,
  subPlacesHeading,
  related,
  relatedHeading,
}: {
  heading: string;
  intro: string;
  events: CmsEventListItem[];
  crumbs: Crumb[];
  subPlaces?: { href: string; label: string; count: number }[];
  subPlacesHeading?: string;
  related?: { href: string; label: string }[];
  relatedHeading?: string;
}) {
  const { upcoming, past } = sortForPlacePage(events);

  return (
    <div className="min-h-screen bg-gray-50">
      <JsonLd data={breadcrumbJsonLd(crumbs)} />
      <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
        <nav aria-label="Breadcrumb" className="mb-4 flex flex-wrap gap-2 text-sm">
          {crumbs.slice(0, -1).map((c) => (
            <span key={c.path} className="flex gap-2">
              <Link href={c.path} className="text-green-700 hover:underline">
                {c.name}
              </Link>
              <span className="text-gray-400">/</span>
            </span>
          ))}
          <span className="text-gray-600">{crumbs[crumbs.length - 1]?.name}</span>
        </nav>

        <h1 className="text-3xl font-bold text-gray-900 sm:text-4xl">{heading}</h1>
        <p className="mt-3 max-w-3xl text-gray-700">{intro}</p>
        <p className="mt-2 max-w-3xl text-sm text-gray-500">
          Kisaan Mela lists melas for information and does not organise them. Check the status on each card, and
          confirm dates and venue with the organiser before you travel.{' '}
          <Link href="/data-sources" className="text-green-700 underline">
            Where event details come from
          </Link>
        </p>

        {subPlaces && subPlaces.length > 0 && (
          <section aria-labelledby="sub-places" className="mt-8">
            <h2 id="sub-places" className="text-lg font-semibold text-gray-900">
              {subPlacesHeading}
            </h2>
            <ul className="mt-3 flex flex-wrap gap-2">
              {subPlaces.map((p) => (
                <li key={p.href}>
                  <Link
                    href={p.href}
                    className="inline-flex min-h-10 items-center rounded-lg bg-white px-3 text-sm text-gray-800 shadow ring-1 ring-gray-200 hover:bg-gray-50"
                  >
                    {p.label} <span className="ml-1 text-gray-500">({p.count})</span>
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        )}

        <section aria-labelledby="upcoming-heading" className="mt-10">
          <h2 id="upcoming-heading" className="mb-5 text-xl font-bold text-gray-900 sm:text-2xl">
            Upcoming and ongoing ({upcoming.length})
          </h2>
          {upcoming.length === 0 ? (
            <p className="rounded-xl border border-dashed border-gray-300 bg-white p-6 text-gray-600">
              No upcoming melas listed here yet.{' '}
              <Link href="/events/upcoming" className="text-green-700 underline">
                See all upcoming melas
              </Link>
            </p>
          ) : (
            <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
              {upcoming.map((e) => (
                <EventCard key={String(e._id || e.slug)} event={e} />
              ))}
            </div>
          )}
        </section>

        {past.length > 0 && (
          <section aria-labelledby="past-heading" className="mt-12">
            <h2 id="past-heading" className="mb-5 text-xl font-bold text-gray-900 sm:text-2xl">
              Past melas ({past.length})
            </h2>
            <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
              {past.map((e) => (
                <EventCard key={String(e._id || e.slug)} event={e} />
              ))}
            </div>
          </section>
        )}

        {related && related.length > 0 && (
          <section aria-labelledby="related-heading" className="mt-12 border-t border-gray-200 pt-8">
            <h2 id="related-heading" className="text-lg font-semibold text-gray-900">
              {relatedHeading}
            </h2>
            <ul className="mt-3 flex flex-wrap gap-x-4 gap-y-2 text-sm">
              {related.map((r) => (
                <li key={r.href}>
                  <Link href={r.href} className="text-green-700 hover:underline">
                    {r.label}
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        )}
      </div>
    </div>
  );
}

export function stateSubPlaces(stateSlug: string, cities: PlaceGroup[]) {
  return cities.map((c) => ({ href: `/events/${stateSlug}/${c.slug}`, label: c.name, count: c.events.length }));
}
