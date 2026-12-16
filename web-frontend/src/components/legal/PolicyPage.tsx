import type { ReactNode } from 'react';
import Link from 'next/link';
import { JsonLd } from '@/components/seo/JsonLd';
import { breadcrumbJsonLd } from '@/lib/seo/site';

/** The trust and policy pages, in the order they're listed in the footer and on /help. */
export const TRUST_PAGES = [
  { path: '/how-it-works', label: 'How it works' },
  { path: '/help', label: 'Help centre' },
  { path: '/seller-verification', label: 'Seller verification' },
  { path: '/buyer-safety', label: 'Buyer safety' },
  { path: '/safety', label: 'Safety' },
  { path: '/refund-policy', label: 'Payments & refunds' },
  { path: '/grievance', label: 'Complaints & grievances' },
  { path: '/data-sources', label: 'Where our data comes from' },
  { path: '/editorial-policy', label: 'Editorial policy' },
  { path: '/ai-disclaimer', label: 'AI assistant disclaimer' },
  { path: '/advertising-policy', label: 'Advertising & featured listings' },
  { path: '/partnerships', label: 'Partnerships' },
  { path: '/privacy', label: 'Privacy policy' },
  { path: '/terms', label: 'Terms of use' },
] as const;

/**
 * Bump when a policy's substance changes. A fixed date, not "today": a policy that claims to
 * have been updated on every visit is not telling the reader anything.
 */
export const POLICY_LAST_UPDATED = '16 December 2026';

export const SUPPORT = {
  phone: '+91-9999778321',
  phoneHref: 'tel:+919999778321',
  whatsappHref: 'https://wa.me/919999778321',
  email: 'support@kisaanmela.com',
  hours: 'Monday to Friday 8 am – 8 pm, Saturday and Sunday 9 am – 6 pm (IST)',
} as const;

export function Section({ id, title, children }: { id?: string; title: string; children: ReactNode }) {
  return (
    <section id={id} className="mt-10 first:mt-0">
      <h2 className="text-xl font-semibold text-gray-900 sm:text-2xl">{title}</h2>
      <div className="mt-3 space-y-3 leading-relaxed text-gray-700">{children}</div>
    </section>
  );
}

export function Bullets({ items }: { items: ReactNode[] }) {
  return (
    <ul className="list-disc space-y-2 pl-5">
      {items.map((item, i) => (
        <li key={i}>{item}</li>
      ))}
    </ul>
  );
}

export function ContactLine() {
  return (
    <p>
      Call or WhatsApp{' '}
      <a href={SUPPORT.phoneHref} className="text-green-700 underline">
        {SUPPORT.phone}
      </a>{' '}
      or email{' '}
      <a href={`mailto:${SUPPORT.email}`} className="text-green-700 underline">
        {SUPPORT.email}
      </a>
      . We answer during business hours: {SUPPORT.hours}.
    </p>
  );
}

/** Shared layout for the trust pages: title, lead, sections, and links to the other policies. */
export function PolicyPage({
  path,
  title,
  lead,
  children,
}: {
  path: string;
  title: string;
  lead: ReactNode;
  children: ReactNode;
}) {
  return (
    <div className="min-h-screen bg-gray-50 py-10">
      <JsonLd
        data={breadcrumbJsonLd([
          { name: 'Home', path: '/' },
          { name: 'Help', path: '/help' },
          { name: title, path },
        ])}
      />
      <div className="mx-auto max-w-3xl px-4 sm:px-6">
        <nav aria-label="Breadcrumb" className="text-sm">
          <Link href="/help" className="text-green-700 hover:underline">
            ← Help centre
          </Link>
        </nav>
        <article className="mt-4 rounded-2xl bg-white p-6 shadow-sm ring-1 ring-gray-200 sm:p-10">
          <h1 className="text-3xl font-bold text-gray-900 sm:text-4xl">{title}</h1>
          <p className="mt-2 text-sm text-gray-500">Last updated: {POLICY_LAST_UPDATED}</p>
          <div className="mt-6 text-lg leading-relaxed text-gray-700">{lead}</div>
          <div className="mt-10">{children}</div>
        </article>

        <nav aria-labelledby="more-policies" className="mt-8">
          <h2 id="more-policies" className="text-sm font-semibold uppercase tracking-wide text-gray-500">
            More about how Kisaan Mela works
          </h2>
          <ul className="mt-3 flex flex-wrap gap-x-4 gap-y-2 text-sm">
            {TRUST_PAGES.filter((p) => p.path !== path).map((p) => (
              <li key={p.path}>
                <Link href={p.path} className="text-green-700 hover:underline">
                  {p.label}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
      </div>
    </div>
  );
}
