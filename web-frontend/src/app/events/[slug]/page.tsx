import { calendarDates } from '@/lib/events/calendar';
import type { ReactNode } from 'react';
import Link from 'next/link';
import { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { fetchPublishedEventBySlug, fetchPublishedEvents } from '@/lib/cmsEvents';
import type { CmsEventListItem } from '@/lib/cmsEventTypes';
import { JsonLd } from '@/components/seo/JsonLd';
import { EventPlaceListing, stateSubPlaces } from '@/components/events/EventPlaceListing';
import { breadcrumbJsonLd, eventJsonLd } from '@/lib/seo/site';
import {
  eventsInYear,
  eventYears,
  getEventTrust,
  groupEventsByCity,
  groupEventsByState,
  isPastEvent,
  YEAR_SLUG,
  type PlaceGroup,
} from '@/lib/events/eventVerification';

type Props = { params: Promise<{ slug: string }> };

/**
 * One path segment serves three kinds of page, checked in this order:
 *   /events/2027          → melas in a year (4-digit years only)
 *   /events/uttar-pradesh → melas in a state that has at least one listed mela
 *   /events/<event-slug>  → one mela
 * Event slugs are "<name>-<city>", so they don't collide with a bare state or year.
 */
type Resolved =
  | { kind: 'year'; year: number; events: CmsEventListItem[]; years: number[] }
  | { kind: 'state'; state: PlaceGroup; cities: PlaceGroup[]; states: PlaceGroup[] }
  | { kind: 'event'; doc: CmsEventListItem }
  | null;

async function resolve(slug: string): Promise<Resolved> {
  if (YEAR_SLUG.test(slug)) {
    const all = await fetchPublishedEvents();
    const year = Number(slug);
    const events = eventsInYear(all, year);
    // No page for a year without confirmed melas: it would be empty (thin) content.
    return events.length > 0 ? { kind: 'year', year, events, years: eventYears(all) } : null;
  }

  const doc = await fetchPublishedEventBySlug(slug);
  if (doc) return { kind: 'event', doc };

  const all = await fetchPublishedEvents();
  const states = groupEventsByState(all);
  const state = states.find((s) => s.slug === slug);
  if (state) return { kind: 'state', state, cities: groupEventsByCity(state.events), states };
  return null;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const r = await resolve(slug);
  if (!r) return { title: 'Event | Kisaan Mela' };

  if (r.kind === 'year') {
    return {
      title: `Kisan melas in ${r.year} | Kisaan Mela`,
      description: `Agricultural fairs and kisan melas across India in ${r.year} with confirmed dates: ${r.events.length} listed, with venue, organiser and verification status.`,
      alternates: { canonical: `/events/${r.year}` },
    };
  }
  if (r.kind === 'state') {
    const cities = r.cities.map((c) => c.name).slice(0, 5).join(', ');
    return {
      title: `Kisan melas in ${r.state.name} | Kisaan Mela`,
      description: `${r.state.events.length} kisan melas and agricultural fairs listed in ${r.state.name}${cities ? ` (${cities})` : ''}, with dates, venues and whether each has been verified.`,
      alternates: { canonical: `/events/${r.state.slug}` },
    };
  }
  const doc = r.doc;
  return {
    title: `${doc.title ?? 'Event'} | Kisan Mela`,
    description: typeof doc.description === 'string' ? doc.description : undefined,
    alternates: { canonical: `/events/${encodeURIComponent(slug)}` },
  };
}

export default async function EventSlugPage({ params }: Props) {
  const { slug } = await params;
  const r = await resolve(slug);
  if (!r) notFound();

  if (r.kind === 'year') {
    return (
      <EventPlaceListing
        heading={`Kisan melas in ${r.year}`}
        intro={`Agricultural fairs and kisan melas in ${r.year} whose dates have been confirmed. Recurring melas without confirmed dates for ${r.year} are listed by state instead.`}
        events={r.events}
        crumbs={[
          { name: 'Home', path: '/' },
          { name: 'Events', path: '/events' },
          { name: String(r.year), path: `/events/${r.year}` },
        ]}
        related={r.years.filter((y) => y !== r.year).map((y) => ({ href: `/events/${y}`, label: `Melas in ${y}` }))}
        relatedHeading="Other years"
      />
    );
  }

  if (r.kind === 'state') {
    return (
      <EventPlaceListing
        heading={`Kisan melas in ${r.state.name}`}
        intro={`Agricultural fairs, pashu melas and krishi expos listed in ${r.state.name}.`}
        events={r.state.events}
        crumbs={[
          { name: 'Home', path: '/' },
          { name: 'Events', path: '/events' },
          { name: r.state.name, path: `/events/${r.state.slug}` },
        ]}
        subPlaces={r.cities.length > 1 ? stateSubPlaces(r.state.slug, r.cities) : undefined}
        subPlacesHeading={`Cities in ${r.state.name}`}
        related={r.states
          .filter((s) => s.slug !== r.state.slug)
          .map((s) => ({ href: `/events/${s.slug}`, label: s.name }))}
        relatedHeading="Melas in other states"
      />
    );
  }

  return <EventDetail slug={slug} doc={r.doc} />;
}

function fmtDate(d: Date) {
  return d.toLocaleDateString('en-IN', { timeZone: 'Asia/Kolkata', day: 'numeric', month: 'long', year: 'numeric' });
}

function hostOf(url: string) {
  try {
    return new URL(url).hostname.replace(/^www\./, '');
  } catch {
    return url;
  }
}

function EventDetail({ slug, doc }: { slug: string; doc: CmsEventListItem }) {
  const title = doc.title as string;
  const description = doc.description as string;
  const content = doc.content ?? '';
  const trust = getEventTrust(doc);
  const past = isPastEvent(doc);
  const v = doc.verification ?? {};
  const start = doc.date ? new Date(doc.date) : null;
  const end = doc.endDate ? new Date(doc.endDate) : null;
  const loc = doc.location;
  const image = doc.image;
  const melaMeta = doc.melaMeta;
  const eventLd = eventJsonLd(doc);

  let when = 'Date to be announced';
  if (start && trust.datesApproximate) {
    when = `Usually held in ${start.toLocaleDateString('en-IN', { month: 'long' })}. Dates for this year are not confirmed.`;
  } else if (start) {
    when = fmtDate(start) + (end && fmtDate(end) !== fmtDate(start) ? ` – ${fmtDate(end)}` : '');
  }

  const facts: { label: string; value: ReactNode }[] = [
    { label: 'Dates', value: when },
    ...(v.hours ? [{ label: 'Hours', value: v.hours }] : []),
    {
      label: 'Venue',
      value: (
        <>
          {loc?.name}
          {loc?.city ? `, ${loc.city}` : ''}
          {loc?.state ? `, ${loc.state}` : ''}
          {loc?.address && loc.address !== `${loc?.name}, ${loc?.city}` && (
            <span className="block text-gray-600">{loc.address}</span>
          )}
        </>
      ),
    },
    ...(trust.organiserName ? [{ label: 'Organiser', value: trust.organiserName }] : []),
    ...(v.entryFee ? [{ label: 'Entry fee', value: v.entryFee }] : []),
    ...(trust.registrationUrl
      ? [
          {
            label: 'Registration',
            value: (
              <a href={trust.registrationUrl} target="_blank" rel="noopener noreferrer" className="text-green-700 underline">
                Register on {hostOf(trust.registrationUrl)} ↗
              </a>
            ),
          },
        ]
      : []),
    ...(v.contactPhone || v.contactEmail
      ? [
          {
            label: 'Organiser contact',
            value: (
              <>
                {v.contactPhone && (
                  <a href={`tel:${v.contactPhone.replace(/[^\d+]/g, '')}`} className="text-green-700 underline">
                    {v.contactPhone}
                  </a>
                )}
                {v.contactPhone && v.contactEmail ? ' · ' : ''}
                {v.contactEmail && (
                  <a href={`mailto:${v.contactEmail}`} className="text-green-700 underline">
                    {v.contactEmail}
                  </a>
                )}
              </>
            ),
          },
        ]
      : []),
    ...(melaMeta?.focusType ? [{ label: 'Focus', value: melaMeta.focusType }] : []),
    ...(melaMeta?.mandi ? [{ label: 'Mandi', value: melaMeta.mandi }] : []),
    ...(melaMeta?.isRecurring ? [{ label: 'Held', value: 'Every year' }] : []),
    // Attendance figures are only shown once someone has checked the listing.
    ...(trust.lastVerified && melaMeta?.visitors != null
      ? [{ label: 'Expected visitors', value: `~${Number(melaMeta.visitors).toLocaleString('en-IN')}` }]
      : []),
  ];

  const stateSlugPath = loc?.state ? groupEventsByState([doc])[0]?.slug : undefined;
  const reportHref = `mailto:support@kisaanmela.com?subject=${encodeURIComponent(`Event details: ${title}`)}`;

  return (
    <div className="min-h-screen bg-gray-50">
      <JsonLd
        data={[
          ...(eventLd ? [eventLd] : []),
          breadcrumbJsonLd([
            { name: 'Home', path: '/' },
            { name: 'Events', path: '/events' },
            ...(stateSlugPath && loc?.state ? [{ name: loc.state, path: `/events/${stateSlugPath}` }] : []),
            { name: title, path: `/events/${encodeURIComponent(slug)}` },
          ]),
        ]}
      />
      <div className="mx-auto max-w-4xl space-y-6 px-4 py-8">
        <nav aria-label="Breadcrumb" className="flex flex-wrap gap-2 text-sm">
          <Link href="/events" className="text-green-700 hover:underline">
            ← Events
          </Link>
          {stateSlugPath && (
            <>
              <span className="text-gray-400">/</span>
              <Link href={`/events/${stateSlugPath}`} className="text-green-700 hover:underline">
                {loc?.state}
              </Link>
            </>
          )}
        </nav>

        {trust.status === 'cancelled' && (
          <p role="alert" className="rounded-xl border border-red-200 bg-red-50 p-4 font-semibold text-red-900">
            This mela has been cancelled by the organiser.
          </p>
        )}
        {trust.status === 'postponed' && (
          <p role="alert" className="rounded-xl border border-orange-200 bg-orange-50 p-4 font-semibold text-orange-900">
            This mela has been postponed. The dates below may change; check with the organiser.
          </p>
        )}
        {past && trust.status !== 'cancelled' && (
          <p className="rounded-xl border border-gray-200 bg-gray-100 p-4 text-gray-800">
            This mela is over. It is kept here as an archive.{' '}
            <Link href="/events/upcoming" className="text-green-700 underline">
              See upcoming melas
            </Link>
          </p>
        )}

        {image?.url && (
          // eslint-disable-next-line @next/next/no-img-element -- remote CMS image URLs
          <img
            src={image.url}
            alt={image.alt || title}
            className="h-64 w-full rounded-xl border border-gray-200 object-cover"
          />
        )}

        <div>
          <h1 className="text-3xl font-bold text-gray-900">{title}</h1>
          <p className="mt-2 text-gray-600">{description}</p>
        </div>

        <section aria-labelledby="details-heading" className="rounded-xl border border-gray-200 bg-white p-6">
          <h2 id="details-heading" className="text-lg font-semibold text-gray-900">
            Event details
          </h2>
          <dl className="mt-4 grid gap-x-6 gap-y-3 text-sm sm:grid-cols-[10rem_1fr]">
            {facts.map((f) => (
              <div key={f.label} className="contents">
                <dt className="font-medium text-gray-500">{f.label}</dt>
                <dd className="text-gray-900">{f.value}</dd>
              </div>
            ))}
          </dl>
          {calendarDates(doc) && doc._id && /^[a-f0-9]{24}$/.test(doc._id) && (
            <Link className="mt-5 inline-block font-semibold text-green-800 underline" href={`/vendors/book-stall?event=${doc._id}`}>Apply for an exhibitor stall →</Link>
          )}
          {calendarDates(doc) && (
            <div className="mt-5 rounded-xl bg-green-50 p-4">
              <a href={`/api/events/${encodeURIComponent(slug)}/calendar`} download
                className="inline-flex rounded-lg bg-green-700 px-4 py-2 font-semibold text-white hover:bg-green-800">
                Add to calendar (.ics)
              </a>
              <p className="mt-2 text-sm text-green-900">
                Open the file in your calendar app. It includes a one-day reminder if supported.
                Saved dates won’t update automatically. Check this page before travelling.
              </p>
            </div>
          )}
        </section>

        <section
          aria-labelledby="verification-heading"
          className={`rounded-xl border p-6 text-sm ${
            trust.lastVerified && !trust.stale ? 'border-green-200 bg-green-50' : 'border-amber-200 bg-amber-50'
          }`}
        >
          <h2 id="verification-heading" className="font-semibold text-gray-900">
            How current is this?
          </h2>
          {trust.lastVerified ? (
            <p className="mt-2 text-gray-800">
              Last checked on {fmtDate(trust.lastVerified)}
              {trust.officialSourceUrl && (
                <>
                  {' '}
                  against{' '}
                  <a href={trust.officialSourceUrl} target="_blank" rel="noopener noreferrer" className="text-green-700 underline">
                    {hostOf(trust.officialSourceUrl)} ↗
                  </a>
                </>
              )}
              .{' '}
              {trust.stale
                ? 'That was more than three months ago, so details may have changed. Confirm with the organiser before you travel.'
                : 'Confirm with the organiser before you travel.'}
            </p>
          ) : (
            <p className="mt-2 text-gray-800">
              Not yet verified. Kisaan Mela lists this mela for information and does not organise it. Confirm the dates and
              venue with the organiser or local mandi before you travel.
            </p>
          )}
          <p className="mt-3 text-gray-700">
            Something wrong or out of date?{' '}
            <a href={reportHref} className="text-green-700 underline">
              Tell us
            </a>
            . See also{' '}
            <Link href="/data-sources" className="text-green-700 underline">
              where event details come from
            </Link>
            .
          </p>
        </section>

        {content && (
          <div
            className="prose prose-sm max-w-none rounded-xl border border-gray-200 bg-white p-6 text-gray-800"
            dangerouslySetInnerHTML={{ __html: content }}
          />
        )}
      </div>
    </div>
  );
}
