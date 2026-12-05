'use client';

import { useEffect, useState } from 'react';
import { useTranslation } from '@/lib/useTranslation';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

const DISMISS_KEY = 'km-install-dismissed-at';
const SNOOZE_MS = 14 * 24 * 60 * 60 * 1000;

function snoozed() {
  try {
    const at = Number(localStorage.getItem(DISMISS_KEY));
    return Number.isFinite(at) && Date.now() - at < SNOOZE_MS;
  } catch {
    return false;
  }
}

function isStandalone() {
  return (
    window.matchMedia('(display-mode: standalone)').matches ||
    (navigator as Navigator & { standalone?: boolean }).standalone === true
  );
}

/** Offers "Add to Home screen": the browser prompt on Android/desktop Chrome, instructions on iPhone. */
export function InstallPrompt() {
  const { t } = useTranslation();
  const [deferred, setDeferred] = useState<BeforeInstallPromptEvent | null>(null);
  const [ios, setIos] = useState(false);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (isStandalone() || snoozed()) return;
    const onPrompt = (e: Event) => {
      e.preventDefault();
      setDeferred(e as BeforeInstallPromptEvent);
      setOpen(true);
    };
    const onInstalled = () => setOpen(false);
    window.addEventListener('beforeinstallprompt', onPrompt);
    window.addEventListener('appinstalled', onInstalled);

    const ua = navigator.userAgent;
    const iosSafari = /iPhone|iPad|iPod/.test(ua) && /Safari/.test(ua) && !/CriOS|FxiOS/.test(ua);
    let timer: ReturnType<typeof setTimeout> | undefined;
    if (iosSafari) {
      setIos(true);
      timer = setTimeout(() => setOpen(true), 4000);
    }
    return () => {
      window.removeEventListener('beforeinstallprompt', onPrompt);
      window.removeEventListener('appinstalled', onInstalled);
      clearTimeout(timer);
    };
  }, []);

  const dismiss = () => {
    setOpen(false);
    try {
      localStorage.setItem(DISMISS_KEY, String(Date.now()));
    } catch {
      /* storage blocked */
    }
  };

  const install = async () => {
    if (!deferred) return;
    await deferred.prompt();
    const { outcome } = await deferred.userChoice;
    setDeferred(null);
    if (outcome === 'accepted') setOpen(false);
    else dismiss();
  };

  if (!open) return null;

  return (
    <div
      role="dialog"
      aria-labelledby="install-title"
      className="fixed inset-x-3 bottom-[calc(72px+env(safe-area-inset-bottom))] z-40 mx-auto max-w-md rounded-2xl border border-green-200 bg-white p-4 shadow-xl lg:bottom-6 lg:left-6 lg:right-auto lg:mx-0"
    >
      <div className="flex gap-3">
        {/* eslint-disable-next-line @next/next/no-img-element -- tiny static icon */}
        <img src="/icons/icon-96x96.png" alt="" width={48} height={48} className="h-12 w-12 shrink-0 rounded-xl" />
        <div className="min-w-0">
          <p id="install-title" className="font-semibold text-gray-900">
            {t('pwa.installTitle')}
          </p>
          <p className="mt-0.5 text-sm text-gray-600">{ios ? t('pwa.iosHint') : t('pwa.installBody')}</p>
        </div>
      </div>
      <div className="mt-3 flex justify-end gap-2">
        <button
          type="button"
          onClick={dismiss}
          className="min-h-[44px] rounded-lg px-4 text-sm font-semibold text-gray-700 hover:bg-gray-100"
        >
          {t('pwa.notNow')}
        </button>
        {!ios && (
          <button
            type="button"
            onClick={() => void install()}
            className="min-h-[44px] rounded-lg bg-green-700 px-5 text-sm font-semibold text-white hover:bg-green-800"
          >
            {t('pwa.install')}
          </button>
        )}
      </div>
    </div>
  );
}
