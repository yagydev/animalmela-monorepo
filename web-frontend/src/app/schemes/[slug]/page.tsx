import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { JsonLd } from '@/components/seo/JsonLd';
import { breadcrumbJsonLd } from '@/lib/seo/site';
import { SCHEME_GUIDES, getSchemeGuide, hostOf, isGuideStale } from '@/lib/schemes/schemeGuides';

type Params = { slug: string };

export const dynamicParams = false;

export function generateStaticParams(): Params[] {
  return SCHEME_GUIDES.map((g) => ({ slug: g.slug }));
}

export async function generateMetadata({ params }: { params: Promise<Params> }): Promise<Metadata> {
  const guide = getSchemeGuide((await params).slug);
  if (!guide) return {};
  const title = `${guide.shortName}: eligibility, benefits and how to apply`;
  return {
    title: `${title} | Kisaan Mela`,
    description: `${guide.purpose} Who is eligible, documents, how to apply and where to check status, with official sources.`,
    alternates: { canonical: `/schemes/${guide.slug}` },
    openGraph: { title, url: `/schemes/${guide.slug}` },
  };
}

function Block({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="mt-8">
      <h2 className="text-xl font-semibold text-gray-900">{title}</h2>
      <div className="mt-3 leading-relaxed text-gray-700">{children}</div>
    </section>
  );
}

/** Lines starting with "— " are sub-points of the line before. */
function List({ items, ordered = false }: { items: string[]; ordered?: boolean }) {
  const Tag = ordered ? 'ol' : 'ul';
  return (
    <Tag className={`${ordered ? 'list-decimal' : 'list-disc'} space-y-2 pl-5`}>
      {items.map((item, i) =>
        item.startsWith('— ') ? (
          <li key={i} className="ml-5 list-[circle]">
            {item.slice(2)}
          </li>
        ) : (
          <li key={i}>{item}</li>
        )
      )}
    </Tag>
  );
}

function formatDate(iso: string) {
  return new Date(iso).toLocaleDateString('en-IN', { day: 'numeric', month: 'long', year: 'numeric' });
}

export default async function SchemeGuidePage({ params }: { params: Promise<Params> }) {
  const guide = getSchemeGuide((await params).slug);
  if (!guide) notFound();
  const stale = isGuideStale(guide);

  return (
    <div className="min-h-screen bg-gray-50 py-10">
      <JsonLd
        data={breadcrumbJsonLd([
          { name: 'Home', path: '/' },
          { name: 'Government schemes', path: '/schemes' },
          { name: guide.shortName, path: `/schemes/${guide.slug}` },
        ])}
      />
      <article className="mx-auto max-w-3xl px-4 sm:px-6">
        <nav aria-label="Breadcrumb" className="text-sm">
          <Link href="/schemes" className="text-green-700 hover:underline">
            ← Government schemes
          </Link>
        </nav>

        <div className="mt-4 rounded-2xl border border-gray-200 bg-white p-6 shadow-sm sm:p-10">
          <h1 className="text-3xl font-bold text-gray-900">{guide.name}</h1>
          <p className="mt-2 text-sm text-gray-500">Run by: {guide.authority}</p>
          <p className="mt-4 text-lg leading-relaxed text-gray-700">{guide.purpose}</p>

          <div
            className={`mt-6 rounded-xl border p-4 text-sm ${
              stale ? 'border-amber-200 bg-amber-50 text-amber-900' : 'border-green-200 bg-green-50 text-green-900'
            }`}
          >
            <p>
              {stale
                ? `Last checked on ${formatDate(guide.checkedOn)}, more than six months ago. Rules and amounts may have changed: confirm on the official site.`
                : `Checked against official government sources on ${formatDate(guide.checkedOn)}. Rules and amounts can change: confirm on the official site before you apply.`}
            </p>
            <p className="mt-2">
              Kisaan Mela is an independent website, not a government body. We do not take applications or charge
              any fee for schemes. Anyone asking you to pay to “register” for a government scheme is not from the
              government.
            </p>
          </div>

          <div className="mt-6 flex flex-wrap gap-3">
            <a
              href={guide.applyAt.url}
              target="_blank"
              rel="noopener noreferrer"
              className="rounded-xl bg-green-700 px-5 py-3 text-sm font-semibold text-white hover:bg-green-800"
            >
              Apply: {guide.applyAt.label} ↗
            </a>
            {guide.statusCheck && (
              <a
                href={guide.statusCheck.url}
                target="_blank"
                rel="noopener noreferrer"
                className="rounded-xl border border-gray-300 px-5 py-3 text-sm font-semibold text-gray-800 hover:bg-gray-50"
              >
                Check status: {guide.statusCheck.label} ↗
              </a>
            )}
          </div>

          {guide.warnings && guide.warnings.length > 0 && (
            <div className="mt-6 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-900" role="note">
              <p className="font-semibold">Beware of fraud</p>
              <List items={guide.warnings} />
            </div>
          )}

          <Block title="Benefits">
            <List items={guide.benefits} />
          </Block>

          <Block title="Who can apply">
            <List items={guide.eligibility} />
          </Block>

          {guide.exclusions && (
            <Block title="Who cannot get it">
              <List items={guide.exclusions} />
            </Block>
          )}

          {guide.documents && (
            <Block title="Documents usually needed">
              <List items={guide.documents} />
            </Block>
          )}

          <Block title="How to apply">
            <List items={guide.howToApply} ordered />
          </Block>

          {guide.helpline && (
            <Block title="Official helpline">
              <p>
                {guide.helpline.label}:{' '}
                <a href={`tel:${guide.helpline.number.replace(/[^\d+]/g, '')}`} className="font-semibold text-green-700 underline">
                  {guide.helpline.number}
                </a>
              </p>
            </Block>
          )}

          <Block title="Sources">
            <ul className="list-disc space-y-1 pl-5 text-sm">
              {guide.sources.map((s) => (
                <li key={s.url}>
                  <a href={s.url} target="_blank" rel="noopener noreferrer" className="text-green-700 underline">
                    {s.label}
                  </a>{' '}
                  <span className="text-gray-500">({hostOf(s.url)})</span>
                </li>
              ))}
            </ul>
            <p className="mt-3 text-sm text-gray-500">
              Found something wrong or out of date?{' '}
              <a
                href={`mailto:support@kisaanmela.com?subject=${encodeURIComponent(`Scheme guide: ${guide.shortName}`)}`}
                className="text-green-700 underline"
              >
                Tell us
              </a>
              . See <Link href="/editorial-policy" className="text-green-700 underline">how we check content</Link>.
            </p>
          </Block>
        </div>

        <nav aria-label="Other scheme guides" className="mt-8">
          <h2 className="text-sm font-semibold uppercase tracking-wide text-gray-500">Other scheme guides</h2>
          <ul className="mt-3 flex flex-wrap gap-2">
            {SCHEME_GUIDES.filter((g) => g.slug !== guide.slug).map((g) => (
              <li key={g.slug}>
                <Link
                  href={`/schemes/${g.slug}`}
                  className="inline-block rounded-full bg-white px-4 py-1.5 text-sm text-gray-700 shadow ring-1 ring-gray-200 hover:bg-gray-50"
                >
                  {g.shortName}
                </Link>
              </li>
            ))}
            <li>
              <Link href="/training/subsidies/tracking" className="inline-block rounded-full bg-white px-4 py-1.5 text-sm text-green-700 shadow ring-1 ring-gray-200 hover:bg-gray-50">
                Check application status
              </Link>
            </li>
          </ul>
        </nav>
      </article>
    </div>
  );
}
