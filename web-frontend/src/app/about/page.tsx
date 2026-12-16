import type { Metadata } from 'next';
import {
  ShieldCheckIcon,
  UserGroupIcon,
  AcademicCapIcon,
  CalendarDaysIcon,
  SunIcon,
  BuildingStorefrontIcon,
  LightBulbIcon,
  HeartIcon,
  EyeIcon,
  FlagIcon,
} from '@heroicons/react/24/outline';

export const metadata: Metadata = {
  title: 'About Kisaan Mela — India\'s farmer and livestock marketplace',
  description:
    'Kisaan Mela (kisaanmela.com) helps Indian farmers buy and sell livestock directly, find kisan melas and agricultural fairs, and learn about farming and government schemes.',
  alternates: { canonical: '/about' },
};

// Copy follows the approved "About Us" draft in the website improvement plan. Do not add
// user counts, GMV, team profiles or testimonials here unless they are verified and sourced.

const audiences = [
  'Farmers',
  'Livestock owners',
  'Traders and buyers',
  'Farmer producer organisations (FPOs)',
  'Equipment suppliers',
  'Seed and input businesses',
  'Agricultural experts and institutions',
  'Rural entrepreneurs',
];

const commitments = [
  {
    icon: UserGroupIcon,
    title: 'Farmer-centric development',
    description: 'We build features around what farmers and livestock owners actually need.',
  },
  {
    icon: ShieldCheckIcon,
    title: 'Transparent information',
    description:
      'We aim to show where information comes from and when it was last checked, and to say clearly what we do not do.',
  },
  {
    icon: LightBulbIcon,
    title: 'Responsible innovation',
    description: 'We use technology where it helps, and keep people in the loop for advice that matters.',
  },
  {
    icon: HeartIcon,
    title: 'Accessible technology',
    description: 'Simple pages that work on low-cost phones and slow connections, in Hindi and English.',
  },
];

const services = [
  {
    icon: BuildingStorefrontIcon,
    title: 'Marketplace',
    description: 'List and find livestock and farm products, and contact sellers directly.',
    href: '/marketplace',
  },
  {
    icon: CalendarDaysIcon,
    title: 'Kisan Melas',
    description: 'Discover agricultural melas, exhibitions and trade fairs.',
    href: '/events',
  },
  {
    icon: AcademicCapIcon,
    title: 'Schemes & Learning',
    description: 'Plain-language guides to government schemes and farming practices, with links to official sources.',
    href: '/schemes',
  },
  {
    icon: SunIcon,
    title: 'Livestock guides',
    description: 'Practical guides to buying, selling and caring for cattle, buffaloes and goats.',
    href: '/marketplace/livestock/guide',
  },
];

export default function AboutPage() {
  return (
    <div className="min-h-screen bg-white">
      {/* Hero Section */}
      <section className="relative bg-gradient-to-br from-green-600 via-green-700 to-green-800 text-white py-20">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center">
            <h1 className="text-4xl lg:text-5xl font-bold mb-6">About KisaanMela</h1>
            <p className="text-xl text-green-100 max-w-3xl mx-auto">
              KisaanMela is a digital initiative designed to bring farmers, buyers, agricultural
              businesses, service providers and farming communities together.
            </p>
          </div>
        </div>
      </section>

      {/* Who we are */}
      <section className="py-20 bg-gray-50">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8">
          <h2 className="text-3xl font-bold text-gray-900 mb-6">Who we are</h2>
          <p className="text-lg text-gray-600 mb-10">
            Our goal is to simplify agricultural market access, improve awareness of government
            programmes, promote modern farming practices and create opportunities for rural
            entrepreneurs.
          </p>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
            <div className="bg-white rounded-2xl p-8 shadow-sm">
              <div className="flex items-center gap-3 mb-4">
                <FlagIcon className="h-7 w-7 text-green-600" />
                <h3 className="text-2xl font-bold text-gray-900">Mission</h3>
              </div>
              <p className="text-gray-600">
                Make agricultural information, market opportunities and farming resources more
                accessible to Indian farmers.
              </p>
            </div>
            <div className="bg-white rounded-2xl p-8 shadow-sm">
              <div className="flex items-center gap-3 mb-4">
                <EyeIcon className="h-7 w-7 text-green-600" />
                <h3 className="text-2xl font-bold text-gray-900">Vision</h3>
              </div>
              <p className="text-gray-600">
                Build an inclusive and trusted digital agricultural ecosystem supporting sustainable
                farming and stronger farmer livelihoods.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Who it is for */}
      <section className="py-20 bg-white">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8">
          <h2 className="text-3xl font-bold text-gray-900 mb-6">Who KisaanMela is for</h2>
          <ul className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {audiences.map((a) => (
              <li key={a} className="flex items-center gap-3 text-gray-700">
                <span className="h-2 w-2 rounded-full bg-green-600" aria-hidden="true" />
                {a}
              </li>
            ))}
          </ul>
        </div>
      </section>

      {/* Commitment */}
      <section className="py-20 bg-gray-50">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center mb-12">
            <h2 className="text-3xl font-bold text-gray-900 mb-4">Our commitment</h2>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-8">
            {commitments.map((c) => (
              <div key={c.title} className="bg-white rounded-lg p-6 shadow-sm">
                <c.icon className="h-10 w-10 text-green-600 mb-4" />
                <h3 className="text-lg font-semibold text-gray-900 mb-2">{c.title}</h3>
                <p className="text-gray-600">{c.description}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* What we offer */}
      <section className="py-20 bg-white">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center mb-12">
            <h2 className="text-3xl font-bold text-gray-900 mb-4">What you can do on KisaanMela</h2>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-8">
            {services.map((service) => (
              <a
                key={service.title}
                href={service.href}
                className="text-center p-6 bg-gray-50 rounded-lg hover:shadow-md transition-shadow duration-200"
              >
                <service.icon className="h-12 w-12 text-green-600 mx-auto mb-4" />
                <h3 className="text-lg font-semibold text-gray-900 mb-2">{service.title}</h3>
                <p className="text-gray-600">{service.description}</p>
              </a>
            ))}
          </div>
          <p className="mt-10 text-center text-sm text-gray-500 max-w-3xl mx-auto">
            KisaanMela is an independent platform and is not affiliated with any government
            department. Buyers and sellers deal with each other directly; please read our{' '}
            <a href="/safety" className="text-green-700 underline">safety guidance</a> before you
            buy or sell.
          </p>
        </div>
      </section>

      {/* Join CTA */}
      <section className="py-20 bg-green-600 text-white">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 text-center">
          <h2 className="text-3xl font-bold mb-4">Join the KisaanMela community</h2>
          <p className="text-xl text-green-100 mb-8 max-w-2xl mx-auto">
            Whether you are a farmer, a buyer, or a business serving agriculture, you can join for free.
          </p>
          <div className="flex flex-col sm:flex-row gap-4 justify-center">
            <a
              href="/register"
              className="bg-white text-green-600 hover:bg-gray-100 px-8 py-4 rounded-lg text-lg font-semibold transition-colors duration-200"
            >
              Join for Free
            </a>
            <a
              href="/contact"
              className="border-2 border-white text-white hover:bg-white hover:text-green-600 px-8 py-4 rounded-lg text-lg font-semibold transition-colors duration-200"
            >
              Contact Us
            </a>
          </div>
        </div>
      </section>
    </div>
  );
}
