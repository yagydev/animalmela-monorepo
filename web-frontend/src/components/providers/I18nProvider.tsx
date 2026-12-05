'use client';

import React, { useEffect } from 'react';
import { I18nextProvider } from 'react-i18next';
import i18n, { detectLanguage, isSupportedLanguage, rememberLanguage } from '@/lib/i18n';

interface I18nProviderProps {
  children: React.ReactNode;
}

export function I18nProvider({ children }: I18nProviderProps) {
  useEffect(() => {
    const onChange = (lng: string) => {
      if (isSupportedLanguage(lng)) rememberLanguage(lng);
    };
    i18n.on('languageChanged', onChange);
    const wanted = detectLanguage();
    if (wanted !== i18n.language) void i18n.changeLanguage(wanted);
    else document.documentElement.lang = wanted;
    return () => i18n.off('languageChanged', onChange);
  }, []);

  return <I18nextProvider i18n={i18n}>{children}</I18nextProvider>;
}
