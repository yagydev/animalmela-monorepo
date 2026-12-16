import { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { fetchPublishedEvents } from '@/lib/cmsEvents';
import { EventPlaceListing } from '@/components/events/EventPlaceListing';
import { groupEventsByCity, groupEventsByState } from '@/lib/events/eventVerification';

type Props = { params: Promise<{ slug: string; city: string }> };

/** /events/<state>/<city>: melas in one city. Only cities with at least one listed mela get a page. */
async function resolve(stateSlug: string, citySlug: string) {
  const all = await fetchPublishedEvents();
  const state = groupEventsByState(all).find((s) => s.slug === stateSlug);
  if (!state) return null;
  const cities = groupEventsByCity(state.events);
  const city = cities.find((c) => c.slug === citySlug);
  return city ? { state, city, cities } : null;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug, city } = await params;
  const r = await resolve(slug, city);
  if (!r) return { title: 'Events | Kisaan Mela' };
  return {
    title: `Kisan melas in ${r.city.name}, ${r.state.name} | Kisaan Mela`,
    description: `Kisan melas and agricultural fairs listed in ${r.city.name}, ${r.state.name}: dates, venues and verification status.`,
    alternates: { canonical: `/events/${r.state.slug}/${r.city.slug}` },
  };
}

export default async function EventsCityPage({ params }: Props) {
  const { slug, city } = await params;
  const r = await resolve(slug, city);
  if (!r) notFound();

  return (
    <EventPlaceListing
      heading={`Kisan melas in ${r.city.name}`}
      intro={`Agricultural fairs and melas listed in ${r.city.name}, ${r.state.name}.`}
      events={r.city.events}
      crumbs={[
        { name: 'Home', path: '/' },
        { name: 'Events', path: '/events' },
        { name: r.state.name, path: `/events/${r.state.slug}` },
        { name: r.city.name, path: `/events/${r.state.slug}/${r.city.slug}` },
      ]}
      related={r.cities
        .filter((c) => c.slug !== r.city.slug)
        .map((c) => ({ href: `/events/${r.state.slug}/${c.slug}`, label: c.name }))}
      relatedHeading={`Other cities in ${r.state.name}`}
    />
  );
}
