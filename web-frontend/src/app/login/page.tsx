'use client';

import { Suspense, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { useTranslation } from '@/lib/useTranslation';
import { AuthApiError, useAuth, type OtpChannel, type OtpRequestInfo, type UserRole } from '@/components/providers/AuthProvider';
import {
  Alert,
  AuthCard,
  ChannelTabs,
  IdentifierField,
  OtpCodeInput,
  RolePicker,
  authErrorMessage,
  inputCls,
  primaryBtn,
  safeRedirect,
  useCountdown,
  validIdentifier,
} from '@/components/auth/AuthParts';

type Step = 'identify' | 'code' | 'profile' | 'password';

function LoginForm() {
  const router = useRouter();
  const params = useSearchParams();
  const redirect = safeRedirect(params?.get('redirect'));
  const { requestOtp, verifyOtp, completeSignup, login } = useAuth();
  const { t } = useTranslation();

  const [step, setStep] = useState<Step>('identify');
  const [channel, setChannel] = useState<OtpChannel>('sms');
  const [identifier, setIdentifier] = useState('');
  const [challenge, setChallenge] = useState<OtpRequestInfo | null>(null);
  const [code, setCode] = useState('');
  const [rememberMe, setRememberMe] = useState(true);
  const [signupToken, setSignupToken] = useState('');
  const [name, setName] = useState('');
  const [role, setRole] = useState<UserRole>('farmer');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [resendIn, setResendIn] = useCountdown();
  const signedOut = params?.get('signedOut') === '1';

  const run = async (fn: () => Promise<void>) => {
    setError('');
    setLoading(true);
    try {
      await fn();
    } catch (e) {
      setError(authErrorMessage(e, t));
      if (e instanceof AuthApiError && e.retryAfterSec) setResendIn(Math.min(e.retryAfterSec, 120));
    } finally {
      setLoading(false);
    }
  };

  const sendCode = (e?: React.FormEvent) => {
    e?.preventDefault();
    if (!validIdentifier(channel, identifier)) {
      setError(t(channel === 'sms' ? 'errors.invalidMobile' : 'errors.invalidEmail'));
      return;
    }
    void run(async () => {
      const r = await requestOtp(channel, identifier);
      setChallenge(r);
      setCode(r.devCode || '');
      setResendIn(r.resendInSec);
      setStep('code');
    });
  };

  const submitCode = (e: React.FormEvent) => {
    e.preventDefault();
    if (!challenge || code.length !== 6) {
      setError(t('errors.allDigits'));
      return;
    }
    void run(async () => {
      const r = await verifyOtp(challenge.challengeId, code, { rememberMe });
      if (r.status === 'logged_in') {
        router.replace(redirect);
        router.refresh();
      } else {
        setSignupToken(r.signupToken);
        setStep('profile');
      }
    });
  };

  const submitProfile = (e: React.FormEvent) => {
    e.preventDefault();
    if (name.trim().length < 2) {
      setError(t('errors.enterName'));
      return;
    }
    void run(async () => {
      await completeSignup({ signupToken, name: name.trim(), role, rememberMe });
      router.replace(role === 'buyer' ? '/marketplace' : '/dashboard');
      router.refresh();
    });
  };

  const submitPassword = (e: React.FormEvent) => {
    e.preventDefault();
    void run(async () => {
      await login(identifier, password, rememberMe);
      router.replace(redirect);
      router.refresh();
    });
  };

  const subtitle =
    step === 'identify'
      ? t('auth.signInSub')
      : step === 'code'
        ? t('auth.sentTo', { to: challenge?.sentTo })
        : step === 'profile'
          ? t('auth.createSub')
          : t('auth.passwordSub');

  return (
    <AuthCard title={step === 'profile' ? t('auth.createTitle') : t('auth.signInTitle')} subtitle={subtitle}>
      {signedOut && step === 'identify' && !error && <Alert kind="success">{t('auth.signedOut')}</Alert>}
      {error && <Alert>{error}</Alert>}

      {step === 'identify' && (
        <form onSubmit={sendCode} className="space-y-4" noValidate>
          <ChannelTabs
            value={channel}
            onChange={(c) => {
              setChannel(c);
              setIdentifier('');
              setError('');
            }}
          />
          <IdentifierField channel={channel} value={identifier} onChange={setIdentifier} autoFocus />
          <label className="flex items-center gap-2 text-sm text-gray-700 min-h-[44px]">
            <input type="checkbox" checked={rememberMe} onChange={(e) => setRememberMe(e.target.checked)} className="h-5 w-5" />
            {t('auth.keepSignedIn')}
          </label>
          <button type="submit" disabled={loading} className={primaryBtn}>
            {loading ? t('auth.sendingCode') : t('auth.sendCode')}
          </button>
          <button
            type="button"
            onClick={() => {
              setStep('password');
              setError('');
            }}
            className="w-full text-sm text-green-800 hover:underline min-h-[44px]"
          >
            {t('auth.usePassword')}
          </button>
        </form>
      )}

      {step === 'code' && challenge && (
        <form onSubmit={submitCode} className="space-y-5">
          <OtpCodeInput value={code} onChange={setCode} disabled={loading} />
          <p className="text-xs text-gray-500">{t('auth.expires')}</p>
          <button type="submit" disabled={loading || code.length !== 6} className={primaryBtn}>
            {loading ? t('auth.verifying') : t('auth.verify')}
          </button>
          <div className="flex justify-between items-center text-sm">
            <button
              type="button"
              onClick={() => {
                setStep('identify');
                setCode('');
                setError('');
              }}
              className="text-gray-600 hover:text-gray-900 min-h-[44px]"
            >
              {t(channel === 'sms' ? 'auth.changeNumber' : 'auth.changeEmail')}
            </button>
            {resendIn > 0 ? (
              <span className="text-gray-500">{t('auth.resendIn', { s: resendIn })}</span>
            ) : (
              <button type="button" onClick={() => sendCode()} disabled={loading} className="text-green-800 font-medium hover:underline min-h-[44px]">
                {t('auth.resend')}
              </button>
            )}
          </div>
        </form>
      )}

      {step === 'profile' && (
        <form onSubmit={submitProfile} className="space-y-4">
          <Alert kind="info">
            {t(channel === 'sms' ? 'auth.mobileVerified' : 'auth.emailVerified')}
          </Alert>
          <div>
            <label htmlFor="name" className="block text-sm font-medium text-gray-700 mb-1">
              {t('auth.fullName')}
            </label>
            <input id="name" autoComplete="name" required autoFocus value={name} onChange={(e) => setName(e.target.value)} className={inputCls} placeholder="Ramesh Kumar" />
          </div>
          <RolePicker value={role} onChange={setRole} />
          <button type="submit" disabled={loading} className={primaryBtn}>
            {loading ? t('auth.creatingAccount') : t('auth.createAccount')}
          </button>
        </form>
      )}

      {step === 'password' && (
        <form onSubmit={submitPassword} className="space-y-4">
          <div>
            <label htmlFor="login" className="block text-sm font-medium text-gray-700 mb-1">
              {t('auth.emailOrUsername')}
            </label>
            <input id="login" autoComplete="username" required autoFocus value={identifier} onChange={(e) => setIdentifier(e.target.value)} className={inputCls} />
          </div>
          <div>
            <label htmlFor="password" className="block text-sm font-medium text-gray-700 mb-1">
              {t('auth.password')}
            </label>
            <input id="password" type="password" autoComplete="current-password" required value={password} onChange={(e) => setPassword(e.target.value)} className={inputCls} />
          </div>
          <div className="flex justify-between items-center text-sm">
            <label className="flex items-center gap-2 text-gray-700 min-h-[44px]">
              <input type="checkbox" checked={rememberMe} onChange={(e) => setRememberMe(e.target.checked)} className="h-5 w-5" />
              {t('auth.rememberMe')}
            </label>
            {/* /forgot-password only redirects back here; recovery is signing in with a one-time code. */}
            <button
              type="button"
              onClick={() => {
                setStep('identify');
                setPassword('');
                setError('');
              }}
              className="text-green-800 hover:underline"
            >
              {t('auth.forgotPassword')}
            </button>
          </div>
          <button type="submit" disabled={loading} className={primaryBtn}>
            {loading ? t('auth.signingIn') : t('auth.signIn')}
          </button>
          <button
            type="button"
            onClick={() => {
              setStep('identify');
              setIdentifier('');
              setError('');
            }}
            className="w-full text-sm text-green-800 hover:underline min-h-[44px]"
          >
            {t('auth.useCode')}
          </button>
        </form>
      )}

      {step !== 'profile' && (
        <p className="text-center text-sm text-gray-600 mt-6">
          {t('auth.newTo')}{' '}
          <Link href="/register" className="text-green-800 font-semibold hover:underline">
            {t('auth.createAnAccount')}
          </Link>
        </p>
      )}
    </AuthCard>
  );
}

export default function LoginPage() {
  return (
    <Suspense>
      <LoginForm />
    </Suspense>
  );
}
