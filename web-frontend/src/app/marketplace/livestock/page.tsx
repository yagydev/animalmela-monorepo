import type { Metadata } from 'next';
import Link from 'next/link';
import { JsonLd } from '@/components/seo/JsonLd';
import { breadcrumbJsonLd } from '@/lib/seo/site';
import LivestockMarketplaceClient from './LivestockMarketplaceClient';

export const metadata: Metadata = {
  title: 'Buy & sell cows, buffaloes, goats and sheep in India | Kisaan Mela',
  description:
    'Livestock for sale directly from farmers across India: cows, buffaloes, goats, sheep and poultry. Filter by state, breed, milk yield and price, and contact sellers on WhatsApp. Listing is free.',
  alternates: { canonical: '/marketplace/livestock' },
};

/**
 * Server wrapper: the listing grid is a client component (it reads the URL filters), so on its own
 * the page ships no crawlable text. This adds metadata and a short server-rendered summary.
 */
export default function LivestockMarketplacePage() {
  return (
    <>
      <JsonLd
        data={breadcrumbJsonLd([
          { name: 'Home', path: '/' },
          { name: 'Livestock', path: '/marketplace/livestock' },
        ])}
      />
      <LivestockMarketplaceClient />
      <section aria-labelledby="livestock-about" className="bg-white border-t border-gray-200">
        <div className="mx-auto max-w-4xl px-4 py-10 text-gray-700 sm:px-6 lg:px-8">
          <h2 id="livestock-about" className="text-xl font-bold text-gray-900">
            About the Kisaan Mela livestock marketplace
          </h2>
          <p className="mt-3 leading-relaxed">
            Kisaan Mela is an Indian marketplace where farmers and dairy owners sell cows, buffaloes, goats, sheep
            and poultry directly to buyers. Each listing shows the breed, age, lactation, daily milk yield, price and
            location, and listings are reviewed before they go live. Buyers contact sellers through the enquiry form
            or WhatsApp and should always inspect the animal in person before paying. Basic listings are free.
          </p>
          <ul className="mt-4 flex flex-wrap gap-x-6 gap-y-2 text-sm font-medium">
            <li><Link href="/marketplace/livestock/guide" className="text-green-700 hover:underline">How to buy and sell livestock</Link></li>
            <li><Link href="/marketplace/livestock/price-guide" className="text-green-700 hover:underline">Livestock price guide</Link></li>
            <li><Link href="/how-it-works#faq" className="text-green-700 hover:underline">Kisaan Mela FAQ</Link></li>
          </ul>
        </div>
      </section>
    </>
  );
}
