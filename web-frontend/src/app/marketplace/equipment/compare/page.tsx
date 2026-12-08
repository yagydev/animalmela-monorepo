'use client';

import { useState } from 'react';
import Link from 'next/link';

type Tractor = {
  id: string; brand: string; model: string; hp: number; cc: number;
  cylinder: number; drive: '2WD' | '4WD'; pto: number;
  priceFrom: number; priceTo: number; fuelTank: number; weight: number;
  image: string; liftCapacity: number; transmission: string;
};

const ALL_TRACTORS: Tractor[] = [
  { id: 'mah-475', brand: 'Mahindra', model: '475 DI', hp: 42, cc: 2731, cylinder: 3, drive: '2WD', pto: 36, priceFrom: 659000, priceTo: 689000, fuelTank: 60, weight: 1900, image: 'https://images.unsplash.com/photo-1562813733-b31f71025d54?w=600&h=400&fit=crop', liftCapacity: 1800, transmission: 'Constant Mesh (8F+2R)' },
  { id: 'swa-744', brand: 'Swaraj', model: '744 XT', hp: 50, cc: 3478, cylinder: 4, drive: '2WD', pto: 42, priceFrom: 760000, priceTo: 820000, fuelTank: 68, weight: 2250, image: 'https://images.unsplash.com/photo-1500382017468-9049fed747ef?w=600&h=400&fit=crop', liftCapacity: 2000, transmission: 'Synchromesh (8F+2R)' },
  { id: 'jd-5050', brand: 'John Deere', model: '5050 D', hp: 50, cc: 2900, cylinder: 3, drive: '2WD', pto: 42, priceFrom: 850000, priceTo: 920000, fuelTank: 72, weight: 2100, image: 'https://images.unsplash.com/photo-1464226184884-fa280b87c399?w=600&h=400&fit=crop', liftCapacity: 2000, transmission: 'Collar Shift (9F+3R)' },
  { id: 'son-42rx', brand: 'Sonalika', model: '42 RX Sikander', hp: 42, cc: 2454, cylinder: 3, drive: '2WD', pto: 35, priceFrom: 654000, priceTo: 697000, fuelTank: 55, weight: 1850, image: 'https://images.unsplash.com/photo-1574943320219-553eb213f72d?w=600&h=400&fit=crop', liftCapacity: 1700, transmission: 'Constant Mesh (8F+2R)' },
  { id: 'eic-485', brand: 'Eicher', model: '485', hp: 50, cc: 2800, cylinder: 3, drive: '2WD', pto: 42, priceFrom: 700000, priceTo: 750000, fuelTank: 60, weight: 2050, image: 'https://images.unsplash.com/photo-1560493676-04071c5f467b?w=600&h=400&fit=crop', liftCapacity: 1800, transmission: 'Constant Mesh (8F+2R)' },
  { id: 'mf-241', brand: 'Massey Ferguson', model: '241 DI Maha Shakti', hp: 42, cc: 2500, cylinder: 3, drive: '2WD', pto: 36, priceFrom: 625000, priceTo: 660000, fuelTank: 60, weight: 1980, image: 'https://images.unsplash.com/photo-1416879595882-3373a0480b5b?w=600&h=400&fit=crop', liftCapacity: 1800, transmission: 'Synchromesh (8F+2R)' },
  { id: 'nh-3032', brand: 'New Holland', model: '3032 TX Smart', hp: 32, cc: 2200, cylinder: 3, drive: '2WD', pto: 28, priceFrom: 508000, priceTo: 560000, fuelTank: 50, weight: 1700, image: 'https://images.unsplash.com/photo-1587049352846-4a222e784d38?w=600&h=400&fit=crop', liftCapacity: 1500, transmission: 'Constant Mesh (8F+2R)' },
  { id: 'kub-mu45', brand: 'Kubota', model: 'MU4501 2WD', hp: 45, cc: 2434, cylinder: 4, drive: '2WD', pto: 38, priceFrom: 710000, priceTo: 750000, fuelTank: 55, weight: 2000, image: 'https://images.unsplash.com/photo-1625246333195-78d9c38ad449?w=600&h=400&fit=crop', liftCapacity: 1800, transmission: 'Synchromesh (8F+2R)' },
];

