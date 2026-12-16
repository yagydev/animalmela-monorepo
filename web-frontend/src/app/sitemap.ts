import { MetadataRoute } from 'next';
import dbConnect from '@/lib/dbConnect';
import MarketplaceListing from '@/lib/models/MarketplaceListing';
import { fetchPublishedEvents } from '@/lib/cmsEvents';
import { SITE_URL } from '@/lib/seo/site';
import { eventYears, groupEventsByCity, groupEventsByState, isPastEvent } from '@/lib/events/eventVerification';
import { cropKeys } from '@/lib/crops';
import { SCHEME_GUIDES } from '@/lib/schemes/schemeGuides';

type Freq = NonNullable<MetadataRoute.Sitemap[number]['changeFrequency']>;

/** Public, server-rendered pages worth indexing (and citing in AI answers). */
const STATIC_ROUTES: [path: string, changeFrequency: Freq, priority: number][] = [
  ['/', 'daily', 1.0],
  ['/marketplace/livestock', 'hourly', 0.9],
  ['/events', 'daily', 0.8],
  ['/events/upcoming', 'daily', 0.7],
  ['/how-it-works', 'monthly', 0.7],
  ['/about', 'monthly', 0.6],
  ['/marketplace/livestock/support', 'monthly', 0.6],
  ['/marketplace/livestock/breeds', 'monthly', 0.6],
  ['/marketplace/livestock/tools/dairy', 'monthly', 0.6],
  ['/marketplace/livestock/guide', 'monthly', 0.6],
  ['/marketplace/livestock/price-guide', 'weekly', 0.6],
  ['/safety', 'monthly', 0.5],
  ['/schemes', 'weekly', 0.7],
  ['/schemes/finder', 'monthly', 0.8],
  ['/weather', 'daily', 0.7],
  ['/rentals', 'daily', 0.8],
  ['/kisaan-ai', 'weekly', 0.7],
  ['/crops', 'monthly', 0.8],
  ...cropKeys.map((slug): [string, Freq, number] => [`/crops/${slug}`, 'monthly', 0.7]),
  ['/mandi-prices', 'daily', 0.8],
  ['/training/subsidies/tracking', 'monthly', 0.4],
  ['/help', 'monthly', 0.5],
  ['/buyer-safety', 'monthly', 0.5],
  ['/seller-verification', 'monthly', 0.5],
  ['/data-sources', 'monthly', 0.4],
  ['/refund-policy', 'yearly', 0.3],
  ['/grievance', 'yearly', 0.3],
  ['/editorial-policy', 'yearly', 0.3],
  ['/ai-disclaimer', 'yearly', 0.3],
  ['/advertising-policy', 'yearly', 0.3],
  ['/partnerships', 'yearly', 0.3],
  ['/events/past', 'weekly', 0.4],
  ['/contact', 'monthly', 0.5],
  ['/privacy', 'yearly', 0.2],
  ['/terms', 'yearly', 0.2],
];

export const revalidate = 3600; // regenerate at most once per hour

async function listingEntries(): Promise<MetadataRoute.Sitemap> {
  try {
    await dbConnect();
    const listings = await MarketplaceListing.find(
      { status: 'approved', category: 'livestock' },
      { _id: 1, updatedAt: 1 }
    )
      .sort({ updatedAt: -1 })
      .limit(5000)
      .lean<{ _id: unknown; updatedAt?: Date }[]>();

    return listings.map((l) => ({
      url: `${SITE_URL}/marketplace/livestock/${String(l._id)}`,
      lastModified: l.updatedAt ?? new Date(),
      changeFrequency: 'weekly',
      priority: 0.8,
    }));
  } catch {
    // DB unavailable during build: skip listings
    return [];
  }
}

async function eventEntries(): Promise<MetadataRoute.Sitemap> {
  try {
    const events = await fetchPublishedEvents();
    const detail = events
      .filter((e) => e.slug)
      .map((e) => ({
        url: `${SITE_URL}/events/${encodeURIComponent(e.slug as string)}`,
        changeFrequency: 'weekly' as const,
        // Past melas stay as an archive but matter less to searchers.
        priority: isPastEvent(e) ? 0.3 : 0.6,
      }));
    // Only places and years that have melas get a page (and a sitemap entry).
    // A city page is listed only when its state has several cities; otherwise it repeats the state page.
    const places = groupEventsByState(events).flatMap((state) => {
      const cities = groupEventsByCity(state.events);
      return [
      { url: `${SITE_URL}/events/${state.slug}`, changeFrequency: 'weekly' as const, priority: 0.6 },
      ...(cities.length > 1 ? cities : []).map((city) => ({
        url: `${SITE_URL}/events/${state.slug}/${city.slug}`,
        changeFrequency: 'weekly' as const,
        priority: 0.5,
      })),
      ];
    });
    const years = eventYears(events).map((y) => ({
      url: `${SITE_URL}/events/${y}`,
      changeFrequency: 'weekly' as const,
      priority: 0.5,
    }));
    return [...detail, ...places, ...years];
  } catch {
    return [];
  }
}

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const now = new Date();
  const staticPages: MetadataRoute.Sitemap = STATIC_ROUTES.map(([path, changeFrequency, priority]) => ({
    url: path === '/' ? SITE_URL : `${SITE_URL}${path}`,
    lastModified: now,
    changeFrequency,
    priority,
  }));
  // A guide's lastModified is the day its facts were last checked against official sources.
  const schemeGuides: MetadataRoute.Sitemap = SCHEME_GUIDES.map((g) => ({
    url: `${SITE_URL}/schemes/${g.slug}`,
    lastModified: new Date(g.checkedOn),
    changeFrequency: 'monthly',
    priority: 0.6,
  }));
  const [listings, events] = await Promise.all([listingEntries(), eventEntries()]);
  return [...staticPages, ...schemeGuides, ...listings, ...events];
}
