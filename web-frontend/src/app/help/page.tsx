import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import Link from 'next/link';
import { Bullets, ContactLine, PolicyPage, Section, TRUST_PAGES } from '@/components/legal/PolicyPage';

export const metadata: Metadata = {
  alternates: { canonical: '/help' },
  title: 'Help centre | Kisaan Mela',
  description:
    'Help with signing in, buying and selling livestock, kisan melas, reporting a problem and contacting Kisaan Mela.',
};

const L = ({ href, children }: { href: string; children: ReactNode }) => (
  <Link href={href} className="text-green-700 underline">
    {children}
  </Link>
);

export default function HelpPage() {
  return (
    <PolicyPage
      path="/help"
      title="Help centre"
      lead={<p>Quick answers to the most common questions, and where to go for everything else.</p>}
    >
      <Section title="Signing in">
        <Bullets
          items={[
            'Sign in with your mobile number or email. We send a one-time code (OTP); there is no password to remember.',
            'Never share your OTP with anyone, including someone who says they are from Kisaan Mela. We will never ask for it.',
            'Didn’t get the code? Wait 30 seconds and tap resend. Codes are limited per hour to stop misuse.',
          ]}
        />
      </Section>

      <Section title="Buying livestock">
        <Bullets
          items={[
            <>
              Find animals in the <L href="/marketplace/livestock">livestock marketplace</L> and contact the seller with the
              enquiry form or WhatsApp.
            </>,
            <>
              You pay the seller directly; Kisaan Mela does not handle livestock payments. Follow the{' '}
              <L href="/buyer-safety">buyer safety checklist</L>.
            </>,
            <>
              Compare prices with the <L href="/marketplace/livestock/price-guide">price guide</L>.
            </>,
          ]}
        />
      </Section>

      <Section title="Selling livestock">
        <Bullets
          items={[
            <>
              <L href="/marketplace/livestock/sell">List your animal</L> for free. We review listings before they go live.
            </>,
            <>
              Ask for the Verified badge from your dashboard. See <L href="/seller-verification">what we check</L>.
            </>,
            'Mark the animal as sold when it is, so buyers stop calling.',
          ]}
        />
      </Section>

      <Section title="Melas">
        <Bullets
          items={[
            <>
              Browse <L href="/events">melas by state and year</L>. Each mela shows whether its details have been verified.
            </>,
            'Always confirm dates with the organiser before you travel.',
            <>
              Organising a mela? See <L href="/partnerships">partnerships</L>.
            </>,
          ]}
        />
      </Section>

      <Section title="Something wrong?">
        <Bullets
          items={[
            'Report a listing from its page while signed in.',
            <>
              For anything else, see <L href="/grievance">complaints and grievances</L>.
            </>,
          ]}
        />
        <ContactLine />
      </Section>

      <Section title="All policies">
        <ul className="grid gap-2 sm:grid-cols-2">
          {TRUST_PAGES.filter((p) => p.path !== '/help').map((p) => (
            <li key={p.path}>
              <L href={p.path}>{p.label}</L>
            </li>
          ))}
        </ul>
      </Section>
    </PolicyPage>
  );
}
