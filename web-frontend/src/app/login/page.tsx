'use client';

import { useEffect, useRef, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import Link from 'next/link';
import { Suspense } from 'react';

const API = process.env.NEXT_PUBLIC_SPRING_API_URL ?? 'http://localhost:8080/api';

function saveTokens(access: string, refresh: string, user?: unknown) {
  try {
    localStorage.setItem('am_access',  access);
    localStorage.setItem('am_refresh', refresh);
    localStorage.setItem('token',      access);  // keep legacy key in sync
    if (user) localStorage.setItem('am_user', JSON.stringify(user));
  } catch {}
}

type Step = 'phone' | 'otp';

function LoginForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const redirect = searchParams?.get('redirect') ?? '/dashboard';

  const [step, setStep] = useState<Step>('phone');
  const [mobile, setMobile] = useState('');
  const [otp, setOtp] = useState(['', '', '', '', '', '']);
  const [channel, setChannel] = useState('sms');
  const [resendSec, setResendSec] = useState(0);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const refs = useRef<(HTMLInputElement | null)[]>([]);

  // Countdown timer for resend
  useEffect(() => {
    if (resendSec <= 0) return;
    const t = setInterval(() => setResendSec(s => s - 1), 1000);
    return () => clearInterval(t);
  }, [resendSec]);

  async function requestOtp(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    if (!/^[6-9]\d{9}$/.test(mobile)) { setError('Enter a valid 10-digit mobile number.'); return; }
    setLoading(true);
    try {
      const res = await fetch(`${API}/auth/otp/request`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ mobile }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? 'Failed to send OTP');
      setChannel(data.channel ?? 'sms');
      setStep('otp');
      setResendSec(30);
      setTimeout(() => refs.current[0]?.focus(), 100);
    } catch (err: any) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  function handleOtpInput(i: number, val: string) {
    const digit = val.replace(/\D/g, '').slice(-1);
    const next = [...otp];
    next[i] = digit;
    setOtp(next);
    if (digit && i < 5) refs.current[i + 1]?.focus();
  }

  function handleOtpKey(i: number, e: React.KeyboardEvent) {
    if (e.key === 'Backspace' && !otp[i] && i > 0) refs.current[i - 1]?.focus();
  }

  async function verifyOtp(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    const code = otp.join('');
    if (code.length !== 6) { setError('Enter all 6 digits.'); return; }
    setLoading(true);
    try {
      const res = await fetch(`${API}/auth/otp/verify`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ mobile, otp: code }),
      });
      const data = await res.json();
      if (!res.ok) {
        // New user needs registration
        if (data.error?.includes('name is required')) {
          router.push(`/register?mobile=${encodeURIComponent(mobile)}`);
          return;
        }
        throw new Error(data.error ?? 'Verification failed');
      }
      saveTokens(data.accessToken, data.refreshToken, data.user);
      router.push(redirect);
    } catch (err: any) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  async function resendWhatsapp() {
    setError('');
    setLoading(true);
    try {
      const res = await fetch(`${API}/auth/otp/resend-whatsapp`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ mobile }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? 'Failed');
      setChannel('whatsapp');
      setResendSec(30);
    } catch (err: any) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-gray-50 px-4">
      <div className="bg-white rounded-2xl shadow-lg p-8 w-full max-w-md">

        <div className="text-center mb-6">
          <span className="text-3xl">🐄</span>
          <h1 className="text-2xl font-bold text-gray-900 mt-1">Sign in to AnimalMela</h1>
          <p className="text-sm text-gray-500 mt-1">
            {step === 'phone' ? "We'll send an OTP to your mobile" : `OTP sent via ${channel === 'whatsapp' ? 'WhatsApp' : 'SMS'}`}
          </p>
        </div>

        {error && (
          <div className="bg-red-50 border border-red-200 text-red-700 text-sm rounded-lg px-4 py-3 mb-4">
            {error}
          </div>
        )}

        {step === 'phone' && (
          <form onSubmit={requestOtp} className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Mobile number</label>
              <div className="flex">
                <span className="inline-flex items-center px-3 py-2 border border-r-0 border-gray-300 rounded-l-lg bg-gray-50 text-sm text-gray-500">
                  +91
                </span>
                <input
                  type="tel" required maxLength={10} autoFocus
                  value={mobile} onChange={e => setMobile(e.target.value.replace(/\D/g, ''))}
                  placeholder="9876543210"
                  className="flex-1 border border-gray-300 rounded-r-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-green-400"
                />
              </div>
            </div>
            <button type="submit" disabled={loading}
              className="w-full bg-green-600 hover:bg-green-700 text-white font-semibold py-2.5 rounded-lg transition-colors disabled:opacity-60">
              {loading ? 'Sending…' : 'Send OTP'}
            </button>
          </form>
        )}

        {step === 'otp' && (
          <form onSubmit={verifyOtp} className="space-y-5">
            <p className="text-sm text-center text-gray-600">
              Sent to <strong>+91 {mobile}</strong>
            </p>

            {/* 6-box OTP input */}
            <div className="flex justify-center gap-2">
              {otp.map((d, i) => (
                <input
                  key={i}
                  ref={el => { refs.current[i] = el; }}
                  type="text" inputMode="numeric" maxLength={1}
                  value={d} onChange={e => handleOtpInput(i, e.target.value)}
                  onKeyDown={e => handleOtpKey(i, e)}
                  className="w-11 h-12 border-2 border-gray-300 rounded-lg text-center text-lg font-semibold focus:outline-none focus:border-green-500"
                />
              ))}
            </div>

            <button type="submit" disabled={loading}
              className="w-full bg-green-600 hover:bg-green-700 text-white font-semibold py-2.5 rounded-lg transition-colors disabled:opacity-60">
              {loading ? 'Verifying…' : 'Verify & Sign In'}
            </button>

            <div className="flex justify-between text-sm">
              <button type="button" onClick={() => { setStep('phone'); setOtp(['','','','','','']); }}
                className="text-gray-500 hover:text-gray-700">← Change number</button>

              <div className="flex flex-col items-end gap-1">
                {resendSec > 0 ? (
                  <span className="text-gray-400">Resend in {resendSec}s</span>
                ) : (
                  <button type="button" onClick={() => { setResendSec(30); requestOtp({ preventDefault: () => {} } as any); }}
                    className="text-green-600 hover:underline">Resend SMS</button>
                )}
                {channel !== 'whatsapp' && resendSec === 0 && (
                  <button type="button" onClick={resendWhatsapp}
                    className="text-green-600 hover:underline font-medium">Try WhatsApp →</button>
                )}
              </div>
            </div>
          </form>
        )}

        <p className="text-center text-sm text-gray-500 mt-6">
          New here?{' '}
          <Link href="/register" className="text-green-600 font-medium hover:underline">Create account</Link>
        </p>
      </div>
    </div>
  );
}

export default function LoginPage() {
  return (
    <Suspense>
      <LoginForm />
    </Suspense>
  );
}
