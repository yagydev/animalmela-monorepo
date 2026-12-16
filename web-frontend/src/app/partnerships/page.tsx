import type { Metadata } from 'next';
import Link from 'next/link';
import { Bullets, PolicyPage, Section, SUPPORT } from '@/components/legal/PolicyPage';

export const metadata: Metadata = {
  alternates: { canonical: '/partnerships' },
  title: 'Partner with Kisaan Mela',
  description:
    'Mela organisers, agricultural universities, KVKs, FPOs and agri businesses: how to list a mela, share verified information or work with Kisaan Mela.',
};

export default function PartnershipsPage() {
  const mail = (subject: string) => `mailto:${SUPPORT.email}?subject=${encodeURIComponent(subject)}`;
  return (
    <PolicyPage
      path="/partnerships"
      title="Partner with Kisaan Mela"
      lead={
        <p>
          We want farmers to find accurate, current information in one place. If you run melas, advise farmers, or serve them,
          we would like to hear from you.
        </p>
      }
    >
      <Section title="Mela organisers">
        <Bullets
          items={[
            'Send us your mela’s confirmed dates, venue, timings, entry fee and registration link, and a link to your official page.',
            'We mark the listing as confirmed and show when it was checked. Tell us about postponements and cancellations so farmers don’t travel for nothing.',
            <>
              <a href={mail('List our mela')} className="text-green-700 underline">
                Email us about a mela
              </a>{' '}
              or use{' '}
              <Link href="/events/register" className="text-green-700 underline">
                Join Mela
              </Link>
              .
            </>,
          ]}
        />
      </Section>

      <Section title="Universities, KVKs and extension services">
        <p>
          We can link to your advisories, crop calendars and training programmes, and credit you as the source. Expert review of
          our guides is especially welcome.{' '}
          <a href={mail('Knowledge partnership')} className="text-green-700 underline">
            Email us
          </a>
          .
        </p>
      </Section>

      <Section title="FPOs, dairies and agri businesses">
        <p>
          Buyers, input suppliers and service providers can talk to us about listings and labelled sponsorships. Our{' '}
          <Link href="/advertising-policy" className="text-green-700 underline">
            advertising policy
          </Link>{' '}
          explains what we accept.{' '}
          <a href={mail('Business partnership')} className="text-green-700 underline">
            Email us
          </a>
          .
        </p>
      </Section>

      <Section title="What we ask of partners">
        <Bullets
          items={[
            'Information you send us must be accurate, and you must be allowed to share it.',
            'No claims we can’t support: we don’t publish unverifiable statistics or testimonials.',
            'Partnership does not buy a Verified badge or a change in our editorial content.',
          ]}
        />
      </Section>
    </PolicyPage>
  );
}
