import BreedComparison from './BreedComparison';
export const metadata = {
  title: 'Dairy breed guides | Kisaan Mela',
  description:
    'Compare Murrah, Gir, Sahiwal, Holstein Friesian and Jersey. Check records with sellers and browse livestock.',
  alternates: { canonical: '/marketplace/livestock/breeds' },
};
export default function Page() {
  return <BreedComparison />;
}
