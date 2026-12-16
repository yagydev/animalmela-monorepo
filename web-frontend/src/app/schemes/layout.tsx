import type { Metadata } from 'next';
import type { ReactNode } from 'react';

export const metadata: Metadata = {
  title: 'Government schemes for farmers: PM-KISAN, PMFBY, KCC and more | Kisaan Mela',
  description:
    'Independent guide to government schemes for Indian farmers, with links to the official portals. Checked guides list eligibility, documents, how to apply and their official sources.',
  alternates: { canonical: '/schemes' },
};

export default function SchemesLayout({ children }: { children: ReactNode }) {
  return children;
}
