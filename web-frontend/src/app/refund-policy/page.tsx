import type { Metadata } from 'next';
import Link from 'next/link';
import { Bullets, ContactLine, PolicyPage, Section } from '@/components/legal/PolicyPage';

export const metadata: Metadata = {
  alternates: { canonical: '/refund-policy' },
  title: 'Payments and refunds | Kisaan Mela',
  description:
    'Which payments go through Kisaan Mela and which do not. Livestock deals are paid directly to the seller; Kisaan Mela does not hold money or offer payment protection.',
};

export default function RefundPolicyPage() {
  return (
    <PolicyPage
      path="/refund-policy"
      title="Payments and refunds"
      lead={
        <p>
          Most deals found on Kisaan Mela are paid directly between buyer and seller. This page explains which payments, if any,
          go through us, and what happens if something goes wrong.
        </p>
      }
    >
      <Section title="Livestock">
        <p>
          Buyers pay sellers directly, in person or however they agree. Kisaan Mela is not a party to the sale: we do not
          collect the payment, hold it in escrow, or offer a purchase guarantee, so we cannot refund it. If a deal goes wrong,
          see{' '}
          <Link href="/buyer-safety" className="text-green-700 underline">
            buyer safety
          </Link>{' '}
          and report the listing.
        </p>
      </Section>

      <Section title="Listing fees and boosts">
        <Bullets
          items={[
            'Posting a livestock listing is free.',
            'Boosting a listing (showing it as Featured for a few days) is currently free while online payment for boosts is being set up. Before we start charging, the price and these refund terms will be shown to you before you pay.',
          ]}
        />
      </Section>

      <Section title="Mela stalls">
        <p>
          A stall booking made on Kisaan Mela is a request; we do not take stall fees online. Stall fees, if any, are paid to
          the mela organiser on their terms.
        </p>
      </Section>

      <Section title="Orders paid online">
        <p>
          Where a product can be ordered and paid for online on Kisaan Mela, payment is processed by Razorpay. If you were
          charged but your order failed or was not fulfilled, contact us with your order ID. We will check the order with the
          seller and the payment provider, and where a refund is due it goes back to the original payment method. Your bank
          decides how long it takes to show in your account.
        </p>
      </Section>

      <Section title="Contact">
        <ContactLine />
      </Section>
    </PolicyPage>
  );
}
