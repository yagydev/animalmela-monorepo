import type { Metadata } from 'next';
import Link from 'next/link';
import { Bullets, ContactLine, PolicyPage, Section } from '@/components/legal/PolicyPage';

export const metadata: Metadata = {
  alternates: { canonical: '/seller-verification' },
  title: 'Seller verification: what the Verified badge means | Kisaan Mela',
  description:
    'How Kisaan Mela reviews livestock listings, what the "Verified by KisaanMela" badge checks, and what it does not: it is not a health certificate or a guarantee.',
};

export default function SellerVerificationPage() {
  return (
    <PolicyPage
      path="/seller-verification"
      title="Seller verification"
      lead={
        <p>
          Kisaan Mela reviews livestock listings before they appear, and sellers can ask for a{' '}
          <strong>“Verified by KisaanMela”</strong> badge. This page explains exactly what we check, and what the badge does
          not promise.
        </p>
      }
    >
      <Section title="Every listing is reviewed before it goes live">
        <p>
          When a seller posts an animal, the listing starts as <em>pending</em>. Our team looks at it before it is shown to
          buyers and either approves or rejects it. We reject listings that look fake, copied, misleading, or that break our{' '}
          <Link href="/terms" className="text-green-700 underline">
            terms of use
          </Link>
          .
        </p>
      </Section>

      <Section title="How a seller gets the Verified badge">
        <Bullets
          items={[
            'The seller signs in with a mobile number or email confirmed by a one-time code (OTP), and asks for verification from their dashboard.',
            'Our team reviews the listing details and photos against our quality criteria: clear recent photos of the animal, consistent breed, age, lactation and milk-yield details, a real location, and contact details that work.',
            'Only a Kisaan Mela administrator can grant the badge. Sellers cannot add it themselves; older self-declared "verified" ticks are ignored.',
            'We can remove the badge at any time, for example after buyer reports or if details change.',
          ]}
        />
      </Section>

      <Section title="What the badge does not mean">
        <p>The badge is a check of the listing, done online. It is not:</p>
        <Bullets
          items={[
            'a physical inspection of the animal, or a veterinary or health certificate;',
            'proof of the milk yield, pregnancy status, age or breed purity stated by the seller;',
            'a check of the seller’s identity documents or ownership papers;',
            'a guarantee of the sale. Kisaan Mela does not take part in the payment or hand-over.',
          ]}
        />
        <p>
          Always see the animal yourself before paying. Our{' '}
          <Link href="/buyer-safety" className="text-green-700 underline">
            buyer safety checklist
          </Link>{' '}
          explains what to check.
        </p>
      </Section>

      <Section title="Reporting a listing">
        <p>
          Signed-in users can report any livestock listing from its page: fraud, wrong information, animal welfare, already
          sold, duplicate, or something else. Reports go to our moderation queue; a listing we reject also closes its open
          reports.
        </p>
      </Section>

      <Section title="Questions">
        <ContactLine />
      </Section>
    </PolicyPage>
  );
}
