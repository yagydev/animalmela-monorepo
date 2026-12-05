'use client';

import { useTranslation } from '@/lib/useTranslation';

/** Translated text for server components, which cannot call useTranslation. */
export function T({ k, values }: { k: string; values?: Record<string, string | number> }) {
  const { t } = useTranslation();
  return <>{t(k, values)}</>;
}
