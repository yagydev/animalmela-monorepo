import type { Metadata } from 'next';
import Link from 'next/link';
import { Bullets, ContactLine, PolicyPage, Section } from '@/components/legal/PolicyPage';

export const metadata: Metadata = {
  alternates: { canonical: '/data-sources' },
  title: 'Where our data comes from | Kisaan Mela',
  description:
    'Sources for the melas, listings, livestock prices and government schemes shown on Kisaan Mela, how current each is, and how we label information we have not verified.',
};

export default function DataSourcesPage() {
  return (
    <PolicyPage
      path="/data-sources"
      title="Where our data comes from"
      lead={
        <p>
          Farmers make decisions with what they read here, so we say where each kind of information comes from and how current
          it is. When we have not checked something, we say so on the page.
        </p>
      }
    >
      <Section id="events" title="Melas and events">
        <Bullets
          items={[
            'Our list starts from a list of well-known recurring kisan melas, compiled from public information: the city, the mandi and the month each is usually held.',
            'For those melas we know the usual month, not this year’s dates. They are shown as “Usually held in …, dates not confirmed” until someone checks.',
            'An editor verifies a mela by checking it with the organiser or an official page. The event page then shows its status (confirmed, tentative, postponed or cancelled), the link that was checked, and the date of the check.',
            'A check more than three months old, for a mela that hasn’t happened yet, is marked as possibly out of date.',
            'Melas whose dates are not confirmed are not given dates in the information we send to search engines.',
          ]}
        />
        <p>
          Kisaan Mela does not organise these melas. Always confirm with the organiser before you travel.{' '}
          <Link href="/events" className="text-green-700 underline">
            Browse melas
          </Link>
        </p>
      </Section>

      <Section title="Livestock listings">
        <p>
          Listings are written by the sellers. We review each one before it goes live and verify some on request (see{' '}
          <Link href="/seller-verification" className="text-green-700 underline">
            seller verification
          </Link>
          ), but details like milk yield, age and pregnancy status are the seller’s statements until you check them yourself.
        </p>
      </Section>

      <Section title="Livestock price guide">
        <p>
          The{' '}
          <Link href="/marketplace/livestock/price-guide" className="text-green-700 underline">
            price guide
          </Link>{' '}
          is a table of indicative price ranges compiled by the Kisaan Mela team, with its last update date shown on the page.
          It is not a live mandi price feed and not a valuation of any animal.
        </p>
      </Section>

      <Section title="Government schemes">
        <p>
          Scheme summaries link to the official government site for each scheme, and to{' '}
          <a href="https://www.myscheme.gov.in/" target="_blank" rel="noopener noreferrer" className="text-green-700 underline">
            myscheme.gov.in
          </a>
          . Eligibility and amounts change; the official site is always the authority. Kisaan Mela is not part of the
          government and does not take applications.
        </p>
        <p>
          Schemes with a full guide (for example{' '}
          <Link href="/schemes/pm-kisan" className="text-green-700 underline">
            PM-KISAN
          </Link>
          ) list the official pages each fact came from and the date we last read them. We re-check a guide at least
          every six months; after that it is marked as possibly out of date until someone checks it again. Scheme cards
          without a checked date have not been checked yet.
        </p>
      </Section>

      <Section title="Mandi prices and weather">
        <p>Our <Link className="underline" href="/mandi-prices">mandi comparison</Link> uses daily reports from the Government of India open data portal. Each price shows its market arrival date. Historical reports may differ from current offers. Transport and fee estimates come from your input. The <Link href="/weather" className="underline">weather outlook</Link> uses OpenWeather forecasts and a fallback for supported town centres. We summarise hourly forecasts from <a href="https://api.met.no/">MET Norway</a> and round selected Indian town coordinates from <a href="https://download.geonames.org/export/dump/">GeoNames cities15000</a> under <a href="https://creativecommons.org/licenses/by/4.0/">CC BY 4.0</a>. Rainfall amounts and rain probabilities are different measures. Refer to IMD for official warnings.</p>
      </Section>

      <Section title="Spotted a mistake?">
        <ContactLine />
      </Section>
    </PolicyPage>
  );
}
