'use client';

import { useState, useMemo } from 'react';
import Link from 'next/link';

const PRESETS = [
  { label: 'Mini Tractor ~₹4L', price: 400000 },
  { label: 'Mid-range ~₹7L', price: 700000 },
  { label: 'Premium ~₹10L', price: 1000000 },
  { label: 'Heavy ~₹20L', price: 2000000 },
];

const BANKS = [
  { name: 'SBI Kisan Credit', rate: 7.0, tenure: 84 },
  { name: 'NABARD Scheme', rate: 7.5, tenure: 60 },
  { name: 'HDFC Agri Loan', rate: 9.5, tenure: 72 },
  { name: 'Axis Bank Farm', rate: 10.0, tenure: 60 },
  { name: 'Mahindra Finance', rate: 11.5, tenure: 60 },
];

function calcEMI(principal: number, annualRate: number, months: number) {
  if (months <= 0 || principal <= 0) return 0;
  const r = annualRate / 12 / 100;
  if (r === 0) return principal / months;
  return (principal * r * Math.pow(1 + r, months)) / (Math.pow(1 + r, months) - 1);
}

function fmt(n: number) { return `₹${Math.round(n).toLocaleString('en-IN')}`; }
function lakh(n: number) { return `₹${(n / 100000).toFixed(2)} L`; }

