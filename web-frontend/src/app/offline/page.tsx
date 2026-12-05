'use client';

import Link from 'next/link';
import { useTranslation } from '@/lib/useTranslation';

export default function OfflinePage() {
  const { t } = useTranslation();

  return (
    <div className="min-h-[70vh] flex items-center justify-center bg-gray-50 px-4">
      <div className="max-w-md w-full bg-white shadow-lg rounded-2xl p-6 text-center">
        <div className="w-16 h-16 mx-auto mb-4 bg-amber-100 rounded-full flex items-center justify-center">
          <svg className="w-8 h-8 text-amber-600" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-2.5L13.732 4c-.77-.833-1.964-.833-2.732 0L3.732 16.5c-.77.833.192 2.5 1.732 2.5z" />
          </svg>
        </div>
        <h1 className="text-2xl font-bold text-gray-900 mb-2">{t('pwa.offlineTitle')}</h1>
        <p className="text-gray-600 mb-5">{t('pwa.offlineBody')}</p>
        <div className="flex gap-3 justify-center">
          <button
            type="button"
            onClick={() => window.location.reload()}
            className="bg-green-700 hover:bg-green-800 text-white px-5 py-2.5 rounded-lg font-semibold"
          >
            {t('pwa.retry')}
          </button>
          <Link href="/" className="border border-gray-300 text-gray-800 px-5 py-2.5 rounded-lg font-semibold hover:bg-gray-50">
            {t('pwa.goHome')}
          </Link>
        </div>
      </div>
    </div>
  );
}
