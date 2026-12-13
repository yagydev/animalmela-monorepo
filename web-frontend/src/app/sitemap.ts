import { MetadataRoute } from 'next';
import dbConnect from '@/lib/dbConnect';
import MarketplaceListing from '@/lib/models/MarketplaceListing';

const BASE = 'https://kisaanmela.com';

const STATIC_PAGES: MetadataRoute.Sitemap = [
  { url: BASE, lastModified: new Date(), changeFrequency: 'daily', priority: 1.0 },
  { url: `${BASE}/marketplace/livestock`, lastModified: new Date(), changeFrequency: 'hourly', priority: 0.9 },
  { url: `${BASE}/about`, changeFrequency: 'monthly', priority: 0.5 },
  { url: `${BASE}/contact`, changeFrequency: 'monthly', priority: 0.5 },
  { url: `${BASE}/privacy`, changeFrequency: 'yearly', priority: 0.3 },
  { url: `${BASE}/terms`, changeFrequency: 'yearly', priority: 0.3 },
];

export const revalidate = 3600; // regenerate at most once per hour

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  try {
    await dbConnect();

    const listings = await MarketplaceListing.find(
      { status: 'approved', category: 'livestock' },
      { _id: 1, updatedAt: 1 }
    )
      .sort({ updatedAt: -1 })
      .limit(5000)
      .lean<{ _id: unknown; updatedAt?: Date }[]>();

    const listingEntries: MetadataRoute.Sitemap = listings.map((l) => ({
      url: `${BASE}/marketplace/livestock/${String(l._id)}`,
      lastModified: l.updatedAt ?? new Date(),
      changeFrequency: 'weekly',
      priority: 0.8,
    }));

    return [...STATIC_PAGES, ...listingEntries];
  } catch {
    // DB unavailable during build — return only static pages
    return STATIC_PAGES;
  }
}
