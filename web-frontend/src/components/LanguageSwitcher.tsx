'use client';

import { useTranslation } from '@/lib/useTranslation';
import { SUPPORTED_LANGUAGES, type AppLanguage } from '@/lib/i18n';

const LABELS: Record<AppLanguage, string> = { en: 'EN', hi: 'हिंदी' };

export default function LanguageSwitcher({ tone = 'light' }: { tone?: 'light' | 'dark' }) {
  const { i18n, t } = useTranslation();
  const current = i18n.language?.startsWith('hi') ? 'hi' : 'en';
  const idle = tone === 'dark' ? 'text-gray-200 hover:text-white' : 'text-gray-600 hover:text-gray-900';

  return (
    <div
      role="group"
      aria-label={`${t('lang.label')} / भाषा`}
      className={`inline-flex rounded-full p-0.5 ${tone === 'dark' ? 'bg-white/10 ring-1 ring-white/20' : 'bg-gray-100 ring-1 ring-gray-200'}`}
    >
      {SUPPORTED_LANGUAGES.map((code) => (
        <button
          key={code}
          type="button"
          lang={code}
          aria-pressed={current === code}
          onClick={() => void i18n.changeLanguage(code)}
          className={`min-h-[32px] min-w-[44px] px-3 rounded-full text-sm font-semibold transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-green-500 ${
            current === code ? 'bg-green-700 text-white shadow-sm' : idle
          }`}
        >
          {LABELS[code]}
        </button>
      ))}
    </div>
  );
}
