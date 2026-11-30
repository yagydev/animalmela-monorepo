'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';

type Step = 'details' | 'otp' | 'done';

const API = process.env.NEXT_PUBLIC_SPRING_API_URL ?? 'http://localhost:8080/api';

function saveTokens(access: string, refresh: string, user?: unknown) {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem('am_access',  access);
    localStorage.setItem('am_refresh', refresh);
    localStorage.setItem('token',      access);  // keep legacy key in sync
    if (user) localStorage.setItem('am_user', JSON.stringify(user));
  } catch {}
}

export default function RegisterPage() {
  const router = useRouter();
  const [step, setStep] = useState<Step>('details');
  const [mobile, setMobile] = useState('');
  const [name, setName]     = useState('');
  const [role, setRole]     = useState<'farmer' | 'buyer'>('farmer');
  const [otp, setOtp]       = useState('');
  const [channel, setChannel] = useState('sms');
  const [error, setError]   = useState('');
  const [loading, setLoading] = useState(false);

  // ── Step 1: request OTP ───────────────────────────────────────────────────
  async function requestOtp(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    if (!/^[6-9]\d{9}$/.test(mobile)) {
      setError('Enter a valid 10-digit Indian mobile number.');
      return;
    }
    if (!name.trim()) { setError('Name is required.'); return; }
    setLoading(true);
    try {
      const res = await fetch(`${API}/auth/otp/request`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ mobile }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? 'Failed to send OTP');
      setChannel(data.channel ?? 'sms');
      setStep('otp');
    } catch (err: any) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  // ── Step 2: verify OTP ────────────────────────────────────────────────────
  async function verifyOtp(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    if (!/^\d{6}$/.test(otp)) { setError('OTP must be 6 digits.'); return; }
    setLoading(true);
    try {
      const res = await fetch(`${API}/auth/otp/verify`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ mobile, otp, name: name.trim(), role }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? 'OTP verification failed');
      saveTokens(data.accessToken, data.refreshToken, data.user);
      setStep('done');
      // For farmers: go to profile setup; buyers: go to marketplace
      setTimeout(() => router.push(role === 'farmer' ? '/dashboard' : '/marketplace'), 1000);
    } catch (err: any) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  // ── Resend via WhatsApp ───────────────────────────────────────────────────
  async function resendWhatsapp() {
    setError('');
    setLoading(true);
    try {
      const res = await fetch(`${API}/auth/otp/resend-whatsapp`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ mobile }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? 'Failed to send WhatsApp OTP');
      setChannel('whatsapp');
    } catch (err: any) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-gray-50 px-4">
      <div className="bg-white rounded-2xl shadow-lg p-8 w-full max-w-md">

        {/* Logo / title */}
        <div className="text-center mb-6">
          <span className="text-3xl">🐄</span>
          <h1 className="text-2xl font-bold text-gray-900 mt-1">AnimalMela</h1>
          <p className="text-sm text-gray-500">
            {step === 'details' ? 'Create your account' : step === 'otp' ? 'Verify your number' : 'Welcome!'}
          </p>
        </div>

        {/* Step indicator */}
        <div className="flex gap-2 mb-6">
          {['details', 'otp', 'done'].map((s, i) => (
            <div key={s} className={`flex-1 h-1 rounded-full transition-colors ${
              ['details', 'otp', 'done'].indexOf(step) >= i ? 'bg-green-500' : 'bg-gray-200'}`} />
          ))}
        </div>

        {error && (
          <div className="bg-red-50 border border-red-200 text-red-700 text-sm rounded-lg px-4 py-3 mb-4">
            {error}
          </div>
        )}

        {/* ── Step 1: Details ── */}
        {step === 'details' && (
          <form onSubmit={requestOtp} className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Full name</label>
              <input
                type="text" required value={name} onChange={e => setName(e.target.value)}
                placeholder="Ramesh Kumar"
                className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-green-400"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Mobile number</label>
              <div className="flex">
                <span className="inline-flex items-center px-3 py-2 border border-r-0 border-gray-300 rounded-l-lg bg-gray-50 text-sm text-gray-500">
                  +91
                </span>
                <input
                  type="tel" required maxLength={10} value={mobile}
                  onChange={e => setMobile(e.target.value.replace(/\D/g, ''))}
                  placeholder="9876543210"
                  className="flex-1 border border-gray-300 rounded-r-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-green-400"
                />
              </div>
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">I am a</label>
              <div className="grid grid-cols-2 gap-3">
                {(['farmer', 'buyer'] as const).map(r => (
                  <button key={r} type="button" onClick={() => setRole(r)}
                    className={`py-2 rounded-lg border text-sm font-medium transition-colors ${
                      role === r ? 'bg-green-600 border-green-600 text-white' : 'border-gray-300 text-gray-700 hover:bg-gray-50'}`}>
                    {r === 'farmer' ? '🌾 Farmer' : '🛒 Buyer'}
                  </button>
                ))}
              </div>
            </div>

            <button type="submit" disabled={loading}
              className="w-full bg-green-600 hover:bg-green-700 text-white font-semibold py-2.5 rounded-lg transition-colors disabled:opacity-60">
              {loading ? 'Sending OTP…' : 'Get OTP'}
            </button>
          </form>
        )}

        {/* ── Step 2: OTP entry ── */}
        {step === 'otp' && (
          <form onSubmit={verifyOtp} className="space-y-4">
            <p className="text-sm text-gray-600 text-center">
              OTP sent to <strong>+91 {mobile}</strong> via {channel === 'whatsapp' ? 'WhatsApp' : 'SMS'}.
            </p>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Enter 6-digit OTP</label>
              <input
                type="text" inputMode="numeric" maxLength={6} required
                value={otp} onChange={e => setOtp(e.target.value.replace(/\D/g, ''))}
                placeholder="• • • • • •"
                className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm text-center tracking-widest text-lg font-mono focus:outline-none focus:ring-2 focus:ring-green-400"
                autoFocus
              />
            </div>

            <button type="submit" disabled={loading}
              className="w-full bg-green-600 hover:bg-green-700 text-white font-semibold py-2.5 rounded-lg transition-colors disabled:opacity-60">
              {loading ? 'Verifying…' : 'Verify & Create Account'}
            </button>

            <div className="flex justify-between text-sm">
              <button type="button" onClick={() => { setStep('details'); setOtp(''); }}
                className="text-gray-500 hover:text-gray-700">← Change number</button>
              {channel !== 'whatsapp' && (
                <button type="button" onClick={resendWhatsapp} disabled={loading}
                  className="text-green-600 hover:text-green-700 font-medium">
                  Resend via WhatsApp
                </button>
              )}
            </div>
          </form>
        )}

        {/* ── Step 3: Done ── */}
        {step === 'done' && (
          <div className="text-center space-y-3">
            <div className="text-5xl">✅</div>
            <p className="font-semibold text-gray-800">Account created!</p>
            <p className="text-sm text-gray-500">Redirecting…</p>
          </div>
        )}

        {step !== 'done' && (
          <p className="text-center text-sm text-gray-500 mt-5">
            Already have an account?{' '}
            <Link href="/login" className="text-green-600 font-medium hover:underline">Sign in</Link>
          </p>
        )}
      </div>
    </div>
  );
}
