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
  useCountdown,
  validIdentifier,
} from '@/components/auth/AuthParts';

type Step = 'details' | 'code' | 'done';

function RegisterForm() {
  const router = useRouter();
  const params = useSearchParams();
  const { requestOtp, verifyOtp } = useAuth();

  const [step, setStep] = useState<Step>('details');
  const [channel, setChannel] = useState<OtpChannel>(params?.get('email') ? 'email' : 'sms');
  const [identifier, setIdentifier] = useState(params?.get('mobile') || params?.get('email') || '');
  const [name, setName] = useState('');
  const [role, setRole] = useState<UserRole>('farmer');
  const [agree, setAgree] = useState(false);
  const [challenge, setChallenge] = useState<OtpRequestInfo | null>(null);
  const [code, setCode] = useState('');
  const [existingUser, setExistingUser] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [resendIn, setResendIn] = useCountdown();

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
    if (name.trim().length < 2) return setError('Enter your full name.');
    if (!validIdentifier(channel, identifier)) {
      return setError(channel === 'sms' ? 'Enter a valid 10-digit mobile number.' : 'Enter a valid email address.');
    }
    if (!agree) return setError('Please accept the Terms of Use and Privacy Policy.');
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
    if (!challenge || code.length !== 6) return setError('Enter all 6 digits.');
    void run(async () => {
      const r = await verifyOtp(challenge.challengeId, code, { name: name.trim(), role, rememberMe: true });
      if (r.status !== 'logged_in') throw new Error('Could not create the account. Please try again.');
      setExistingUser(!r.isNewUser);
      setStep('done');
      setTimeout(() => {
        router.replace(role === 'buyer' ? '/marketplace' : '/dashboard');
        router.refresh();
      }, 1200);
    });
  };

  return (
    <AuthCard
      title="Create your KisaanMela account"
      subtitle={step === 'details' ? 'Register with your mobile number or email' : step === 'code' ? `We sent a code to ${challenge?.sentTo}` : undefined}
    >
      <ol className="flex gap-2 mb-6" aria-label="Progress">
        {(['details', 'code', 'done'] as const).map((s, i) => (
          <li
            key={s}
            aria-current={step === s ? 'step' : undefined}
            className={`flex-1 h-1.5 rounded-full ${['details', 'code', 'done'].indexOf(step) >= i ? 'bg-green-600' : 'bg-gray-200'}`}
          />
        ))}
      </ol>

      {error && <Alert>{error}</Alert>}

      {step === 'details' && (
        <form onSubmit={sendCode} className="space-y-4" noValidate>
          <div>
            <label htmlFor="name" className="block text-sm font-medium text-gray-700 mb-1">
              Full name
            </label>
            <input id="name" autoComplete="name" required value={name} onChange={(e) => setName(e.target.value)} className={inputCls} placeholder="Ramesh Kumar" />
          </div>
          <ChannelTabs
            value={channel}
            onChange={(c) => {
              setChannel(c);
              setIdentifier('');
              setError('');
            }}
          />
          <IdentifierField channel={channel} value={identifier} onChange={setIdentifier} />
          <RolePicker value={role} onChange={setRole} />
          <label className="flex items-start gap-2 text-sm text-gray-700">
            <input type="checkbox" checked={agree} onChange={(e) => setAgree(e.target.checked)} className="h-5 w-5 mt-0.5" />
            <span>
              I agree to the{' '}
              <Link href="/terms" className="text-green-800 underline">
                Terms of Use
              </Link>{' '}
              and{' '}
              <Link href="/privacy" className="text-green-800 underline">
                Privacy Policy
              </Link>
              .
            </span>
          </label>
          <button type="submit" disabled={loading} className={primaryBtn}>
            {loading ? 'Sending code…' : 'Send verification code'}
          </button>
        </form>
      )}

      {step === 'code' && challenge && (
        <form onSubmit={submitCode} className="space-y-5">
          <OtpCodeInput value={code} onChange={setCode} disabled={loading} />
          <p className="text-xs text-gray-500">The code expires in 5 minutes. Never share it with anyone.</p>
          <button type="submit" disabled={loading || code.length !== 6} className={primaryBtn}>
            {loading ? 'Verifying…' : 'Verify & create account'}
          </button>
          <div className="flex justify-between items-center text-sm">
            <button
              type="button"
              onClick={() => {
                setStep('details');
                setCode('');
                setError('');
              }}
              className="text-gray-600 hover:text-gray-900 min-h-[44px]"
            >
              ← Edit details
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

      {step === 'done' && (
        <div className="text-center space-y-2 py-4" role="status">
          <div className="text-5xl" aria-hidden>
            ✅
          </div>
          <p className="font-semibold text-gray-900">
            {existingUser ? 'You already had an account, so we signed you in.' : 'Account created!'}
          </p>
          <p className="text-sm text-gray-600">Taking you to your dashboard…</p>
        </div>
      )}

      {step !== 'done' && (
        <p className="text-center text-sm text-gray-600 mt-6">
          Already have an account?{' '}
          <Link href="/login" className="text-green-800 font-semibold hover:underline">
            Sign in
          </Link>
        </p>
      )}
    </AuthCard>
  );
}

export default function RegisterPage() {
  return (
    <Suspense>
      <RegisterForm />
    </Suspense>
  );
}