export default function EMICalculatorPage() {
  const [price, setPrice] = useState(700000);
  const [down, setDown] = useState(140000);
  const [rate, setRate] = useState(9.0);
  const [months, setMonths] = useState(60);

  const principal = Math.max(0, price - down);
  const emi = useMemo(() => calcEMI(principal, rate, months), [principal, rate, months]);
  const totalPayable = emi * months;
  const totalInterest = totalPayable - principal;
  const downPct = price > 0 ? Math.round((down / price) * 100) : 0;

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Header */}
      <div className="bg-white border-b border-gray-200">
        <div className="mx-auto max-w-4xl px-4 py-8 sm:px-6">
          <div className="mb-1 flex items-center gap-2 text-sm text-gray-500">
            <Link href="/marketplace/equipment" className="text-green-700 hover:underline">Equipment</Link>
            <span>/</span>
            <span>EMI Calculator</span>
          </div>
          <h1 className="text-3xl font-extrabold text-gray-900">📐 Tractor EMI Calculator</h1>
          <p className="mt-1 text-gray-500 text-sm">Find out exactly how much you'll pay each month before buying.</p>
        </div>
      </div>

      <div className="mx-auto max-w-4xl px-4 py-8 sm:px-6 space-y-8">
        <div className="grid gap-8 lg:grid-cols-5">
          {/* ── Inputs ── */}
          <div className="lg:col-span-3 space-y-6">
            <div className="rounded-2xl border border-gray-200 bg-white p-6 space-y-5">
              <h2 className="font-bold text-gray-900 text-lg">Your loan details</h2>

              {/* Price presets */}
              <div>
                <label className="block text-sm font-semibold text-gray-700 mb-2">Tractor price (₹)</label>
                <div className="flex flex-wrap gap-2 mb-3">
                  {PRESETS.map((p) => (
                    <button key={p.label} onClick={() => { setPrice(p.price); setDown(Math.round(p.price * 0.2)); }}
                      className={`rounded-full px-3 py-1 text-xs font-semibold transition ${
                        price === p.price ? 'bg-green-600 text-white' : 'bg-gray-100 text-gray-700 hover:bg-green-50'
                      }`}>
                      {p.label}
                    </button>
                  ))}
                </div>
                <input type="range" min={100000} max={3000000} step={50000}
                  value={price} onChange={(e) => setPrice(Number(e.target.value))}
                  className="w-full accent-green-600" />
                <div className="flex justify-between text-xs text-gray-400 mt-1">
                  <span>₹1 L</span>
                  <span className="font-bold text-green-700 text-sm">{lakh(price)}</span>
                  <span>₹30 L</span>
                </div>
              </div>

              {/* Down payment */}
              <div>
                <label className="block text-sm font-semibold text-gray-700 mb-2">
                  Down payment — {downPct}% ({fmt(down)})
                </label>
                <input type="range" min={0} max={price} step={10000}
                  value={down} onChange={(e) => setDown(Number(e.target.value))}
                  className="w-full accent-amber-500" />
                <div className="flex justify-between text-xs text-gray-400 mt-1">
                  <span>₹0</span>
                  <span className="font-semibold text-amber-700">{fmt(down)}</span>
                  <span>{lakh(price)}</span>
                </div>
              </div>

              {/* Interest rate */}
              <div>
                <label className="block text-sm font-semibold text-gray-700 mb-2">
                  Interest rate — {rate.toFixed(1)}% per year
                </label>
                <input type="range" min={5} max={18} step={0.5}
                  value={rate} onChange={(e) => setRate(Number(e.target.value))}
                  className="w-full accent-blue-500" />
                <div className="flex justify-between text-xs text-gray-400 mt-1">
                  <span>5% (govt)</span>
                  <span className="font-semibold text-blue-700">{rate}%</span>
                  <span>18%</span>
                </div>
              </div>

              {/* Tenure */}
              <div>
                <label className="block text-sm font-semibold text-gray-700 mb-2">
                  Loan tenure — {months} months ({(months / 12).toFixed(1)} years)
                </label>
                <input type="range" min={12} max={120} step={6}
                  value={months} onChange={(e) => setMonths(Number(e.target.value))}
                  className="w-full accent-purple-500" />
                <div className="flex justify-between text-xs text-gray-400 mt-1">
                  <span>12 months</span>
                  <span className="font-semibold text-purple-700">{months} mo</span>
                  <span>120 months</span>
                </div>
              </div>
            </div>
          </div>

          {/* ── Result ── */}
          <div className="lg:col-span-2 space-y-4">
            <div className="rounded-2xl bg-green-700 p-6 text-white">
              <p className="text-green-200 text-sm font-medium">Monthly EMI</p>
              <p className="mt-1 text-4xl font-extrabold">{fmt(emi)}</p>
              <p className="text-green-200 text-xs mt-1">per month for {months} months</p>

              <div className="mt-5 space-y-3 border-t border-green-600 pt-4">
                <div className="flex justify-between text-sm">
                  <span className="text-green-200">Loan amount</span>
                  <span className="font-semibold">{fmt(principal)}</span>
                </div>
                <div className="flex justify-between text-sm">
                  <span className="text-green-200">Total interest</span>
                  <span className="font-semibold">{fmt(totalInterest)}</span>
                </div>
                <div className="flex justify-between text-sm">
                  <span className="text-green-200">Total payable</span>
                  <span className="font-bold text-white">{fmt(totalPayable)}</span>
                </div>
              </div>
            </div>

            {/* Visual breakdown */}
            <div className="rounded-2xl border border-gray-200 bg-white p-5">
              <h3 className="text-sm font-semibold text-gray-700 mb-3">Payment breakdown</h3>
              <div className="flex h-5 overflow-hidden rounded-full">
                {price > 0 && <>
                  <div className="bg-blue-500" style={{ width: `${(down / price) * 100}%` }} title="Down payment" />
                  <div className="bg-green-500" style={{ width: `${(principal / price) * 100}%` }} title="Principal" />
                  <div className="bg-amber-400" style={{ width: `${Math.min((totalInterest / price) * 100, 100)}%` }} title="Interest" />
                </>}
              </div>
              <div className="mt-3 flex flex-wrap gap-3 text-xs">
                <span className="flex items-center gap-1"><span className="h-2.5 w-2.5 rounded-sm bg-blue-500 inline-block" /> Down {fmt(down)}</span>
                <span className="flex items-center gap-1"><span className="h-2.5 w-2.5 rounded-sm bg-green-500 inline-block" /> Loan {fmt(principal)}</span>
                <span className="flex items-center gap-1"><span className="h-2.5 w-2.5 rounded-sm bg-amber-400 inline-block" /> Interest {fmt(totalInterest)}</span>
              </div>
            </div>
          </div>
        </div>

        {/* ── Bank comparison ── */}
        <div className="rounded-2xl border border-gray-200 bg-white overflow-hidden">
          <div className="px-6 py-4 border-b border-gray-100">
            <h2 className="font-bold text-gray-900">Compare bank schemes</h2>
            <p className="text-xs text-gray-500 mt-0.5">EMI for loan of {fmt(principal)} at each bank rate</p>
          </div>
          <div className="divide-y divide-gray-100">
            {BANKS.map((b) => {
              const bankEmi = calcEMI(principal, b.rate, b.tenure);
              const isCurrent = Math.abs(b.rate - rate) < 0.1 && b.tenure === months;
              return (
                <div key={b.name} className={`flex items-center justify-between px-6 py-4 ${isCurrent ? 'bg-green-50' : ''}`}>
                  <div>
                    <p className="font-semibold text-gray-900 text-sm">{b.name}</p>
                    <p className="text-xs text-gray-500">{b.rate}% · {b.tenure} months</p>
                  </div>
                  <div className="text-right">
                    <p className="font-bold text-green-700">{fmt(bankEmi)}/mo</p>
                    <p className="text-xs text-gray-400">{fmt(bankEmi * b.tenure)} total</p>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* ── CTA ── */}
        <div className="rounded-2xl bg-amber-50 border border-amber-200 px-6 py-5 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="font-bold text-amber-900">Ready to buy? Chat with us on WhatsApp</p>
            <p className="text-xs text-amber-700 mt-0.5">We'll help match you with the best loan offer for your budget.</p>
          </div>
          <a href={`https://wa.me/919999778321?text=${encodeURIComponent(`नमस्ते! मुझे ट्रैक्टर खरीदना है (कीमत: ${lakh(price)})। EMI कैलकुलेटर से: ₹${Math.round(emi).toLocaleString('en-IN')}/माह। लोन में मदद चाहिए।`)}`}
            target="_blank" rel="noopener noreferrer"
            className="shrink-0 rounded-xl bg-[#25D366] px-6 py-3 text-sm font-bold text-white hover:bg-[#1ebe5d] transition text-center">
            💬 WhatsApp Now
          </a>
        </div>

        <div className="text-xs text-gray-400 text-center">
          Disclaimer: EMI calculations are indicative. Actual loan terms may vary by lender and your credit profile. Contact your bank or NBFC for final rates.
        </div>
      </div>
    </div>
  );
}
