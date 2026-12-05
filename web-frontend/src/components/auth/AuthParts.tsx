'use client';

import { useEffect, useRef, useState } from 'react';
import { useTranslation } from '@/lib/useTranslation';
import type { TFunction } from 'i18next';
import { AuthApiError, type OtpChannel } from '@/components/providers/AuthProvider';

export const inputCls =
  'w-full min-h-[44px] border border-gray-300 rounded-lg px-3 py-2 text-base focus:outline-none focus:ring-2 focus:ring-green-500 focus:border-green-500';
export const primaryBtn =
  'w-full min-h-[44px] bg-green-700 hover:bg-green-800 text-white font-semibold rounded-lg transition-colors disabled:opacity-60 disabled:cursor-not-allowed';

/** Server messages are English; show the user's language when we know the error code. */
export function authErrorMessage(e: unknown, t: TFunction): string {
  if (e instanceof AuthApiError && e.code) {
    if (e.code === 'OTP_INVALID') {
      const n = Number(/(\d+)\s+attempt/.exec(e.message)?.[1]);
      if (Number.isFinite(n)) return t(n === 1 ? 'errors.OTP_INVALID_one' : 'errors.OTP_INVALID', { n });
    } else if (t(`errors.${e.code}`, { defaultValue: '' })) {
      return t(`errors.${e.code}`);
    }
  }
  if (e instanceof Error && e.message) return e.message;
  return t('errors.generic');
}

/** Only allow same-site relative redirects (blocks //evil.com and absolute URLs). */
export function safeRedirect(target: string | null | undefined, fallback = '/dashboard') {
  if (!target || !target.startsWith('/') || target.startsWith('//') || target.startsWith('/\\')) return fallback;
  return target;
}

export function AuthCard({ title, subtitle, children }: { title: string; subtitle?: string; children: React.ReactNode }) {
  return (
    <div className="min-h-[80vh] flex items-center justify-center bg-green-50 px-4 py-10">
      <div className="bg-white rounded-2xl shadow-lg p-6 sm:p-8 w-full max-w-md">
        <div className="text-center mb-6">
          <div className="text-3xl" aria-hidden>
            🌾
          </div>
          <h1 className="text-2xl font-bold text-gray-900 mt-1">{title}</h1>
          {subtitle && <p className="text-sm text-gray-600 mt-1">{subtitle}</p>}
        </div>
        {children}
      </div>
    </div>
  );
}

export function Alert({ kind = 'error', children }: { kind?: 'error' | 'info' | 'success'; children: React.ReactNode }) {
  const cls =
    kind === 'error'
      ? 'bg-red-50 border-red-200 text-red-800'
      : kind === 'success'
        ? 'bg-green-50 border-green-200 text-green-800'
        : 'bg-blue-50 border-blue-200 text-blue-800';
  return (
    <div role={kind === 'error' ? 'alert' : 'status'} className={`border text-sm rounded-lg px-4 py-3 mb-4 ${cls}`}>
      {children}
    </div>
  );
}

/** Mobile / Email switch. */
export function ChannelTabs({ value, onChange }: { value: OtpChannel; onChange: (c: OtpChannel) => void }) {
  const { t } = useTranslation();
  const tab = (c: OtpChannel, label: string) => (
    <button
      type="button"
      role="tab"
      aria-selected={value === c}
      onClick={() => onChange(c)}
      className={`flex-1 min-h-[44px] rounded-md text-sm font-semibold transition-colors ${
        value === c ? 'bg-white text-green-800 shadow' : 'text-gray-600 hover:text-gray-900'
      }`}
    >
      {label}
    </button>
  );
  return (
    <div role="tablist" className="flex gap-1 bg-gray-100 p-1 rounded-lg mb-5">
      {tab('sms', t('auth.mobileTab'))}
      {tab('email', t('auth.emailTab'))}
    </div>
  );
}

