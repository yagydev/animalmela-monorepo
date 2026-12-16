import { redirect } from 'next/navigation';

// Use the searchable inventory of approved listings.
export default function BuyPage() {
  redirect('/marketplace');
}
