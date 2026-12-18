import mongoose from 'mongoose';
import dbConnect from '../../dbConnect';
import { cropGuide, publicContent } from '../../editorial';
import { publishedCareGuides } from '../../livestock/careGuides';
import { buildCorpus, calendarDocs, cropGuideDocs, livestockGuideDocs, schemeDocs, type Corpus } from './corpus';

/** Published, agronomist-reviewed crop guides (same query as /crops/[slug]). None without a database. */
async function publishedCropGuides() {
  if (!process.env.MONGODB_URI && !process.env.DATABASE_URL && process.env.NODE_ENV !== 'production') return [];
  try {
    await dbConnect();
    const docs = await mongoose.connection
      .db!.collection('cropguides')
      .find(publicContent(), { projection: { snapshot: 1 } })
      .limit(100)
      .toArray();
    return docs.flatMap((d) => {
      const r = cropGuide.safeParse(d.snapshot);
      return r.success ? [r.data] : [];
    });
  } catch {
    return [];
  }
}

let cached: { at: number; corpus: Promise<Corpus> } | undefined;
const TTL = 10 * 60 * 1000;

/** The current corpus, rebuilt at most every 10 minutes so new or expired guides are picked up. */
export function currentCorpus(now = Date.now()): Promise<Corpus> {
  if (!cached || now - cached.at > TTL) {
    const corpus = Promise.all([publishedCropGuides(), publishedCareGuides()]).then(([guides, care]) =>
      buildCorpus([...schemeDocs(new Date(now)), ...calendarDocs(), ...cropGuideDocs(guides), ...livestockGuideDocs(care ?? [])]),
    );
    cached = { at: now, corpus };
    corpus.catch(() => (cached = undefined));
  }
  return cached.corpus;
}