/** Mobile (+91) or email input. */
export function IdentifierField({
  channel,
  value,
  onChange,
  autoFocus,
}: {
  channel: OtpChannel;
  value: string;
  onChange: (v: string) => void;
  autoFocus?: boolean;
}) {
  const { t } = useTranslation();
  if (channel === 'sms') {
    return (
      <div>
        <label htmlFor="identifier" className="block text-sm font-medium text-gray-700 mb-1">
          {t('auth.mobileNumber')}
        </label>
        <div className="flex">
          <span className="inline-flex items-center px-3 border border-r-0 border-gray-300 rounded-l-lg bg-gray-50 text-gray-600">
            +91
          </span>
          <input
            id="identifier"
            type="tel"
            inputMode="numeric"
            autoComplete="tel-national"
            maxLength={10}
            required
            autoFocus={autoFocus}
            value={value}
            onChange={(e) => onChange(e.target.value.replace(/\D/g, '').slice(0, 10))}
            placeholder="98765 43210"
            className={`${inputCls} rounded-l-none`}
          />
        </div>
      </div>
    );
  }
  return (
    <div>
      <label htmlFor="identifier" className="block text-sm font-medium text-gray-700 mb-1">
        {t('auth.emailAddress')}
      </label>
      <input
        id="identifier"
        type="email"
        inputMode="email"
        autoComplete="email"
        required
        autoFocus={autoFocus}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder="you@example.com"
        className={inputCls}
      />
    </div>
  );
}

export function validIdentifier(channel: OtpChannel, v: string) {
  return channel === 'sms' ? /^[6-9]\d{9}$/.test(v) : /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v.trim());
}

/** Six boxes with paste + SMS autofill (autocomplete="one-time-code"). */
export function OtpCodeInput({
  value,
  onChange,
  disabled,
}: {
  value: string;
  onChange: (v: string) => void;
  disabled?: boolean;
}) {
  const { t } = useTranslation();
  const refs = useRef<(HTMLInputElement | null)[]>([]);
  const digits = Array.from({ length: 6 }, (_, i) => value[i] || '');

  useEffect(() => {
    refs.current[0]?.focus();
  }, []);

  const setAt = (i: number, raw: string) => {
    const clean = raw.replace(/\D/g, '');
    if (clean.length > 1) {
      // paste or SMS autofill of the whole code
      const next = clean.slice(0, 6);
      onChange(next);
      refs.current[Math.min(next.length, 5)]?.focus();
      return;
    }
    const arr = [...digits];
    arr[i] = clean;
    onChange(arr.join('').slice(0, 6));
    if (clean && i < 5) refs.current[i + 1]?.focus();
  };

  return (
    <fieldset>
      <legend className="block text-sm font-medium text-gray-700 mb-2">{t('auth.enterCode')}</legend>
      <div className="flex justify-between gap-2">
        {digits.map((d, i) => (
          <input
            key={i}
            ref={(el) => {
              refs.current[i] = el;
            }}
            aria-label={t('auth.digit', { n: i + 1 })}
            type="text"
            inputMode="numeric"
            autoComplete={i === 0 ? 'one-time-code' : 'off'}
            maxLength={i === 0 ? 6 : 1}
            disabled={disabled}
            value={d}
            onChange={(e) => setAt(i, e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Backspace' && !digits[i] && i > 0) refs.current[i - 1]?.focus();
            }}
            onFocus={(e) => e.target.select()}
            className="w-12 h-14 border-2 border-gray-300 rounded-lg text-center text-xl font-semibold focus:outline-none focus:border-green-600"
          />
        ))}
      </div>
    </fieldset>
  );
}

/** Countdown for "Resend code". */
export function useCountdown() {
  const [sec, setSec] = useState(0);
  useEffect(() => {
    if (sec <= 0) return;
    const t = setTimeout(() => setSec((s) => s - 1), 1000);
    return () => clearTimeout(t);
  }, [sec]);
  return [sec, setSec] as const;
}

export const ROLE_OPTIONS = [
  { value: 'farmer', labelKey: 'auth.roleFarmer' },
  { value: 'buyer', labelKey: 'auth.roleBuyer' },
  { value: 'seller', labelKey: 'auth.roleSeller' },
  { value: 'service', labelKey: 'auth.roleService' },
] as const;

export function RolePicker({ value, onChange }: { value: string; onChange: (v: (typeof ROLE_OPTIONS)[number]['value']) => void }) {
  const { t } = useTranslation();
  return (
    <fieldset>
      <legend className="block text-sm font-medium text-gray-700 mb-1">{t('auth.iAmA')}</legend>
      <div className="grid grid-cols-2 gap-2">
        {ROLE_OPTIONS.map((r) => (
          <button
            key={r.value}
            type="button"
            aria-pressed={value === r.value}
            onClick={() => onChange(r.value)}
            className={`min-h-[44px] rounded-lg border text-sm font-medium transition-colors ${
              value === r.value ? 'bg-green-700 border-green-700 text-white' : 'border-gray-300 text-gray-700 hover:bg-gray-50'
            }`}
          >
            {t(r.labelKey)}
          </button>
        ))}
      </div>
    </fieldset>
  );
}
