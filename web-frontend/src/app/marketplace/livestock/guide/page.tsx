import Link from 'next/link';
import { Metadata } from 'next';
import { JsonLd } from '@/components/seo/JsonLd';
import { breadcrumbJsonLd, faqJsonLd } from '@/lib/seo/site';

export const metadata: Metadata = {
  alternates: { canonical: '/marketplace/livestock/guide' },
  title: 'How to Buy & Sell Livestock — KisaanMela Guide',
  description: 'Step-by-step guide to buying or selling cows, buffaloes and other animals on KisaanMela. Tips for fair deals, photos, WhatsApp contact and more.',
};

const BUY_STEPS = [
  {
    n: '1',
    title: 'Browse listings near you',
    desc: 'Use the animal type chips (Cow, Buffalo, Goat…) and filters (state, breed, milk yield, price) to find animals that match what you need.',
    icon: '🔍',
  },
  {
    n: '2',
    title: 'Check the specs carefully',
    desc: 'Look at breed, age, lactation number, daily milk yield, pregnancy status, and vaccination history. These determine the animal\'s real value.',
    icon: '📋',
  },
  {
    n: '3',
    title: 'Request photos if missing',
    desc: 'If the seller hasn\'t uploaded photos, click "Request Photo" to ask via WhatsApp. A good seller will share side view, udder, and face photos quickly.',
    icon: '📸',
  },
  {
    n: '4',
    title: 'Contact the seller via WhatsApp',
    desc: 'Click the green WhatsApp button on the listing. Ask about current milk yield, feeding routine, reason for selling, and negotiate the price.',
    icon: '💬',
  },
  {
    n: '5',
    title: 'Visit and verify before paying',
    desc: 'Always visit the animal in person. Milk it yourself to verify yield, check teeth to confirm age, and look for signs of illness. Never pay fully in advance.',
    icon: '✅',
  },
  {
    n: '6',
    title: 'Get a receipt and transport it safely',
    desc: 'Get a written receipt with the seller\'s name, Aadhaar, animal details, and price. Hire a licensed livestock transporter for safe movement.',
    icon: '📄',
  },
];

const SELL_STEPS = [
  {
    n: '1',
    title: 'Take clear photos first',
    desc: 'Take a side view, an udder photo, and a close-up of the face. Good photos get 3× more inquiries. Natural light works best — no filters needed.',
    icon: '📷',
  },
  {
    n: '2',
    title: 'List your animal for free',
    desc: 'Click "List your animal" and fill the form: animal type, breed, age, lactation number, milk yield, price, and your location. It takes under 5 minutes.',
    icon: '📝',
  },
  {
    n: '3',
    title: 'Set a fair price',
    desc: 'Check our Price Guide to see what similar animals sell for in your state. Set a realistic price — overpriced listings get fewer calls.',
    icon: '💰',
  },
  {
    n: '4',
    title: 'Respond to buyers quickly',
    desc: 'Listings with quick seller response sell faster. When a buyer contacts you, respond within 1-2 hours. Answer questions honestly — it builds trust.',
    icon: '⚡',
  },
  {
    n: '5',
    title: 'Allow a visit and milk demo',
    desc: 'Invite serious buyers to visit. Let them milk the animal themselves. Transparency speeds up the deal and justifies your price.',
    icon: '🤝',
  },
  {
    n: '6',
    title: 'Complete the sale safely',
    desc: 'Accept payment in full before the animal leaves. Prefer bank transfer or UPI. Provide a written receipt. Notify KisaanMela to mark the listing as sold.',
    icon: '✅',
  },
];

const FAQS = [
  { q: 'Is listing my animal free?', a: 'Yes. Basic listings are completely free. You only pay if you choose to boost your listing for more visibility.' },
  { q: 'Will my phone number be visible to everyone?', a: 'No. Buyers contact you through our WhatsApp support or the structured lead form. Your direct number is only shared when you choose to respond.' },
  { q: 'How do I know if the price is fair?', a: 'Check our Livestock Price Guide for breed-wise ranges. Prices vary by state, milk yield, and season — use it as a starting reference.' },
  { q: 'What if I get cheated?', a: 'Never pay the full amount without seeing the animal. Inspect it in person, milk it yourself, and get a written receipt. Report fraud to us via WhatsApp.' },
  { q: 'Can I sell a goat or poultry, not just cows?', a: 'Yes. KisaanMela supports cows, buffaloes, goats, sheep, and poultry. Use the animal type selector when creating your listing.' },
  { q: 'How do I get verified?', a: 'Request verification from your seller dashboard. Our team will review your listing and add a Verified badge if it meets quality criteria.' },
];

