import mongoose from 'mongoose';
import dbConnect from '../dbConnect';
import { livestockGuide, publicContent, type LivestockGuide } from '../editorial';

/**
 * Livestock care guides published through the editorial workflow: written for one species and
 * region, reviewed by a named veterinarian, approved by a second administrator (plan EP-18).
 * Empty when the database is not configured (local builds); undefined when it could not be read.
 */
export async function publishedCareGuides(limit = 100): Promise<LivestockGuide[] | undefined> {
  if (!process.env.MONGODB_URI && !process.env.DATABASE_URL && process.env.NODE_ENV !== 'production') return [];
  try {
    await dbConnect();
    const docs = await mongoose.connection
      .db!.collection('livestockguides')
      .find(publicContent(), { projection: { snapshot: 1 } })
      .sort({ updatedAt: -1 })
      .limit(limit)
      .toArray();
    return docs.flatMap((d) => {
      const r = livestockGuide.safeParse(d.snapshot);
      return r.success ? [r.data] : [];
    });
  } catch {
    return undefined;
  }
}

export async function publishedCareGuide(slug: string): Promise<LivestockGuide | null | undefined> {
  if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(slug)) return null;
  if (!process.env.MONGODB_URI && !process.env.DATABASE_URL && process.env.NODE_ENV !== 'production') return null;
  try {
    await dbConnect();
    const doc = await mongoose.connection
      .db!.collection('livestockguides')
      .findOne({ ...publicContent(), slug, 'snapshot.slug': slug }, { projection: { snapshot: 1 } });
    const r = livestockGuide.safeParse(doc?.snapshot);
    return r.success ? r.data : null;
  } catch {
    return undefined;
  }
}
