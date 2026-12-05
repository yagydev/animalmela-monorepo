import { EventCard } from '@/components/events/EventCard';
import { HomeView } from '@/components/home/HomeView';
import { fetchPublishedEvents, sortEventsForListing } from '@/lib/cmsEvents';

export const revalidate = 600;

export default async function HomePage() {
  const now = Date.now();
  const upcoming = sortEventsForListing(await fetchPublishedEvents())
    .filter((e) => !e.date || new Date(e.endDate || e.date).getTime() >= now)
    .slice(0, 3);

  return (
    <HomeView
      hasEvents={upcoming.length > 0}
      upcoming={
        <ul className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {upcoming.map((e, i) => (
            <li key={e._id ?? e.id ?? e.slug ?? i}>
              <EventCard event={e} />
            </li>
          ))}
        </ul>
      }
    />
  );
}
