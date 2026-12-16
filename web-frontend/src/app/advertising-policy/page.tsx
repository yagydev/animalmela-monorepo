import type { Metadata } from 'next';
import Link from 'next/link';
import { Bullets, ContactLine, PolicyPage, Section } from '@/components/legal/PolicyPage';

export const metadata: Metadata = {
  alternates: { canonical: '/advertising-policy' },
  title: 'Advertising and featured listings | Kisaan Mela',
  description:
    'How featured (boosted) listings and any advertising are labelled on Kisaan Mela, what we accept, and what we never allow.',
};

export default function AdvertisingPolicyPage() {
  return (
    <PolicyPage
      path="/advertising-policy"
      title="Advertising and featured listings"
      lead={
        <p>
          Anything that is shown more prominently because someone paid, or could pay, for it is labelled. Paid placement never
          changes what our guides, scheme pages or event information say.
        </p>
      }
    >
      <Section title="Featured livestock listings">
        <Bullets
          items={[
            'A seller can boost a listing for 3, 5 or 10 days. A boosted listing carries a “Featured” label and can appear higher in results.',
            'Boosting is currently free while online payment for it is being set up. Prices will be shown before anyone is charged.',
            'Featured does not mean verified. The “Verified by KisaanMela” badge is separate and cannot be bought.',
            'Featured listings go through the same review as every other listing.',
          ]}
        />
      </Section>

      <Section title="Featured melas">
        <p>
          Some melas are shown as “Featured” on the events pages to highlight large or popular fairs. This is an editorial
          choice; no one pays for it today. If that changes, paid placements will be labelled as sponsored.
        </p>
      </Section>

      <Section title="Advertising we would accept, and what we will not">
        <p>If we carry advertising, it will be clearly marked “Sponsored” or “Advertisement”. We will not accept ads for:</p>
        <Bullets
          items={[
            'banned or unregistered pesticides, or medicines and veterinary drugs sold without the required prescription;',
            'loans, investments or schemes that promise guaranteed or unrealistic returns;',
            'anything that pretends to be a government scheme or official body;',
            'products that are illegal to sell in India.',
          ]}
        />
      </Section>

      <Section title="Advertise or sponsor">
        <p>
          Agri businesses, mela organisers and institutions can write to us. See{' '}
          <Link href="/partnerships" className="text-green-700 underline">
            partnerships
          </Link>
          .
        </p>
        <ContactLine />
      </Section>
    </PolicyPage>
  );
}
