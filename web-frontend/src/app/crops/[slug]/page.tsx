import mongoose from 'mongoose';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import dbConnect from '@/lib/dbConnect';
import { instituteDirectory, research, calendarSource, cropKeys, crops, describe, months, seasons, states, topics, includesMonth, type Span } from '@/lib/crops';
import { cropGuide, publicContent } from '@/lib/editorial';

type Props = { params: Promise<{ slug: string }> };

async function resolveCrop(params: Props['params']) {
  const { slug } = await params;
  const key = cropKeys.find(k => k === slug);
  if (!key) notFound();
  return key;
}

export async function generateMetadata({ params }: Props) {
  const key = await resolveCrop(params);
  const [name, hindi] = crops[key];
  return {
    title: `${name} (${hindi}) sowing and harvest calendar | Kisaan Mela`,
    description: `Compare seasonal windows for ${name} by state and find market reports and reviewed growing information.`,
    alternates: { canonical: '/crops/' + key },
  };
}

async function publishedGuide(slug: string) {
  if (!process.env.MONGODB_URI && !process.env.DATABASE_URL && process.env.NODE_ENV !== 'production') return null;
  try {
    await dbConnect();
    const doc = await mongoose.connection.db!.collection('cropguides').findOne({
      ...publicContent(), slug, 'snapshot.slug': slug
    }, { projection: { snapshot: 1 } });
    const result = cropGuide.safeParse(doc?.snapshot);
    return result.success ? result.data : null;
  } catch { return undefined; }
}

function Timeline({ span, activity }: { span: Span | null; activity: string }) {
  return <div>
    <p className="mb-1 text-sm">{activity} · <strong>{describe(span)}</strong></p>
    <div className="grid grid-cols-12 gap-0.5" aria-hidden="true">
      {months.map((m,i) => <span key={m} title={m} className={'rounded py-2 text-center text-xs ' +
        (includesMonth(span, i+1) ? (activity === 'Sowing' ? 'bg-green-800 text-white' : 'bg-amber-300 text-amber-950') : 'bg-gray-100 text-gray-500')}>
        {m[0]}
      </span>)}
    </div>
  </div>;
}

export const dynamic = 'force-dynamic';

export default async function CropPage({ params }: Props) {
  const key = await resolveCrop(params);
  const [name, hindi, commodity, group] = crops[key];
  const guide = await publishedGuide(key);
  const [institute, page] = research[key];
  return <main className="mx-auto max-w-5xl space-y-6 px-4 py-8 text-gray-900">
    <Link className="text-green-800 underline" href="/crops">← All crops and filters</Link>
    <header className="space-y-3">
      <p className="text-sm font-medium text-green-800">{group}</p>
      <h1 className="text-3xl font-bold">{name} · <span lang="hi">{hindi}</span></h1>
      <p>State-level calendar from Agricultural Statistics at a Glance 2024–25. These are typical months across seasons, not exact dates for a particular field or year.</p>
    </header>
    <div className="grid gap-4 md:grid-cols-2">
      {seasons.filter(r => r.crop === key).map(r => <article className="space-y-3 rounded-xl border bg-white p-4" key={r.state + r.season}>
        <h2 className="font-bold">{states[r.state]} · {r.season}</h2>
        {r.sow ? <Timeline span={r.sow} activity="Sowing" /> : <p>Sowing window unavailable in this source.</p>}
        <Timeline span={r.harvest} activity="Harvest" />
        <div className="flex flex-wrap justify-between gap-2 pt-2 text-sm font-medium text-green-800 underline">
          <a href={calendarSource + '#page=' + r.page}>Source · PDF page {r.page}</a>
          <Link href={{ pathname: '/mandi-prices', query: { commodity, state: states[r.state] } }}>Check mandi prices →</Link>
        </div>
      </article>)}
    </div>
    {guide ? <section className="space-y-4 rounded-xl bg-green-50 p-6">
      <h2 className="text-2xl font-bold">{guide.title}</h2>
      <p>{guide.region} · Reviewed by {guide.agronomist}, {guide.credentials}</p>
      <a className="inline-block underline" href={guide.source}>Source checked {guide.checkedOn}</a>
      <p className="whitespace-pre-line">{guide.description}</p>
      {Object.entries(topics).map(([field,title]) => <details key={field} className="border-t pt-3">
        <summary className="cursor-pointer font-semibold">{title}</summary>
        <p className="mt-2 whitespace-pre-line">{guide[field as keyof typeof topics]}</p>
      </details>)}
    </section> : <p className="rounded-xl bg-amber-50 p-4">
      {guide === undefined ? 'The growing guide is temporarily unavailable.' : 'No reviewed growing guide is published for this crop yet.'}
      {' '}Confirm planting dates and variety choices with your local agricultural extension office.
    </p>}
    <aside className="rounded-xl border p-4">
      <h2 className="font-semibold">Find a crop research institute</h2>
      <p>{institute}</p>
      <a className="text-green-800 underline" href={instituteDirectory + '#page=' + (page + 8)}>
        ICAR directory 2026 · printed page {page}
      </a>
    </aside>
    <nav className="flex flex-wrap gap-5 text-green-800 underline">
      <Link href="/training/workshops">Workshops</Link><Link href="/schemes">Government schemes</Link>
      <Link href={{ pathname: '/marketplace', query: { search: name } }}>Search listings</Link>
    </nav>
  </main>;
}
