import type { Metadata } from 'next';
import Link from 'next/link';
import { SCHEME_GUIDES, hostOf } from '@/lib/schemes/schemeGuides';

export const metadata: Metadata = {
  title: 'Check your scheme application status | Kisaan Mela',
  description:
    'Links to the official government pages where you can check the status of a PM-KISAN, PMFBY, e-NAM or other scheme application.',
  alternates: { canonical: '/training/subsidies/tracking' },
};

/**
 * Kisaan Mela does not receive or process scheme applications, so it cannot show their status.
 * This page sends farmers to the official status pages instead.
 */
export default function SchemeStatusPage() {
  const withStatus = SCHEME_GUIDES.filter((g) => g.statusCheck);
  const withoutStatus = SCHEME_GUIDES.filter((g) => !g.statusCheck);

  return (
    <div className="min-h-screen bg-gray-50 py-10">
      <div className="mx-auto max-w-3xl px-4 sm:px-6">
        <nav aria-label="Breadcrumb" className="text-sm">
          <Link href="/schemes" className="text-green-700 hover:underline">
            ← Government schemes
          </Link>
        </nav>
        <div className="mt-4 rounded-2xl border border-gray-200 bg-white p-6 shadow-sm sm:p-10">
          <h1 className="text-3xl font-bold text-gray-900">Check your scheme application status</h1>
          <p className="mt-4 leading-relaxed text-gray-700">
            Applications for government schemes go to the government, not to Kisaan Mela, so we can’t see or
            track them. Check the status on the official site, using the registration or application number
            the scheme gave you.
          </p>

          <ul className="mt-6 divide-y divide-gray-100 rounded-xl border border-gray-200">
            {withStatus.map((g) => (
              <li key={g.slug} className="flex flex-col gap-2 p-4 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <p className="font-semibold text-gray-900">{g.shortName}</p>
                  <p className="text-sm text-gray-500">
                    {g.statusCheck!.label}
                    {g.helpline ? ` · Helpline ${g.helpline.number}` : ''}
                  </p>
                </div>
                <a
                  href={g.statusCheck!.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="shrink-0 rounded-xl bg-green-700 px-4 py-2 text-center text-sm font-semibold text-white hover:bg-green-800"
                >
                  Open {hostOf(g.statusCheck!.url)} ↗
                </a>
              </li>
            ))}
          </ul>

          {withoutStatus.length > 0 && (
            <p className="mt-6 text-sm leading-relaxed text-gray-600">
              For{' '}
              {withoutStatus.map((g, i) => (
                <span key={g.slug}>
                  {i > 0 && (i === withoutStatus.length - 1 ? ' and ' : ', ')}
                  <Link href={`/schemes/${g.slug}`} className="text-green-700 underline">
                    {g.shortName}
                  </Link>
                </span>
              ))}
              , ask the bank or state agency you applied through. Each guide lists where to apply.
            </p>
          )}

          <p className="mt-6 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
            Never share an OTP, or pay anyone who offers to “speed up” a scheme application. Government schemes
            do not ask for that.
          </p>
        </div>
      </div>
    </div>
  );
}
