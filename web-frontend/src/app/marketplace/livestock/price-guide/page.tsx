import Link from 'next/link';
import { Metadata } from 'next';

export const metadata: Metadata = {
  alternates: { canonical: '/marketplace/livestock/price-guide' },
  title: 'Livestock Price Guide 2026 — KisaanMela',
  description: 'Find fair market prices for cows, buffaloes, goats, sheep and poultry in India. Updated breed-wise price ranges for 2026.',
};

const PRICE_DATA = [
  {
    type: 'Cow',
    emoji: '🐄',
    color: 'green',
    breeds: [
      { breed: 'HF (Holstein Friesian)', milk: '18-25 L/day', priceRange: '₹65,000 – ₹1,20,000', notes: 'High milk, needs quality feed' },
      { breed: 'Jersey Cross', milk: '15-20 L/day', priceRange: '₹50,000 – ₹90,000', notes: 'Good in humid climates' },
      { breed: 'Sahiwal', milk: '8-12 L/day', priceRange: '₹40,000 – ₹70,000', notes: 'Disease-resistant desi breed' },
      { breed: 'Gir', milk: '10-15 L/day', priceRange: '₹45,000 – ₹80,000', notes: 'High A2 milk demand; Gujarat premium' },
      { breed: 'Kankrej', milk: '6-10 L/day', priceRange: '₹35,000 – ₹60,000', notes: 'Also valued for draught work' },
      { breed: 'Desi (mixed)', milk: '4-8 L/day', priceRange: '₹20,000 – ₹45,000', notes: 'Low input, low maintenance' },
    ],
  },
  {
    type: 'Buffalo',
    emoji: '🐃',
    color: 'blue',
    breeds: [
      { breed: 'Murrah', milk: '14-22 L/day', priceRange: '₹70,000 – ₹1,40,000', notes: 'Highest milk fat (7-8%); best price' },
      { breed: 'Surti', milk: '10-14 L/day', priceRange: '₹50,000 – ₹85,000', notes: 'Popular in Gujarat & Maharashtra' },
      { breed: 'Jaffarabadi', milk: '12-18 L/day', priceRange: '₹60,000 – ₹1,10,000', notes: 'Largest buffalo breed; Gujarat' },
      { breed: 'Nili-Ravi', milk: '12-16 L/day', priceRange: '₹55,000 – ₹95,000', notes: 'Punjab/Haryana border areas' },
      { breed: 'Desi (mixed)', milk: '6-10 L/day', priceRange: '₹30,000 – ₹55,000', notes: 'Hardy, easy to manage' },
    ],
  },
  {
    type: 'Goat',
    emoji: '🐐',
    color: 'amber',
    breeds: [
      { breed: 'Jamunapari', milk: '2-3 L/day', priceRange: '₹12,000 – ₹25,000 (doe)', notes: 'Largest Indian goat; UP & MP' },
      { breed: 'Barbari', milk: '1-2 L/day', priceRange: '₹8,000 – ₹18,000 (doe)', notes: 'Good for meat + milk; twin births' },
      { breed: 'Beetal', milk: '2-4 L/day', priceRange: '₹10,000 – ₹22,000 (doe)', notes: 'Punjab; high milk yield' },
      { breed: 'Sirohi', milk: '1-1.5 L/day', priceRange: '₹6,000 – ₹14,000 (doe)', notes: 'Rajasthan; drought-hardy' },
      { breed: 'Black Bengal', milk: '0.5-1 L/day', priceRange: '₹5,000 – ₹12,000 (doe)', notes: 'Excellent meat quality; East India' },
    ],
  },
  {
    type: 'Sheep',
    emoji: '🐑',
    color: 'purple',
    breeds: [
      { breed: 'Nellore', milk: '—', priceRange: '₹4,000 – ₹9,000/head', notes: 'South India; fast growth; meat breed' },
      { breed: 'Deccani', milk: '—', priceRange: '₹3,500 – ₹7,500/head', notes: 'Maharashtra/Karnataka; dual purpose' },
      { breed: 'Chokla', milk: '—', priceRange: '₹3,000 – ₹6,500/head', notes: 'Rajasthan; fine wool' },
      { breed: 'Marwari', milk: '—', priceRange: '₹3,000 – ₹7,000/head', notes: 'Rajasthan; desert-hardy' },
    ],
  },
  {
    type: 'Poultry',
    emoji: '🐔',
    color: 'orange',
    breeds: [
      { breed: 'Kadaknath (Black Hen)', milk: '—', priceRange: '₹600 – ₹1,200/bird', notes: 'Premium black meat; Madhya Pradesh' },
      { breed: 'Desi Hen (Country)', milk: '—', priceRange: '₹300 – ₹600/bird', notes: 'Eggs + meat; backyard farming' },
      { breed: 'Broiler (8 weeks)', milk: '—', priceRange: '₹160 – ₹240/kg live', notes: 'Commercial meat; fast growth' },
      { breed: 'Layer (18 weeks)', milk: '—', priceRange: '₹400 – ₹550/bird', notes: 'Commercial eggs; starts laying at 18-20 wks' },
    ],
  },
];

