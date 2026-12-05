import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';
import en from '@/i18n/en';
import hi from '@/i18n/hi';
import { legacyEn, legacyHi } from '@/i18n/legacy';

export const SUPPORTED_LANGUAGES = ['en', 'hi'] as const;
export type AppLanguage = (typeof SUPPORTED_LANGUAGES)[number];
export const LANGUAGE_STORAGE_KEY = 'km-lang';

export function isSupportedLanguage(v: unknown): v is AppLanguage {
  return typeof v === 'string' && (SUPPORTED_LANGUAGES as readonly string[]).includes(v);
}

/** Saved choice first, then the phone's language. Client only. */
export function detectLanguage(): AppLanguage {
  try {
    const saved = localStorage.getItem(LANGUAGE_STORAGE_KEY);
    if (isSupportedLanguage(saved)) return saved;
  } catch {
    /* storage blocked */
  }
  const langs = typeof navigator !== 'undefined' ? navigator.languages ?? [navigator.language] : [];
  return langs.some((l) => l?.toLowerCase().startsWith('hi')) ? 'hi' : 'en';
}

export function rememberLanguage(lang: AppLanguage) {
  try {
    localStorage.setItem(LANGUAGE_STORAGE_KEY, lang);
  } catch {
    /* storage blocked */
  }
  document.cookie = `${LANGUAGE_STORAGE_KEY}=${lang}; path=/; max-age=31536000; samesite=lax`;
  document.documentElement.lang = lang;
}

export const resources = {
  en: { translation: { ...legacyEn, ...en } },
  hi: { translation: { ...legacyHi, ...hi } },
};

if (!i18n.isInitialized) {
  i18n.use(initReactI18next).init({
    resources,
    // The server always renders English; I18nProvider switches after hydration so markup matches.
    lng: 'en',
    fallbackLng: 'en',
    supportedLngs: [...SUPPORTED_LANGUAGES],
    interpolation: { escapeValue: false },
    react: { useSuspense: false },
  });
}

export default i18n;
