import type { Metadata } from 'next';
import MarketplaceClient from './MarketplaceClient';

// Kept from the client page, which used to declare it.
export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Kisaan Mela Marketplace — livestock, seeds, equipment and farm services',
  description:
    'Browse the Kisaan Mela marketplace for Indian farmers: livestock, seeds, farm equipment, organic produce and agricultural services from sellers across India.',
  alternates: { canonical: '/marketplace' },
};

export default function MarketplacePage() {
  return <MarketplaceClient />;
}
