import type { Metadata } from 'next';
import Link from 'next/link';
import { Bullets, ContactLine, PolicyPage, Section } from '@/components/legal/PolicyPage';

export const metadata: Metadata = {
  alternates: { canonical: '/ai-disclaimer' },
  title: 'AI assistant disclaimer (Kisaan AI and PashuGyan) | Kisaan Mela',
  description:
    'What the PashuGyan livestock assistant on Kisaan Mela is, how it works, its limits, and what happens to the questions you ask it.',
};

export default function AiDisclaimerPage() {
  return (
    <PolicyPage
      path="/ai-disclaimer"
      title="AI assistant disclaimer"
      lead={
        <p>
          PashuGyan is the chat assistant on livestock listings. It answers general questions about breeds, feeding, care,
          pricing and selling. It is a helpful starting point, <strong>not a veterinarian and not a guarantee</strong>.
        </p>
      }
    >
      <Section title="Kisaan AI">
        <p>The <Link href="/kisaan-ai" className="underline">farm assistant</Link> searches published calendars, checked scheme guides and service links. Matches can be wrong. Follow the linked source to confirm dates and eligibility.</p>
        <p>The last ten exchanges stay in page memory until you clear the chat or reload. Follow-ups send topic and location context to our server. With your consent, Anthropic can classify a question, rank relevant guide excerpts or identify visible signs in a resized plant photo. Images cannot establish a diagnosis or a treatment. Do not include private information. Weather and market searches use the selected location with the relevant data providers. Browser dictation may use the browser provider’s servers.</p>
      </Section>
      <Section title="How PashuGyan works">
        <Bullets
          items={[
            'Your question, and short details of the listing you are viewing, are sent to an AI model provided by Anthropic (Claude), which writes the answer.',
            'If the AI service is unavailable, you get a short pre-written answer on the same topic instead.',
            'Answers are generated automatically and are not checked by a person before you see them.',
          ]}
        />
      </Section>

      <Section title="Limits">
        <Bullets
          items={[
            'Answers can be wrong, out of date, or not right for your animal, breed or region.',
            'PashuGyan cannot examine an animal. It does not diagnose illness, prescribe medicines or doses, or confirm pregnancy, age or milk yield.',
            'Prices it mentions are rough ranges, not a valuation.',
            'If an animal is sick or injured, contact a veterinarian or your nearest government veterinary hospital straight away.',
          ]}
        />
      </Section>

      <Section title="Your questions and privacy">
        <Bullets
          items={[
            'Don’t type phone numbers, Aadhaar or bank details, or other personal information into the chat.',
            <>
              Questions are sent to our AI provider to produce the answer, as described in our{' '}
              <Link href="/privacy" className="text-green-700 underline">
                privacy policy
              </Link>
              .
            </>,
            'To prevent abuse, the number of questions per hour is limited.',
          ]}
        />
      </Section>

      <Section title="Report a bad answer">
        <ContactLine />
      </Section>
    </PolicyPage>
  );
}
