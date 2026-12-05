'use client';

import { Suspense, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { AuthApiError, useAuth, type OtpChannel, type OtpRequestInfo, type UserRole } from '@/components/providers/AuthProvider';
import {
  Alert,
  AuthCard,
  ChannelTabs,
  IdentifierField,
  OtpCodeInput,
  RolePicker,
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
      setError(e instanceof Error ? e.message : 'Something went wrong');
      if (e instanceof AuthApiError && e.retryAfterSec) setResendIn(Math.min(e.retryAfterSec, 120));
    } finally {
      setLoading(false);
    }
  };

  const sendCode = (e?: React.FormEvent) => {
    e?.preventDefault();
    if (!validIdentifier(channel, identifier)) {
      setError(channel === 'sms' ? 'Enter a valid 10-digit mobile number.' : 'Enter a valid email address.');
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
      setError('Enter all 6 digits.');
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
      setError('Enter your name.');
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
      ? 'Sign in or create an account with a one-time code'
      : step === 'code'
        ? `We sent a code to ${challenge?.sentTo}`
        : step === 'profile'
          ? 'Welcome! Tell us a little about you'
          : 'Sign in with your password';

  return (
    <AuthCard title={step === 'profile' ? 'Create your account' : 'Sign in to KisaanMela'} subtitle={subtitle}>
      {signedOut && step === 'identify' && !error && <Alert kind="success">You have been signed out.</Alert>}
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
            Keep me signed in for 30 days
          </label>
          <button type="submit" disabled={loading} className={primaryBtn}>
            {loading ? 'Sending code…' : 'Send code'}
          </button>
          <button
            type="button"
            onClick={() => {
              setStep('password');
              setError('');
            }}
            className="w-full text-sm text-green-800 hover:underline min-h-[44px]"
          >
            Use email & password instead
          </button>
        </form>
      )}

      {step === 'code' && challenge && (
        <form onSubmit={submitCode} className="space-y-5">
          <OtpCodeInput value={code} onChange={setCode} disabled={loading} />
          <p className="text-xs text-gray-500">The code expires in 5 minutes. Never share it with anyone.</p>
          <button type="submit" disabled={loading || code.length !== 6} className={primaryBtn}>
            {loading ? 'Verifying…' : 'Verify & continue'}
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
              ← Change {channel === 'sms' ? 'number' : 'email'}
            </button>
            {resendIn > 0 ? (
              <span className="text-gray-500">Resend in {resendIn}s</span>
            ) : (
              <button type="button" onClick={() => sendCode()} disabled={loading} className="text-green-800 font-medium hover:underline min-h-[44px]">
                Resend code
              </button>
            )}
          </div>
        </form>
      )}

      {step === 'profile' && (
        <form onSubmit={submitProfile} className="space-y-4">
          <Alert kind="info">
            {channel === 'sms' ? 'Mobile' : 'Email'} verified. No account exists yet, so we will create one.
          </Alert>
          <div>
            <label htmlFor="name" className="block text-sm font-medium text-gray-700 mb-1">
              Full name
            </label>
            <input id="name" autoComplete="name" required autoFocus value={name} onChange={(e) => setName(e.target.value)} className={inputCls} placeholder="Ramesh Kumar" />
          </div>
          <RolePicker value={role} onChange={setRole} />
          <button type="submit" disabled={loading} className={primaryBtn}>
            {loading ? 'Creating account…' : 'Create account'}
          </button>
        </form>
      )}

      {step === 'password' && (
        <form onSubmit={submitPassword} className="space-y-4">
          <div>
            <label htmlFor="login" className="block text-sm font-medium text-gray-700 mb-1">
              Email or username
            </label>
            <input id="login" autoComplete="username" required autoFocus value={identifier} onChange={(e) => setIdentifier(e.target.value)} className={inputCls} />
          </div>
          <div>
            <label htmlFor="password" className="block text-sm font-medium text-gray-700 mb-1">
              Password
            </label>
            <input id="password" type="password" autoComplete="current-password" required value={password} onChange={(e) => setPassword(e.target.value)} className={inputCls} />
          </div>
          <div className="flex justify-between items-center text-sm">
            <label className="flex items-center gap-2 text-gray-700 min-h-[44px]">
              <input type="checkbox" checked={rememberMe} onChange={(e) => setRememberMe(e.target.checked)} className="h-5 w-5" />
              Remember me
            </label>
            <Link href="/forgot-password" className="text-green-800 hover:underline">
              Forgot password?
            </Link>
          </div>
          <button type="submit" disabled={loading} className={primaryBtn}>
            {loading ? 'Signing in…' : 'Sign in'}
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
            Use a one-time code instead
          </button>
        </form>
      )}

      {step !== 'profile' && (
        <p className="text-center text-sm text-gray-600 mt-6">
          New to KisaanMela?{' '}
          <Link href="/register" className="text-green-800 font-semibold hover:underline">
            Create an account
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
