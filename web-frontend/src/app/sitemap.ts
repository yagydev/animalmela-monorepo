import { MetadataRoute } from 'next';
import dbConnect from '@/lib/dbConnect';
import MarketplaceListing from '@/lib/models/MarketplaceListing';
import { fetchPublishedEvents } from '@/lib/cmsEvents';
import { SITE_URL } from '@/lib/seo/site';

type Freq = NonNullable<MetadataRoute.Sitemap[number]['changeFrequency']>;

/** Public, server-rendered pages worth indexing (and citing in AI answers). */
const STATIC_ROUTES: [path: string, changeFrequency: Freq, priority: number][] = [
  ['/', 'daily', 1.0],
  ['/marketplace/livestock', 'hourly', 0.9],
  ['/events', 'daily', 0.8],
  ['/events/upcoming', 'daily', 0.7],
  ['/how-it-works', 'monthly', 0.7],
  ['/about', 'monthly', 0.6],
  ['/marketplace/livestock/guide', 'monthly', 0.6],
  ['/marketplace/livestock/price-guide', 'weekly', 0.6],
  ['/safety', 'monthly', 0.5],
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
    return events
      .filter((e) => e.slug)
      .map((e) => ({
        url: `${SITE_URL}/events/${encodeURIComponent(e.slug as string)}`,
        changeFrequency: 'weekly' as const,
        priority: 0.6,
      }));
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
  const [listings, events] = await Promise.all([listingEntries(), eventEntries()]);
  return [...staticPages, ...listings, ...events];
}
