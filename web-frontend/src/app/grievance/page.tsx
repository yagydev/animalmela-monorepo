import type { Metadata } from 'next';
import Link from 'next/link';
import { Bullets, ContactLine, PolicyPage, Section, SUPPORT } from '@/components/legal/PolicyPage';

export const metadata: Metadata = {
  alternates: { canonical: '/grievance' },
  title: 'Complaints and grievances | Kisaan Mela',
  description:
    'How to complain about a listing, a user, content on Kisaan Mela or how we handled your data, and what happens after you complain.',
};

export default function GrievancePage() {
  return (
    <PolicyPage
      path="/grievance"
      title="Complaints and grievances"
      lead={
        <p>
          If something on Kisaan Mela is wrong, harmful or unfair, tell us. This page explains how to complain and what happens
          next.
        </p>
      }
    >
      <Section title="What you can complain about">
        <Bullets
          items={[
            'A listing that is fake, misleading, already sold, a duplicate, or raises an animal-welfare concern.',
            'A user who cheated, threatened or harassed you.',
            'Wrong or out-of-date information, such as a mela’s dates or a scheme’s details.',
            'Content that is unlawful, or that uses your photos or personal details without permission.',
            'How we handled your account or personal data.',
          ]}
        />
      </Section>

      <Section title="How to complain">
        <Bullets
          items={[
            'For a livestock listing: use “Report” on the listing page while signed in. This is the fastest route.',
            <>
              For anything else, email{' '}
              <a href={`mailto:${SUPPORT.email}?subject=Grievance`} className="text-green-700 underline">
                {SUPPORT.email}
              </a>{' '}
              with the subject “Grievance”, or call or WhatsApp {SUPPORT.phone}.
            </>,
            'Include the page link or listing, what happened and when, and how we can reach you. Screenshots help.',
          ]}
        />
      </Section>

      <Section title="What happens next">
        <Bullets
          items={[
            'We acknowledge your complaint within 24 hours (business days) and give you a reference.',
            'We aim to resolve it within 15 days, and tell you what we decided and why.',
            'Where content is unlawful or a listing is fraudulent, we remove it and can block the account.',
            'We may need to share information with the police or other authorities when the law requires it.',
          ]}
        />
        <p>
          If you think a crime was committed, also report it to the police. For online fraud, call 1930 or use
          cybercrime.gov.in.
        </p>
      </Section>

      <Section title="Contact">
        <ContactLine />
        <p>
          See also our{' '}
          <Link href="/privacy" className="text-green-700 underline">
            privacy policy
          </Link>{' '}
          and{' '}
          <Link href="/terms" className="text-green-700 underline">
            terms of use
          </Link>
          .
        </p>
      </Section>
    </PolicyPage>
  );
}
