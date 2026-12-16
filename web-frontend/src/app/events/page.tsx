import { Metadata } from 'next';
import Link from 'next/link';
import { EventCard } from '@/components/events/EventCard';
import { T } from '@/components/i18n/T';
import { fetchPublishedEvents, sortEventsForListing, type CmsEventListItem } from '@/lib/cmsEvents';
import { eventYears, groupEventsByState, isPastEvent } from '@/lib/events/eventVerification';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  alternates: { canonical: '/events' },
  title: 'Agricultural Events & Fairs | KisaanMela',
  description:
    'Discover kisan melas, krishi expos, and agricultural fairs across India. Dates, mandis, and visitor info in one place.',
  keywords: 'agricultural events, farmer fairs, kisan mela, krishi mela, mandi, agricultural exhibitions',
  openGraph: {
    title: 'Agricultural Events & Fairs | KisaanMela',
    description: 'Discover kisan melas and agricultural fairs across India.',
    url: 'https://www.kisaanmela.com/events',
    siteName: 'KisaanMela',
    type: 'website',
  },
};

function uniqueStates(events: CmsEventListItem[]) {
  const s = new Set<string>();
  for (const e of events) {
    const st = e.location?.state?.trim();
    if (st) s.add(st);
  }
  return s.size;
}

export default async function EventsPage() {
  const raw = await fetchPublishedEvents();
  // Past melas live in the archive (/events/past), not on the main list.
  const events = sortEventsForListing(raw.filter((e) => !isPastEvent(e)));
  const pastCount = raw.length - events.length;
  const states = groupEventsByState(raw);
  const years = eventYears(raw);
  const featured = events.filter((e) => e.featured);
  const others = events.filter((e) => !e.featured);
  const total = events.length;
  const statesCount = uniqueStates(events);

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Hero — mobile-first, KisaanMela green */}
      <div className="bg-gradient-to-br from-green-800 via-green-700 to-green-900 text-white">
        <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 sm:py-14 lg:px-8">
          <p className="text-sm font-medium uppercase tracking-wide text-green-100">KisaanMela</p>
          <h1 className="mt-2 text-3xl font-extrabold leading-tight sm:text-4xl lg:text-5xl"><T k="events.title" /></h1>
          <p className="mt-4 max-w-2xl text-base text-green-100 sm:text-lg">
            <T k="events.lead" />
          </p>
          <div className="mt-8 flex flex-wrap gap-3">
            <Link
              href="/events/register"
              className="inline-flex min-h-12 items-center justify-center rounded-xl bg-white px-5 text-sm font-semibold text-green-900 shadow hover:bg-green-50"
            >
              <T k="events.registerMela" />
            </Link>
            <Link
              href="/events/upcoming"
              className="inline-flex min-h-12 items-center justify-center rounded-xl border-2 border-white px-5 text-sm font-semibold text-white hover:bg-white/15"
            >
              <T k="events.upcomingOnly" />
            </Link>
            <Link
              href="/vendors/book-stall"
              className="inline-flex min-h-12 items-center justify-center rounded-xl border-2 border-white px-5 text-sm font-semibold text-white hover:bg-white/15"
            >
              <T k="events.bookStall" />
            </Link>
          </div>
          {total > 0 && (
            <dl className="mt-10 grid grid-cols-3 gap-4 border-t border-white/20 pt-8">
              <div>
                <dt className="text-sm text-green-200"><T k="events.published" /></dt>
                <dd className="text-2xl font-bold">{total}</dd>
              </div>
              <div>
                <dt className="text-sm text-green-200"><T k="events.states" /></dt>
                <dd className="text-2xl font-bold">{statesCount}</dd>
              </div>
              <div>
                <dt className="text-sm text-green-200"><T k="events.featured" /></dt>
                <dd className="text-2xl font-bold">{featured.length}</dd>
              </div>
            </dl>
          )}
        </div>
      </div>

      <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
        <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex flex-wrap gap-2 text-sm font-medium">
            <span className="rounded-lg bg-green-100 px-3 py-2 text-green-900"><T k="events.allListings" /></span>
            <Link href="/events/upcoming" className="rounded-lg bg-white px-3 py-2 text-gray-700 shadow ring-1 ring-gray-200 hover:bg-gray-50">
              <T k="events.upcoming" />
            </Link>
            <Link href="/events/past" className="rounded-lg bg-white px-3 py-2 text-gray-700 shadow ring-1 ring-gray-200 hover:bg-gray-50">
              <T k="events.past" />
              {pastCount > 0 ? ` (${pastCount})` : ''}
            </Link>
          </div>
        </div>

        {(states.length > 0 || years.length > 0) && (
          <nav aria-label="Browse melas" className="mb-8 rounded-2xl bg-white p-5 shadow-sm ring-1 ring-gray-200">
            {states.length > 0 && (
              <>
                <h2 className="text-sm font-semibold uppercase tracking-wide text-gray-500">Melas by state</h2>
                <ul className="mt-3 flex flex-wrap gap-2 text-sm">
                  {states.map((s) => (
                    <li key={s.slug}>
                      <Link
                        href={`/events/${s.slug}`}
                        className="inline-flex min-h-10 items-center rounded-lg bg-green-50 px-3 text-green-900 hover:bg-green-100"
                      >
                        {s.name} <span className="ml-1 text-green-700">({s.events.length})</span>
                      </Link>
                    </li>
                  ))}
                </ul>
              </>
            )}
            {years.length > 0 && (
              <>
                <h2 className="mt-5 text-sm font-semibold uppercase tracking-wide text-gray-500">Melas by year</h2>
                <ul className="mt-3 flex flex-wrap gap-2 text-sm">
                  {years.map((y) => (
                    <li key={y}>
                      <Link href={`/events/${y}`} className="inline-flex min-h-10 items-center rounded-lg bg-gray-100 px-3 text-gray-800 hover:bg-gray-200">
                        {y}
                      </Link>
                    </li>
                  ))}
                </ul>
              </>
            )}
          </nav>
        )}

        {total === 0 ? (
          <div className="rounded-2xl border border-dashed border-gray-300 bg-white p-10 text-center">
            <p className="text-lg font-medium text-gray-900"><T k="events.emptyTitle" /></p>
            <p className="mt-2 text-sm text-gray-600">
              <T k="events.emptyBody" />
            </p>
          </div>
        ) : (
          <div className="space-y-12">
            {featured.length > 0 && (
              <section aria-labelledby="featured-heading">
                <div className="mb-5 flex items-end justify-between gap-3">
                  <h2 id="featured-heading" className="text-xl font-bold text-gray-900 sm:text-2xl">
                    <T k="events.featuredMelas" />
                  </h2>
                  <span className="text-sm text-gray-500"><T k="events.highlighted" values={{ n: featured.length }} /></span>
                </div>
                <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
                  {featured.map((event) => (
                    <EventCard key={String(event._id || event.slug)} event={event} />
                  ))}
                </div>
              </section>
            )}

            <section aria-labelledby="all-heading">
              <div className="mb-5 flex items-end justify-between gap-3">
                <h2 id="all-heading" className="text-xl font-bold text-gray-900 sm:text-2xl">
                  {featured.length > 0 ? <T k="events.more" values={{ n: others.length }} /> : <T k="events.all" values={{ n: total }} />}
                </h2>
              </div>
              <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
                {(featured.length > 0 ? others : events).map((event) => (
                  <EventCard key={String(event._id || event.slug)} event={event} />
                ))}
              </div>
            </section>
          </div>
        )}
      </div>
    </div>
  );
}
