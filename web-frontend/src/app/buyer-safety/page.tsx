import type { Metadata } from 'next';
import Link from 'next/link';
import { Bullets, ContactLine, PolicyPage, Section } from '@/components/legal/PolicyPage';

export const metadata: Metadata = {
  alternates: { canonical: '/buyer-safety' },
  title: 'Buyer safety: how to buy livestock safely | Kisaan Mela',
  description:
    'A practical checklist for buying a cow, buffalo, goat or sheep found on Kisaan Mela: inspect in person, check milk yield and health records, and never pay the full amount in advance.',
};

export default function BuyerSafetyPage() {
  return (
    <PolicyPage
      path="/buyer-safety"
      title="Buyer safety"
      lead={
        <p>
          On Kisaan Mela, buyers contact sellers directly and pay them directly.{' '}
          <strong>
            Kisaan Mela does not hold your money, does not deliver animals, and does not guarantee any sale.
          </strong>{' '}
          That makes your own checks the most important protection. Use this checklist every time.
        </p>
      }
    >
      <Section title="Before you travel">
        <Bullets
          items={[
            'Talk to the seller on the phone. Ask for recent photos and a short video of the animal walking and being milked.',
            'Ask for the ear-tag number and vaccination records (FMD, HS/BQ and others), and for any veterinary papers.',
            'Compare the asking price with similar listings and our price guide. A price far below the market is a warning sign.',
            'Check whether the listing has the "Verified by KisaanMela" badge, and read what the badge does and does not mean.',
          ]}
        />
      </Section>

      <Section title="When you see the animal">
        <Bullets
          items={[
            'Go in daylight, ideally with someone who knows livestock. Meet at the seller’s farm or a known mandi.',
            'Milk the animal yourself, at the usual milking time, to check the yield. Do this on more than one milking if you can.',
            'Check the teeth for age, the udder and teats, the hooves, and the body condition. Watch the animal walk.',
            'If you can, have a local veterinarian examine the animal, and check pregnancy status for a pregnant animal.',
            'Make sure the ear tag matches the records you were sent.',
          ]}
        />
      </Section>

      <Section title="Paying">
        <Bullets
          items={[
            'Never pay the full amount before you have seen the animal. Be very careful with advance "booking", "transport" or "insurance" fees asked for over the phone.',
            'Pay only the person you met, and get a written receipt with the date, price, both names and the ear-tag number.',
            'Kisaan Mela will never call you to ask for a payment, an OTP or a bank detail. Anyone who does is not us.',
          ]}
        />
      </Section>

      <Section title="Transport">
        <p>
          Moving animals by road has legal requirements in India, such as a fitness certificate and limits on how many animals
          a vehicle may carry. Ask your local veterinary or animal husbandry office what applies before you move an animal, and
          use a transporter you trust.
        </p>
      </Section>

      <Section title="If something goes wrong">
        <Bullets
          items={[
            <>
              Report the listing from its page, or tell us using the contact details below. We review reports and remove
              listings and sellers that break our rules. See{' '}
              <Link href="/grievance" className="text-green-700 underline">
                complaints &amp; grievances
              </Link>
              .
            </>,
            'If you were cheated or threatened, report it to the police. For cyber fraud, call 1930 or file a complaint at cybercrime.gov.in. In an emergency, call 112.',
          ]}
        />
        <ContactLine />
      </Section>
    </PolicyPage>
  );
}
