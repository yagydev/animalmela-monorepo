import type { Metadata } from 'next';
import Link from 'next/link';
import { Bullets, ContactLine, PolicyPage, Section } from '@/components/legal/PolicyPage';

export const metadata: Metadata = {
  alternates: { canonical: '/editorial-policy' },
  title: 'Editorial policy | Kisaan Mela',
  description:
    'How Kisaan Mela writes, checks, labels and corrects its guides, news and event information, and how sponsored and AI-generated content is marked.',
};

export default function EditorialPolicyPage() {
  return (
    <PolicyPage
      path="/editorial-policy"
      title="Editorial policy"
      lead={
        <p>
          Our guides, news, event listings and scheme summaries are meant to help farmers make real decisions. These are the
          rules we follow when we publish them.
        </p>
      }
    >
      <Section title="Accuracy first">
        <Bullets
          items={[
            'We publish only what we can support with a source: an official site, an organiser, a research institution or our own reporting.',
            'Time-sensitive information (mela dates, scheme deadlines, prices) shows when it was last checked. We would rather say “not confirmed” than guess.',
            'We do not publish statistics, testimonials or success stories we cannot back up.',
            'Advice on animal health, pesticides or medicines is general information. For a specific animal or field, consult a veterinarian or your local Krishi Vigyan Kendra.',
          ]}
        />
      </Section>

      <Section title="Independence">
        <p>
          Kisaan Mela is an independent platform. It is not part of any government department, and we do not charge farmers
          for information about government schemes.
        </p>
      </Section>

      <Section title="Sponsored content and advertising">
        <p>
          Paid placements are always labelled, and payment never changes what our guides say. See our{' '}
          <Link href="/advertising-policy" className="text-green-700 underline">
            advertising policy
          </Link>
          .
        </p>
      </Section>

      <Section title="AI-generated content">
        <p>
          Answers from our PashuGyan assistant are generated automatically and are labelled as such. We do not publish
          AI-written articles as if a person wrote them. See the{' '}
          <Link href="/ai-disclaimer" className="text-green-700 underline">
            AI assistant disclaimer
          </Link>
          .
        </p>
      </Section>

      <Section title="Corrections">
        <p>
          If something we published is wrong, tell us. We correct factual errors promptly, and where a correction changes the
          meaning of a guide we note it on the page.
        </p>
        <ContactLine />
      </Section>
    </PolicyPage>
  );
}
