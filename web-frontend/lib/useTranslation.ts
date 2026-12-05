'use client';

import { useCallback, useMemo, useSyncExternalStore } from 'react';
import { useTranslation as useI18nextTranslation } from 'react-i18next';

/** What the server renders. Must match `lng` in lib/i18n.ts. */
const SERVER_LANGUAGE = 'en';

/**
 * react-i18next's hook, made safe for the "server renders English, client switches after hydration" setup.
 *
 * Next streams page segments, and they can hydrate in a later pass than the layout. With the plain hook a
 * segment either hydrates after I18nProvider has switched (renders Hindi against English HTML, a hydration
 * error) or renders English and subscribes after the `languageChanged` event (stays English).
 * useSyncExternalStore covers both: hydration renders use the server language, and React re-renders with
 * the live one straight after; renders outside hydration use the live language directly, with no flash.
 */
export function useTranslation() {
  const { i18n, ready } = useI18nextTranslation();

  const subscribe = useCallback(
    (onChange: () => void) => {
      i18n.on('languageChanged', onChange);
      return () => i18n.off('languageChanged', onChange);
    },
    [i18n],
  );
  const lng = useSyncExternalStore(subscribe, () => i18n.language, () => SERVER_LANGUAGE);
  const t = useMemo(() => i18n.getFixedT(lng), [i18n, lng]);

  return { t, i18n, ready, lng };
}
