import Link from 'next/link';
import { notFound } from 'next/navigation';
import { careTopics } from '@/lib/editorial';
import { publishedCareGuide } from '@/lib/livestock/careGuides';

type Props = { params: Promise<{ slug: string }> };

export const dynamic = 'force-dynamic';

export async function generateMetadata({ params }: Props) {
  const { slug } = await params;
  const guide = await publishedCareGuide(slug);
  if (!guide) return { title: 'Livestock care guide | Kisaan Mela', robots: { index: false } };
  return {
    title: `${guide.title} | Kisaan Mela`,
    description: `General ${guide.species} care for ${guide.region}, reviewed by ${guide.veterinarian}.`,
    alternates: { canonical: '/livestock-care/' + slug },
  };
}

export default async function CareGuidePage({ params }: Props) {
  const { slug } = await params;
  const guide = await publishedCareGuide(slug);
  if (guide === null) notFound();
  return (
    <main className="mx-auto max-w-3xl space-y-6 px-4 py-8 text-gray-900">
      <Link className="text-green-800 underline" href="/livestock-care">
        ← All livestock care guides
      </Link>
      {guide ? (
        <article className="space-y-4">
          <h1 className="text-3xl font-bold">{guide.title}</h1>
          <p>
            {guide.region} · Reviewed by {guide.veterinarian}, {guide.credentials}
          </p>
          <a className="inline-block text-green-800 underline" href={guide.source}>
            Source checked {guide.checkedOn}
          </a>
          <p className="whitespace-pre-line">{guide.description}</p>
          {Object.entries(careTopics).map(([field, title]) => (
            <section key={field} className="border-t pt-3">
              <h2 className="text-xl font-semibold">{title}</h2>
              <p className="mt-2 whitespace-pre-line">{guide[field as keyof typeof careTopics]}</p>
            </section>
          ))}
        </article>
      ) : (
        <p className="rounded-xl bg-amber-50 p-4">This guide is temporarily unavailable.</p>
      )}
      <p className="rounded-xl bg-amber-50 p-4">
        General care only. It is not a diagnosis or a prescription. If an animal is ill, injured, cannot stand or is
        breathing with difficulty, contact a veterinarian or the nearest government veterinary hospital now.
      </p>
    </main>
  );
}
