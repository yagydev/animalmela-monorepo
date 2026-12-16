import Link from 'next/link';
import { needs, profiles, shortlist } from '@/lib/schemes/finder';
import { isGuideStale } from '@/lib/schemes/schemeGuides';

export const metadata = {
  title: 'Scheme finder | Kisaan Mela',
  alternates: { canonical: '/schemes/finder' },
};
export default async function Finder({
  searchParams,
}: {
  searchParams: Promise<Record<string, string>>;
}) {
  const q = await searchParams;
  const profile = Object.keys(profiles).find((k) => k === q.profile) || '';
  const need = Object.keys(needs).find((k) => k === q.need) || '';
  const results = shortlist(need, profile);
  return (
    <main className="mx-auto max-w-5xl space-y-6 px-4 py-10 text-gray-900">
      <Link className="text-green-800 underline" href="/schemes">
        All schemes
      </Link>
      <h1 className="text-3xl font-bold">Find a scheme · योजना खोजें</h1>
      <p>
        Choose your closest role and goal. These suggestions are a starting point. Only the implementing
        agency can confirm eligibility. No personal ID is needed.
      </p>
      <form className="grid gap-4 rounded-xl bg-green-50 p-5 sm:grid-cols-3">
        <label>
          I am applying as
          <select className="mt-1 w-full rounded border p-3" name="profile" defaultValue={profile}>
            <option value="">Any role</option>
            <option value="owner">Landholder</option>
            <option value="tenant">Tenant or sharecropper</option>
            <option value="group">FPO, cooperative or SHG</option>
            <option value="enterprise">Entrepreneur</option>
          </select>
        </label>
        <label>
          My goal
          <select className="mt-1 w-full rounded border p-3" name="need" defaultValue={need}>
            <option value="">Any goal</option>
            {Object.keys(needs).map((k) => (
              <option key={k} value={k}>
                {k[0].toUpperCase() + k.slice(1)}
              </option>
            ))}
          </select>
        </label>
        <button className="self-end rounded bg-green-800 p-3 font-semibold text-white">
          Find guides
        </button>
      </form>
      {!results.length && (
        <p>
          No close matches in these guides.{' '}
          <Link className="underline" href="/schemes/finder">
            Show every guide
          </Link>
        </p>
      )}
      <div className="grid gap-4 sm:grid-cols-2">
        {results.map((g) => (
          <article key={g.slug} className="space-y-3 rounded-xl border bg-white p-5">
            <Link href={'/schemes/' + g.slug} className="text-xl font-bold text-green-800 underline">
              {g.shortName}
            </Link>
            <p>{g.purpose}</p>
            <p>
              <strong>Check first · </strong>
              {g.eligibility[0]}
            </p>
            {g.exclusions?.length ? <p>Exclusions apply. Read the full guide before applying.</p> : null}
            <p className="text-sm">
              {isGuideStale(g) ? 'Recheck the official terms' : 'Checked ' + g.checkedOn} ·{' '}
              <a className="underline" href={g.sources[0].url}>
                Official source
              </a>
            </p>
          </article>
        ))}
      </div>
    </main>
  );
}
