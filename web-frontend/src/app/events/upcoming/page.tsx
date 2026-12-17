import Link from 'next/link';
import { Metadata } from 'next';
import { EventCard } from '@/components/events/EventCard';
import { T } from '@/components/i18n/T';
import { fetchPublishedEvents, sortEventsForListing, type CmsEventListItem } from '@/lib/cmsEvents';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  alternates: { canonical: '/events/upcoming' },
  title: 'Upcoming Melas - Kisaanmela',
  description:
    'Discover upcoming agricultural fairs and exhibitions near you. Join farmers, vendors, and agricultural enthusiasts.'
};

function startOfToday() {
  const d = new Date();
  d.setHours(0, 0, 0, 0);
  return d;
}

export default async function UpcomingMelasPage() {
  const all = await fetchPublishedEvents();
  const cutoff = startOfToday();
  const upcoming = sortEventsForListing(
    // A multi-day mela stays "upcoming" until its last day is over.
    all.filter((e: CmsEventListItem) => e.date && new Date(e.endDate || e.date) >= cutoff),
  );

  return (
    <div className="min-h-screen bg-gray-50">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <div className="text-center mb-8">
          <h1 className="text-4xl font-bold text-gray-900 mb-4"><T k="nav./events/upcoming" /></h1>
          <p className="text-xl text-gray-600 max-w-3xl mx-auto">
            <T k="events.upcomingLead" />
          </p>
        </div>

        <div className="mb-6 flex justify-center gap-2 text-sm">
          <Link href="/events" className="rounded-md bg-gray-900 px-3 py-1.5 text-white hover:bg-gray-800">
            <T k="events.allEvents" />
          </Link>
          <Link href="/events/past" className="rounded-md bg-gray-100 px-3 py-1.5 hover:bg-gray-200">
            <T k="nav./events/past" />
          </Link>
        </div>

        <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-8">
          <h2 className="text-2xl font-semibold text-gray-900 mb-4"><T k="events.upcomingHeading" /></h2>
          {upcoming.length === 0 ? (
            <p className="text-gray-600"><T k="home.noEvents" /></p>
          ) : (
            <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
              {upcoming.map((event) => (
                <EventCard key={String(event._id || event.id || event.slug)} event={event} />
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
