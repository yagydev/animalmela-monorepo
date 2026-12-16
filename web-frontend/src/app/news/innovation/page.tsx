import Link from 'next/link';
import dbConnect from '@/lib/dbConnect';
import { publicContent } from '@/lib/editorial';
import { NewsUpdate } from '@/lib/models/CMSModels';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Agricultural technology | Kisaan Mela', alternates: { canonical: '/news/innovation' } };

export default async function InnovationPage() {
  let items: { title: string; slug: string; excerpt: string; checkedOn: string }[];
  try {
    await dbConnect();
    items = await NewsUpdate.find({ ...publicContent(), category: 'technology' })
      .select('title slug excerpt checkedOn').sort({ publishedAt: -1 }).limit(20).lean<typeof items>();
  } catch {
    return <p role="alert" className="p-10">Technology news is temporarily unavailable.</p>;
  }
  return <main className="mx-auto max-w-4xl space-y-6 px-4 py-10">
    <h1 className="text-3xl font-bold">Agricultural technology</h1>
    {!items.length && <p>No reviewed technology articles are currently available.</p>}
    {items.map(item => <article key={item.slug} className="space-y-2 rounded-lg border p-5">
      <Link className="text-xl font-bold text-green-800 underline" href={`/news/${item.slug}`}>{item.title}</Link>
      <p>{item.excerpt}</p><p>Checked {item.checkedOn}</p>
    </article>)}
    <Link className="block underline" href="/news">All news</Link>
  </main>;
}
