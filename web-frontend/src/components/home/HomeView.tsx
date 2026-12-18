'use client';

import Link from 'next/link';
import { useTranslation } from '@/lib/useTranslation';
import { useAuth } from '@/components/providers/AuthProvider';

const QUICK = [
  { href: '/weather', icon: '🌦️', key: 'qWeather' },
  { href: '/rentals', icon: '🚜', key: 'qRentals' },
  { href: '/kisaan-ai', icon: '🎙️', key: 'qAssistant' },
  { href: '/schemes/finder', icon: '🔎', key: 'qFinder' },
  { href: '/mandi-prices', icon: '📈', key: 'qMandi' },
  { href: '/marketplace/requests', icon: '🤝', key: 'qRequests' },
  { href: '/events/upcoming', icon: '🎪', key: 'qMelas' },
  { href: '/marketplace/buy', icon: '🌱', key: 'qBuy' },
  { href: '/marketplace/sell', icon: '💰', key: 'qSell' },
  { href: '/schemes', icon: '🏛️', key: 'qSchemes' },
  { href: '/marketplace/livestock', icon: '🐄', key: 'qLivestock' },
  { href: '/training', icon: '📚', key: 'qTraining' },
] as const;

const FEATURES = [
  { icon: '🎪', n: 1 },
  { icon: '🛒', n: 2 },
  { icon: '📚', n: 3 },
  { icon: '🏪', n: 4 },
  { icon: '🏛️', n: 5 },
  { icon: 'अ', n: 6 },
] as const;

export function HomeView({ upcoming, hasEvents }: { upcoming: React.ReactNode; hasEvents: boolean }) {
  const { t } = useTranslation();
  const { user } = useAuth();
  // Kisaan AI is admin-only until release.
  const quick = QUICK.filter((q) => q.href !== '/kisaan-ai' || user?.authRole === 'ADMIN');

  return (
    <div className="bg-gray-50">
      <section className="bg-gradient-to-br from-green-800 via-green-700 to-green-900 text-white">
        <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 sm:py-16 lg:px-8">
          <p className="inline-block rounded-full bg-white/10 px-3 py-1 text-sm font-medium text-green-50 ring-1 ring-white/20">
            🌾 {t('home.eyebrow')}
          </p>
          <h1 className="mt-4 max-w-3xl text-3xl font-extrabold leading-tight [text-wrap:balance] sm:text-4xl lg:text-5xl">
            {t('home.title')}
          </h1>
          <p className="mt-4 max-w-2xl text-base text-green-50/90 sm:text-lg">{t('home.lead')}</p>
          <div className="mt-7 flex flex-col gap-3 sm:flex-row">
            <Link
              href="/events/upcoming"
              className="inline-flex min-h-12 items-center justify-center rounded-xl bg-white px-6 text-base font-semibold text-green-900 shadow hover:bg-green-50"
            >
              {t('home.ctaMelas')}
            </Link>
            <Link
              href="/marketplace"
              className="inline-flex min-h-12 items-center justify-center rounded-xl border-2 border-white px-6 text-base font-semibold text-white hover:bg-white/15"
            >
              {t('home.ctaMarket')}
            </Link>
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8" aria-labelledby="quick-title">
        <h2 id="quick-title" className="text-lg font-bold text-gray-900 sm:text-xl">
          {t('home.quickTitle')}
        </h2>
        <ul className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-6">
          {quick.map((q) => (
            <li key={q.href}>
              <Link
                href={q.href}
                className="flex h-full min-h-[92px] flex-col items-center justify-center gap-1.5 rounded-2xl border border-gray-200 bg-white p-3 text-center text-sm font-semibold leading-tight text-gray-800 shadow-sm hover:border-green-600 hover:text-green-800"
              >
                <span className="text-2xl" aria-hidden>
                  {q.icon}
                </span>
                {t(`home.${q.key}`)}
              </Link>
            </li>
          ))}
        </ul>
      </section>

      <section className="mx-auto max-w-7xl px-4 pb-10 sm:px-6 lg:px-8" aria-labelledby="upcoming-title">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h2 id="upcoming-title" className="text-xl font-bold text-gray-900 sm:text-2xl">
              {t('home.upcomingTitle')}
            </h2>
            <p className="mt-1 text-sm text-gray-600">{t('home.upcomingSub')}</p>
          </div>
          <Link href="/events/upcoming" className="min-h-[44px] content-center font-semibold text-green-800 hover:underline">
            {t('home.seeAll')} →
          </Link>
        </div>
        {hasEvents ? (
          <div className="mt-5">{upcoming}</div>
        ) : (
          <p className="mt-5 rounded-2xl border border-dashed border-gray-300 bg-white p-6 text-center text-gray-600">
            {t('home.noEvents')}
          </p>
        )}
      </section>

      <div className="mx-auto max-w-7xl px-4 pb-8 sm:px-6 lg:px-8">
        <Link href="/crops" className="block rounded-xl border border-green-200 bg-green-50 p-5 text-green-900">
          <strong>{t('menu.i.cropCentre.t')} →</strong>
          <span className="mt-1 block">{t('menu.i.cropCentre.d')}</span>
        </Link>
      </div>
      <section className="border-y border-gray-200 bg-white" aria-labelledby="offer-title">
        <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
          <h2 id="offer-title" className="text-xl font-bold text-gray-900 sm:text-2xl">
            {t('home.offerTitle')}
          </h2>
          <ul className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {FEATURES.map((f) => (
              <li key={f.n} className="flex gap-4 rounded-2xl border border-gray-200 p-5">
                <span
                  className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-green-50 text-2xl font-bold text-green-800"
                  aria-hidden
                >
                  {f.icon}
                </span>
                <div>
                  <h3 className="font-semibold text-gray-900">{t(`home.f${f.n}t`)}</h3>
                  <p className="mt-1 text-sm text-gray-600">{t(`home.f${f.n}d`)}</p>
                </div>
              </li>
            ))}
          </ul>
        </div>
      </section>

      <section className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
        <div className="rounded-3xl bg-green-800 px-6 py-10 text-center text-white sm:px-10">
          <h2 className="text-2xl font-extrabold [text-wrap:balance] sm:text-3xl">{t('home.ctaTitle')}</h2>
          <p className="mx-auto mt-3 max-w-xl text-green-50/90">{t('home.ctaBody')}</p>
          <div className="mt-6 flex flex-col justify-center gap-3 sm:flex-row">
            <Link
              href="/register"
              className="inline-flex min-h-12 items-center justify-center rounded-xl bg-white px-6 font-semibold text-green-900 hover:bg-green-50"
            >
              {t('home.ctaJoin')}
            </Link>
            <Link
              href="/vendors/book-stall"
              className="inline-flex min-h-12 items-center justify-center rounded-xl border-2 border-white px-6 font-semibold text-white hover:bg-white/15"
            >
              {t('home.ctaVendor')}
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
}