export default function LivestockGuidePage() {
  return (
    <div className="min-h-screen bg-gradient-to-b from-green-50/60 to-gray-50 pb-16">
      <JsonLd
        data={[
          faqJsonLd(FAQS.map((f) => ({ question: f.q, answer: f.a }))),
          breadcrumbJsonLd([
            { name: 'Home', path: '/' },
            { name: 'Livestock', path: '/marketplace/livestock' },
            { name: 'Buying & selling guide', path: '/marketplace/livestock/guide' },
          ]),
        ]}
      />
      {/* Header */}
      <div className="bg-white border-b border-green-100">
        <div className="mx-auto max-w-4xl px-4 py-10 sm:px-6 lg:px-8">
          <Link href="/marketplace/livestock" className="text-sm font-medium text-green-700 hover:underline">
            ← Livestock marketplace
          </Link>
          <h1 className="mt-3 text-3xl font-extrabold text-gray-900 sm:text-4xl">
            📖 How to Buy & Sell Livestock
          </h1>
          <p className="mt-3 max-w-2xl text-gray-600">
            Everything you need to know to make a safe, fair deal — whether you're buying your first dairy cow or selling a buffalo you've raised for years.
          </p>
        </div>
      </div>

      <div className="mx-auto max-w-4xl px-4 py-10 sm:px-6 lg:px-8 space-y-16">
        {/* How to Buy */}
        <section>
          <h2 className="mb-6 text-2xl font-bold text-gray-900">🛒 How to Buy in 6 Steps</h2>
          <div className="space-y-4">
            {BUY_STEPS.map((step) => (
              <div key={step.n} className="flex gap-4 rounded-2xl bg-white p-5 shadow-sm ring-1 ring-gray-200">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-green-100 text-lg font-bold text-green-700">
                  {step.n}
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <span className="text-xl">{step.icon}</span>
                    <h3 className="font-semibold text-gray-900">{step.title}</h3>
                  </div>
                  <p className="mt-1 text-sm text-gray-600 leading-relaxed">{step.desc}</p>
                </div>
              </div>
            ))}
          </div>
          <div className="mt-6">
            <Link href="/marketplace/livestock" className="inline-flex items-center rounded-xl bg-green-600 px-6 py-3 text-sm font-semibold text-white hover:bg-green-700 transition">
              Browse Animals →
            </Link>
          </div>
        </section>

        {/* How to Sell */}
        <section>
          <h2 className="mb-6 text-2xl font-bold text-gray-900">📢 How to Sell in 6 Steps</h2>
          <div className="space-y-4">
            {SELL_STEPS.map((step) => (
              <div key={step.n} className="flex gap-4 rounded-2xl bg-white p-5 shadow-sm ring-1 ring-gray-200">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-amber-100 text-lg font-bold text-amber-700">
                  {step.n}
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <span className="text-xl">{step.icon}</span>
                    <h3 className="font-semibold text-gray-900">{step.title}</h3>
                  </div>
                  <p className="mt-1 text-sm text-gray-600 leading-relaxed">{step.desc}</p>
                </div>
              </div>
            ))}
          </div>
          <div className="mt-6 flex flex-wrap gap-3">
            <Link href="/marketplace/livestock/sell" className="inline-flex items-center rounded-xl bg-amber-500 px-6 py-3 text-sm font-semibold text-white hover:bg-amber-600 transition">
              + List Your Animal Free
            </Link>
            <Link href="/marketplace/livestock/price-guide" className="inline-flex items-center rounded-xl border border-gray-300 px-6 py-3 text-sm font-semibold text-gray-700 hover:bg-gray-50 transition">
              Check Price Guide
            </Link>
          </div>
        </section>

        {/* Photo tips */}
        <section className="rounded-2xl bg-green-700 px-8 py-8 text-white">
          <h2 className="text-xl font-bold mb-4">📷 Photo tips — sell faster</h2>
          <div className="grid gap-3 sm:grid-cols-3 text-sm">
            {[
              { icon: '🌅', tip: 'Morning light', desc: 'Shoot in natural morning light. Avoid harsh noon shadows.' },
              { icon: '📐', tip: 'Side profile', desc: 'Full side view shows body condition, leg structure, and size.' },
              { icon: '🍼', tip: 'Udder photo', desc: 'A clear udder shot is essential for dairy cows and buffaloes.' },
            ].map((t) => (
              <div key={t.tip} className="rounded-xl bg-green-600/60 p-4">
                <p className="text-xl mb-1">{t.icon}</p>
                <p className="font-semibold">{t.tip}</p>
                <p className="text-green-100 mt-1">{t.desc}</p>
              </div>
            ))}
          </div>
        </section>

        {/* FAQs */}
        <section>
          <h2 className="mb-6 text-2xl font-bold text-gray-900">❓ Frequently Asked Questions</h2>
          <div className="space-y-3">
            {FAQS.map((faq) => (
              <details key={faq.q} className="group rounded-2xl bg-white shadow-sm ring-1 ring-gray-200 open:ring-green-300">
                <summary className="cursor-pointer px-5 py-4 font-semibold text-gray-900 marker:content-[''] flex items-center justify-between">
                  {faq.q}
                  <span className="ml-3 text-gray-400 group-open:rotate-180 transition-transform">▾</span>
                </summary>
                <p className="px-5 pb-4 text-sm text-gray-600 leading-relaxed">{faq.a}</p>
              </details>
            ))}
          </div>
        </section>

        {/* Quick links */}
        <div className="grid gap-4 sm:grid-cols-3">
          {[
            { label: '💰 Price Guide', href: '/marketplace/livestock/price-guide', desc: 'Fair prices by breed' },
            { label: '🌾 Feed Calculator', href: '/marketplace/livestock/tools/ration', desc: 'Optimise feed cost' },
            { label: '📋 Post a Want', href: '/marketplace/livestock/demand', desc: 'Find what you need' },
          ].map((l) => (
            <Link key={l.href} href={l.href} className="rounded-2xl bg-white p-5 shadow-sm ring-1 ring-gray-200 hover:ring-green-300 hover:shadow-md transition">
              <p className="font-semibold text-gray-900">{l.label}</p>
              <p className="mt-1 text-sm text-gray-500">{l.desc}</p>
            </Link>
          ))}
        </div>
      </div>
    </div>
  );
}
