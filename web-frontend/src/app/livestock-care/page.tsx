import type { Metadata } from 'next';
import Link from 'next/link';
import { publishedCareGuides } from '@/lib/livestock/careGuides';

export const metadata: Metadata = {
  title: 'Livestock care guides | Kisaan Mela',
  description: 'General care for cows, buffaloes, goats, sheep and poultry, each guide reviewed by a named veterinarian.',
  alternates: { canonical: '/livestock-care' },
};

export const dynamic = 'force-dynamic';

export default async function CareGuidesPage() {
  const guides = await publishedCareGuides();
  return (
    <main className="mx-auto max-w-3xl space-y-6 px-4 py-8 text-gray-900">
      <h1 className="text-3xl font-bold">Livestock care guides</h1>
      <p>
        General care for one species and region at a time. Each guide is reviewed by a named veterinarian before it is
        published. They are not a diagnosis or a prescription.
      </p>
      {guides === undefined ? (
        <p className="rounded-xl bg-amber-50 p-4">The guides are temporarily unavailable.</p>
      ) : guides.length ? (
        <ul className="space-y-3">
          {guides.map((g) => (
            <li key={g.slug} className="rounded-xl border p-4">
              <Link className="font-semibold text-green-800 underline" href={'/livestock-care/' + g.slug}>
                {g.title}
              </Link>
              <p className="text-sm">
                {g.region} · Reviewed by {g.veterinarian}, checked {g.checkedOn}
              </p>
            </li>
          ))}
        </ul>
      ) : (
        <p className="rounded-xl bg-amber-50 p-4">
          No reviewed livestock care guide is published yet. For your animals, ask a local veterinarian or the nearest
          government veterinary hospital.
        </p>
      )}
      <p>
        <Link className="text-green-800 underline" href="/marketplace/livestock/support">
          Veterinary services and insurance checklists →
        </Link>
      </p>
    </main>
  );
}