const TIPS = [
  { icon: '🥛', tip: 'Check milk yield in front of you', detail: 'Ask to milk the animal before buying. Record morning + evening yield.' },
  { icon: '📋', tip: 'Ask for health records', detail: 'Vaccination history (FMD, BQ, HS) adds ₹5,000–10,000 to fair value.' },
  { icon: '🔍', tip: 'Check lactation number', detail: 'Peak production is 2nd–4th lactation. Avoid 6th+ for dairy cows.' },
  { icon: '📸', tip: 'Demand photos before visiting', detail: 'Side view, udder, and face photos help verify breed and body condition.' },
  { icon: '🤝', tip: 'Negotiate on transport', detail: 'Buyer typically pays transport. Add ₹1,500–4,000 per 100 km to your budget.' },
  { icon: '📄', tip: 'Get a sale receipt', detail: 'Written receipt with seller name, Aadhaar, animal age, and price protects both parties.' },
];

export default function PriceGuidePage() {
  return (
    <div className="min-h-screen bg-gradient-to-b from-green-50/60 to-gray-50 pb-16">
      {/* Header */}
      <div className="bg-white border-b border-green-100">
        <div className="mx-auto max-w-5xl px-4 py-10 sm:px-6 lg:px-8">
          <Link href="/marketplace/livestock" className="text-sm font-medium text-green-700 hover:underline">
            ← Livestock marketplace
          </Link>
          <h1 className="mt-3 text-3xl font-extrabold text-gray-900 sm:text-4xl">
            💰 Livestock Price Guide 2026
          </h1>
          <p className="mt-3 max-w-2xl text-gray-600">
            Breed-wise fair market price ranges across India. Use these as a reference — actual prices vary by state, animal quality, milk yield, and season.
          </p>
          <p className="mt-2 text-sm text-gray-400">Last updated: December 2026 · Based on mandi data & KisaanMela listings</p>
        </div>
      </div>

      <div className="mx-auto max-w-5xl px-4 py-10 sm:px-6 lg:px-8 space-y-10">
        {/* Price tables */}
        {PRICE_DATA.map((group) => (
          <section key={group.type}>
            <h2 className="mb-4 flex items-center gap-2 text-xl font-bold text-gray-900">
              {group.emoji} {group.type} Prices
            </h2>
            <div className="overflow-x-auto rounded-2xl ring-1 ring-gray-200 shadow-sm">
              <table className="min-w-full bg-white text-sm">
                <thead>
                  <tr className="bg-green-50 text-left">
                    <th className="px-4 py-3 font-semibold text-gray-700">Breed</th>
                    <th className="px-4 py-3 font-semibold text-gray-700">Milk Yield</th>
                    <th className="px-4 py-3 font-semibold text-green-800">Price Range (₹)</th>
                    <th className="px-4 py-3 font-semibold text-gray-700 hidden sm:table-cell">Notes</th>
                  </tr>
                </thead>
                <tbody>
                  {group.breeds.map((row, i) => (
                    <tr key={row.breed} className={i % 2 === 0 ? 'bg-white' : 'bg-gray-50'}>
                      <td className="px-4 py-3 font-medium text-gray-900">{row.breed}</td>
                      <td className="px-4 py-3 text-gray-600">{row.milk}</td>
                      <td className="px-4 py-3 font-semibold text-green-800">{row.priceRange}</td>
                      <td className="px-4 py-3 text-gray-500 hidden sm:table-cell">{row.notes}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        ))}

        {/* Buyer tips */}
        <section>
          <h2 className="mb-5 text-xl font-bold text-gray-900">📋 Tips before you buy</h2>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {TIPS.map((t) => (
              <div key={t.tip} className="rounded-2xl bg-white p-5 shadow-sm ring-1 ring-gray-200">
                <p className="text-2xl mb-2">{t.icon}</p>
                <p className="font-semibold text-gray-900">{t.tip}</p>
                <p className="mt-1 text-sm text-gray-500">{t.detail}</p>
              </div>
            ))}
          </div>
        </section>

        {/* Disclaimer */}
        <div className="rounded-2xl border border-amber-200 bg-amber-50 px-6 py-5 text-sm text-amber-800">
          <strong>Disclaimer:</strong> These are indicative market price ranges, not guaranteed values. Prices depend on animal health, milk yield at the time of sale, breed purity, demand in your area, and negotiation. Always do your own due diligence before buying.
        </div>

        {/* CTA */}
        <div className="flex flex-wrap gap-4">
          <Link href="/marketplace/livestock" className="inline-flex items-center rounded-xl bg-green-600 px-6 py-3 text-sm font-semibold text-white hover:bg-green-700 transition">
            Browse Listings
          </Link>
          <Link href="/marketplace/livestock/guide" className="inline-flex items-center rounded-xl border border-green-700 px-6 py-3 text-sm font-semibold text-green-800 hover:bg-green-50 transition">
            How to Buy Guide →
          </Link>
        </div>
      </div>
    </div>
  );
}
