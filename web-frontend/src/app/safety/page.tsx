import type { Metadata } from 'next';
import Link from 'next/link';
import { Bullets, ContactLine, PolicyPage, Section } from '@/components/legal/PolicyPage';

export const metadata: Metadata = {
  alternates: { canonical: '/safety' },
  title: 'Safety on Kisaan Mela',
  description:
    'How Kisaan Mela protects accounts and reviews listings, what buyers and sellers should do to stay safe, our animal welfare rules, and how to report a problem.',
};

export default function SafetyPage() {
  return (
    <PolicyPage
      path="/safety"
      title="Safety on Kisaan Mela"
      lead={
        <p>
          What we do to keep the marketplace safe, and what you should do yourself. In short: we review listings and act on
          reports, but deals happen between people, so check before you pay.
        </p>
      }
    >
      <Section title="What we do">
        <Bullets
          items={[
            'Accounts sign in with a one-time code (OTP) sent to a mobile number or email, so every account has a working contact. The number of codes is limited to stop misuse.',
            'Every livestock listing is reviewed by our team before buyers see it.',
            <>
              The “Verified by KisaanMela” badge is granted only by our team, after a review. See{' '}
              <Link href="/seller-verification" className="text-green-700 underline">
                what it checks
              </Link>
              .
            </>,
            'Anyone signed in can report a listing. We review reports and remove listings and accounts that break our rules.',
            'The site uses HTTPS, so what you send us is encrypted in transit.',
          ]}
        />
        <p>
          We don’t check identity documents, inspect animals, or handle livestock payments. That is why your own checks
          matter.
        </p>
      </Section>

      <Section title="Protect your account">
        <Bullets
          items={[
            'Never share your OTP. Kisaan Mela will never call or message you to ask for it, or for bank or card details.',
            'If someone asks you to pay to “unlock” a buyer, a badge or a listing, it is a scam. Report it to us.',
          ]}
        />
      </Section>

      <Section title="Buyers">
        <p>
          See the animal in person, milk it yourself, and never pay the full amount in advance. Our{' '}
          <Link href="/buyer-safety" className="text-green-700 underline">
            buyer safety checklist
          </Link>{' '}
          covers what to check.
        </p>
      </Section>

      <Section title="Sellers">
        <Bullets
          items={[
            'Describe the animal honestly, with clear recent photos. Listings with wrong information are removed.',
            'Have vaccination and veterinary records ready to show buyers.',
            'Meet buyers in daylight, at your farm or a known mandi, and don’t hand over an animal before you are paid.',
            'Mark the listing as sold once it is.',
          ]}
        />
      </Section>

      <Section title="Animal welfare">
        <Bullets
          items={[
            'Animals must be listed and sold in line with Indian animal welfare and transport laws.',
            'Listings for sick, injured or very young animals separated from their mothers for sale are not allowed.',
            'Report welfare concerns with the “animal welfare” reason on the listing. We remove listings that break these rules.',
          ]}
        />
      </Section>

      <Section title="Report a problem">
        <p>
          Use “Report” on a listing, or see{' '}
          <Link href="/grievance" className="text-green-700 underline">
            complaints and grievances
          </Link>
          .
        </p>
        <ContactLine />
        <p className="font-semibold text-gray-900">
          If anyone is in danger, call 112 (India’s emergency number) first. For online fraud, call 1930 or use
          cybercrime.gov.in.
        </p>
      </Section>
    </PolicyPage>
  );
}
