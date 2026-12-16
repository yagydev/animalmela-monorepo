import { Metadata } from 'next';
import { JsonLd } from '@/components/seo/JsonLd';
import { SITE_FAQS } from '@/lib/seo/faq';
import { breadcrumbJsonLd, faqJsonLd } from '@/lib/seo/site';

export const metadata: Metadata = {
  alternates: { canonical: '/how-it-works' },
  title: 'What is Kisaan Mela and how does it work? | FAQ',
  description:
    'Kisaan Mela (kisaanmela.com) is an Indian marketplace where farmers buy and sell cows, buffaloes, goats and sheep directly. How buying and selling works, what it costs, and answers to common questions.',
};

export default function HowItWorksPage() {
  return (
    <div className="min-h-screen bg-gray-50 py-12">
      <JsonLd
        data={[
          faqJsonLd(SITE_FAQS),
          breadcrumbJsonLd([
            { name: 'Home', path: '/' },
            { name: 'How it works', path: '/how-it-works' },
          ]),
        ]}
      />
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* Header */}
        <div className="text-center mb-16">
          <h1 className="text-4xl font-bold text-gray-900 mb-4">How Kisaan Mela Works</h1>
          <p className="text-xl text-gray-600 max-w-3xl mx-auto">
            A simple place for farmers to buy and sell livestock directly, and to find kisan melas
          </p>
        </div>

        {/* Steps */}
        <div className="grid md:grid-cols-3 gap-8 mb-16">
          {[
            {
              n: 1,
              title: 'Sign in with your phone',
              body: 'Sign in with your mobile number or email and a one-time code (OTP). Choose whether you are buying or selling.',
            },
            {
              n: 2,
              title: 'List or browse',
              body: 'Sellers list animals with photos, breed, age, milk yield and price; our team reviews each listing before it goes live. Buyers filter by animal, breed, state and price.',
            },
            {
              n: 3,
              title: 'Talk, inspect, then decide',
              body: 'Buyers contact sellers through the enquiry form or WhatsApp, see the animal in person, and pay the seller directly. Kisaan Mela does not handle livestock payments.',
            },
          ].map((step) => (
            <div key={step.n} className="bg-white rounded-lg shadow-lg p-8 text-center">
              <div className="w-16 h-16 bg-green-100 rounded-full flex items-center justify-center mx-auto mb-6">
                <span className="text-2xl font-bold text-green-700">{step.n}</span>
              </div>
              <h2 className="text-xl font-semibold text-gray-900 mb-4">{step.title}</h2>
              <p className="text-gray-600">{step.body}</p>
            </div>
          ))}
        </div>

        {/* What Kisaan Mela does — and doesn't — do */}
        <div className="bg-white rounded-lg shadow-lg p-8 mb-16">
          <h2 className="text-3xl font-bold text-gray-900 text-center mb-12">What you get</h2>
          <div className="grid md:grid-cols-2 gap-8">
            <div>
              <h3 className="text-2xl font-semibold text-green-700 mb-6">For sellers</h3>
              <ul className="space-y-3 text-gray-700">
                <li>✓ Free livestock listings with photos and details</li>
                <li>✓ Enquiries from buyers by form and WhatsApp</li>
                <li>
                  ✓ An optional <a href="/seller-verification" className="text-green-700 underline">Verified badge</a> after our team reviews your listing
                </li>
                <li>✓ A dashboard with views and enquiries for each listing</li>
                <li>✓ Optional Featured boost for more visibility</li>
              </ul>
            </div>
            <div>
              <h3 className="text-2xl font-semibold text-blue-700 mb-6">For buyers</h3>
              <ul className="space-y-3 text-gray-700">
                <li>✓ Listings reviewed by our team before they appear</li>
                <li>✓ Filters for animal, breed, state, milk yield and price</li>
                <li>✓ Direct contact with the seller, no middleman fee</li>
                <li>
                  ✓ A <a href="/marketplace/livestock/price-guide" className="text-green-700 underline">price guide</a> and a{' '}
                  <a href="/buyer-safety" className="text-green-700 underline">buyer safety checklist</a>
                </li>
                <li>✓ A Report button on every listing</li>
              </ul>
            </div>
          </div>
          <div className="mt-10 rounded-lg border border-amber-200 bg-amber-50 p-6 text-gray-800">
            <h3 className="text-lg font-semibold text-gray-900">What Kisaan Mela does not do</h3>
            <p className="mt-2">
              We don&apos;t hold payments, offer escrow or a purchase guarantee, inspect animals, or arrange transport,
              insurance or veterinary care. Deals are between buyer and seller, so always see the animal before paying.
              See <a href="/refund-policy" className="text-green-700 underline">payments &amp; refunds</a>.
            </p>
          </div>
        </div>

        {/* FAQ: plain, quotable answers (also emitted as FAQPage JSON-LD above) */}
        <section id="faq" aria-labelledby="faq-heading" className="bg-white rounded-lg shadow-lg p-8 mb-16">
          <h2 id="faq-heading" className="text-3xl font-bold text-gray-900 text-center mb-8">
            Frequently asked questions
          </h2>
          <div className="mx-auto max-w-3xl divide-y divide-gray-200">
            {SITE_FAQS.map((faq) => (
              <div key={faq.question} className="py-5">
                <h3 className="text-lg font-semibold text-gray-900">{faq.question}</h3>
                <p className="mt-2 text-gray-700 leading-relaxed">{faq.answer}</p>
              </div>
            ))}
          </div>
        </section>

        {/* CTA Section */}
        <div className="bg-gradient-to-r from-green-600 to-blue-600 rounded-lg shadow-lg p-8 text-center text-white">
          <h2 className="text-3xl font-bold mb-4">Ready to Get Started?</h2>
          <p className="text-xl mb-8">
            Listing your animal is free
          </p>
          <div className="space-x-4">
            <a 
              href="/register" 
              className="bg-white text-green-600 px-8 py-3 rounded-lg font-semibold hover:bg-gray-100 transition-colors inline-block"
            >
              Sign Up Now
            </a>
            <a 
              href="/marketplace" 
              className="border-2 border-white text-white px-8 py-3 rounded-lg font-semibold hover:bg-white hover:text-green-600 transition-colors inline-block"
            >
              Browse Marketplace
            </a>
          </div>
        </div>
      </div>
    </div>
  );
}