function lakh(n: number) { return `₹${(n / 100000).toFixed(2)} L`; }

function winner(a: number | null, b: number | null, higherIsBetter = true): [boolean, boolean] {
  if (a === null || b === null) return [false, false];
  if (a === b) return [false, false];
  return higherIsBetter ? [a > b, b > a] : [a < b, b < a];
}

export default function ComparePage() {
  const [leftId, setLeftId] = useState('mah-475');
  const [rightId, setRightId] = useState('jd-5050');

  const left = ALL_TRACTORS.find((t) => t.id === leftId)!;
  const right = ALL_TRACTORS.find((t) => t.id === rightId)!;

  const rows: { label: string; left: string; right: string; wl: boolean; wr: boolean }[] = [
    (() => { const [wl, wr] = winner(left.hp, right.hp); return { label: 'Engine HP', left: `${left.hp} HP`, right: `${right.hp} HP`, wl, wr }; })(),
    (() => { const [wl, wr] = winner(left.cc, right.cc); return { label: 'Engine CC', left: `${left.cc} cc`, right: `${right.cc} cc`, wl, wr }; })(),
    { label: 'Cylinders', left: `${left.cylinder}`, right: `${right.cylinder}`, wl: false, wr: false },
    { label: 'Drive', left: left.drive, right: right.drive, wl: false, wr: false },
    (() => { const [wl, wr] = winner(left.pto, right.pto); return { label: 'PTO Power (HP)', left: `${left.pto} HP`, right: `${right.pto} HP`, wl, wr }; })(),
    (() => { const [wl, wr] = winner(left.liftCapacity, right.liftCapacity); return { label: 'Lift Capacity (kg)', left: `${left.liftCapacity} kg`, right: `${right.liftCapacity} kg`, wl, wr }; })(),
    (() => { const [wl, wr] = winner(left.fuelTank, right.fuelTank); return { label: 'Fuel Tank (L)', left: `${left.fuelTank} L`, right: `${right.fuelTank} L`, wl, wr }; })(),
    (() => { const [wl, wr] = winner(left.weight, right.weight, false); return { label: 'Weight (kg)', left: `${left.weight} kg`, right: `${right.weight} kg`, wl, wr }; })(),
    { label: 'Transmission', left: left.transmission, right: right.transmission, wl: false, wr: false },
    (() => { const [wl, wr] = winner(left.priceFrom, right.priceFrom, false); return { label: 'Starting Price', left: lakh(left.priceFrom), right: lakh(right.priceFrom), wl, wr }; })(),
  ];

  const wins = rows.filter((r) => r.wl).length;
  const loseLeft = rows.filter((r) => r.wr).length;

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Header */}
      <div className="bg-white border-b border-gray-200">
        <div className="mx-auto max-w-5xl px-4 py-8 sm:px-6">
          <div className="mb-1 flex items-center gap-2 text-sm text-gray-500">
            <Link href="/marketplace/equipment" className="text-green-700 hover:underline">Equipment</Link>
            <span>/</span><span>Compare Tractors</span>
          </div>
          <h1 className="text-3xl font-extrabold text-gray-900">⚖️ Compare Tractors</h1>
          <p className="mt-1 text-gray-500 text-sm">Side-by-side specs comparison — HP, price, PTO, lift capacity.</p>
        </div>
      </div>

      <div className="mx-auto max-w-5xl px-4 py-8 sm:px-6 space-y-8">

        {/* ── Selector row ── */}
        <div className="grid grid-cols-2 gap-4">
          {[
            { id: leftId, setId: setLeftId, side: 'left' },
            { id: rightId, setId: setRightId, side: 'right' },
          ].map(({ id, setId, side }) => {
            const t = ALL_TRACTORS.find((x) => x.id === id)!;
            return (
              <div key={side} className="rounded-2xl border-2 border-green-300 bg-white overflow-hidden">
                <div className="relative h-40 bg-gray-100">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={t.image} alt={t.model} className="h-full w-full object-cover"
                    onError={(e) => { (e.currentTarget as HTMLImageElement).style.display = 'none'; }} />
                </div>
                <div className="p-4">
                  <p className="text-xs font-bold uppercase text-green-700">{t.brand}</p>
                  <p className="font-bold text-gray-900">{t.model}</p>
                  <select
                    value={id}
                    onChange={(e) => setId(e.target.value)}
                    className="mt-2 w-full rounded-lg border border-gray-200 px-3 py-2 text-sm focus:border-green-500 focus:outline-none"
                  >
                    {ALL_TRACTORS.map((tx) => (
                      <option key={tx.id} value={tx.id}>{tx.brand} {tx.model} ({tx.hp} HP)</option>
                    ))}
                  </select>
                </div>
              </div>
            );
          })}
        </div>

        {/* ── Score summary ── */}
        <div className="rounded-2xl bg-green-50 border border-green-200 px-6 py-4 flex items-center justify-between gap-4 flex-wrap">
          <div className="text-center">
            <p className="text-2xl font-extrabold text-green-700">{wins}</p>
            <p className="text-xs text-gray-600 font-medium">{left.brand} {left.model} wins</p>
          </div>
          <div className="text-sm text-gray-500 font-medium">vs</div>
          <div className="text-center">
            <p className="text-2xl font-extrabold text-green-700">{loseLeft}</p>
            <p className="text-xs text-gray-600 font-medium">{right.brand} {right.model} wins</p>
          </div>
          <div className="text-xs text-gray-400 ml-auto">Out of {rows.filter(r => r.wl || r.wr).length} comparable specs</div>
        </div>

        {/* ── Comparison table ── */}
        <div className="overflow-hidden rounded-2xl border border-gray-200 bg-white">
          <table className="w-full text-sm">
            <thead>
              <tr className="bg-gray-50 border-b border-gray-200">
                <th className="px-5 py-3 text-left font-semibold text-gray-600 w-1/3">Specification</th>
                <th className="px-5 py-3 text-center font-semibold text-green-800 w-1/3">{left.brand} {left.model}</th>
                <th className="px-5 py-3 text-center font-semibold text-green-800 w-1/3">{right.brand} {right.model}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {rows.map((row) => (
                <tr key={row.label} className="hover:bg-gray-50 transition">
                  <td className="px-5 py-3 text-gray-600 font-medium">{row.label}</td>
                  <td className={`px-5 py-3 text-center font-semibold rounded-sm ${row.wl ? 'bg-green-50 text-green-800' : 'text-gray-800'}`}>
                    {row.wl && <span className="mr-1 text-green-600">✓</span>}{row.left}
                  </td>
                  <td className={`px-5 py-3 text-center font-semibold rounded-sm ${row.wr ? 'bg-green-50 text-green-800' : 'text-gray-800'}`}>
                    {row.wr && <span className="mr-1 text-green-600">✓</span>}{row.right}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* ── CTA row ── */}
        <div className="grid gap-4 sm:grid-cols-2">
          {[left, right].map((t) => (
            <div key={t.id} className="rounded-2xl border border-gray-200 bg-white p-5 flex flex-col gap-3">
              <div>
                <p className="text-xs font-bold uppercase text-green-700">{t.brand}</p>
                <p className="font-bold text-gray-900">{t.model}</p>
                <p className="text-sm text-gray-500">{lakh(t.priceFrom)} – {lakh(t.priceTo)} ex-showroom</p>
              </div>
              <div className="flex gap-2">
                <Link href={`/marketplace/equipment/emi-calculator?price=${t.priceFrom}`}
                  className="flex-1 rounded-lg bg-green-600 py-2 text-center text-xs font-semibold text-white hover:bg-green-700 transition">
                  EMI Calc
                </Link>
                <a href={`https://wa.me/919999778321?text=${encodeURIComponent(`नमस्ते! मुझे ${t.brand} ${t.model} (${lakh(t.priceFrom)}) के बारे में जानकारी चाहिए।`)}`}
                  target="_blank" rel="noopener noreferrer"
                  className="flex-1 rounded-lg bg-[#25D366] py-2 text-center text-xs font-semibold text-white hover:bg-[#1ebe5d] transition">
                  💬 WhatsApp
                </a>
              </div>
            </div>
          ))}
        </div>

        {/* ── Back link ── */}
        <div>
          <Link href="/marketplace/equipment" className="text-sm font-medium text-green-700 hover:underline">
            ← Back to all equipment
          </Link>
        </div>

      </div>
    </div>
  );
}
