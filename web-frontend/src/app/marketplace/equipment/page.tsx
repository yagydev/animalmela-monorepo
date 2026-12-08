'use client';

import { useState, useMemo, useEffect } from 'react';
import Link from 'next/link';
import { getListings, type LocalListing } from '@/lib/localListings';

/* ─── Data ─────────────────────────────────────────────────────── */

type Tractor = {
  id: string; brand: string; model: string; hp: number; cc: number;
  drive: '2WD' | '4WD'; priceFrom: number; priceTo: number;
  image: string; category: 'mini' | 'standard' | 'heavy'; popular?: boolean;
};

type UsedTractor = {
  id: string; model: string; year: number; location: string;
  usedPrice: number; newPrice: number; emi: number; certified: boolean; image: string;
};

type Implement = {
  id: string; name: string; category: string; hp: string;
  priceFrom: number; priceTo: number; image: string; icon: string;
};

const TRACTORS: Tractor[] = [
  { id: 'mah-475', brand: 'Mahindra', model: '475 DI', hp: 42, cc: 2731, drive: '2WD', priceFrom: 659000, priceTo: 689000, image: 'https://images.unsplash.com/photo-1562813733-b31f71025d54?w=600&h=400&fit=crop', category: 'standard', popular: true },
  { id: 'swa-744', brand: 'Swaraj', model: '744 XT', hp: 50, cc: 3478, drive: '2WD', priceFrom: 760000, priceTo: 820000, image: 'https://images.unsplash.com/photo-1500382017468-9049fed747ef?w=600&h=400&fit=crop', category: 'standard', popular: true },
  { id: 'jd-5050', brand: 'John Deere', model: '5050 D', hp: 50, cc: 2900, drive: '2WD', priceFrom: 850000, priceTo: 920000, image: 'https://images.unsplash.com/photo-1464226184884-fa280b87c399?w=600&h=400&fit=crop', category: 'standard', popular: true },
  { id: 'son-42rx', brand: 'Sonalika', model: '42 RX Sikander', hp: 42, cc: 2454, drive: '2WD', priceFrom: 654000, priceTo: 697000, image: 'https://images.unsplash.com/photo-1574943320219-553eb213f72d?w=600&h=400&fit=crop', category: 'standard' },
  { id: 'eic-485', brand: 'Eicher', model: '485', hp: 50, cc: 2800, drive: '2WD', priceFrom: 700000, priceTo: 750000, image: 'https://images.unsplash.com/photo-1560493676-04071c5f467b?w=600&h=400&fit=crop', category: 'standard' },
  { id: 'mf-241', brand: 'Massey Ferguson', model: '241 DI Maha Shakti', hp: 42, cc: 2500, drive: '2WD', priceFrom: 625000, priceTo: 660000, image: 'https://images.unsplash.com/photo-1416879595882-3373a0480b5b?w=600&h=400&fit=crop', category: 'standard', popular: true },
  { id: 'nh-3032', brand: 'New Holland', model: '3032 TX Smart', hp: 32, cc: 2200, drive: '2WD', priceFrom: 508000, priceTo: 560000, image: 'https://images.unsplash.com/photo-1587049352846-4a222e784d38?w=600&h=400&fit=crop', category: 'standard' },
  { id: 'kub-mu45', brand: 'Kubota', model: 'MU4501 2WD', hp: 45, cc: 2434, drive: '2WD', priceFrom: 710000, priceTo: 750000, image: 'https://images.unsplash.com/photo-1625246333195-78d9c38ad449?w=600&h=400&fit=crop', category: 'standard' },
  { id: 'pow-439', brand: 'Powertrac', model: 'Euro 439', hp: 42, cc: 2339, drive: '2WD', priceFrom: 590000, priceTo: 630000, image: 'https://images.unsplash.com/photo-1540979388789-6cee28a1cdc9?w=600&h=400&fit=crop', category: 'standard' },
  { id: 'mah-jivo225', brand: 'Mahindra', model: 'JIVO 225 DI 4WD', hp: 20, cc: 1008, drive: '4WD', priceFrom: 345000, priceTo: 390000, image: 'https://images.unsplash.com/photo-1558618666-fcd25c85cd64?w=600&h=400&fit=crop', category: 'mini' },
  { id: 'vst-270', brand: 'VST', model: 'MT 270 Agrimaster', hp: 27, cc: 1306, drive: '2WD', priceFrom: 390000, priceTo: 430000, image: 'https://images.unsplash.com/photo-1517022812141-23620dba5c23?w=600&h=400&fit=crop', category: 'mini' },
  { id: 'jd-6120', brand: 'John Deere', model: '6120 B 4WD', hp: 120, cc: 4500, drive: '4WD', priceFrom: 2200000, priceTo: 2500000, image: 'https://images.unsplash.com/photo-1483664852095-d6cc6870702d?w=600&h=400&fit=crop', category: 'heavy' },
];

const USED_TRACTORS: UsedTractor[] = [
  { id: 'used-1', model: 'Farmtrac 6055 Classic', year: 2023, location: 'Guna, Madhya Pradesh', usedPrice: 785000, newPrice: 825000, emi: 16808, certified: true, image: 'https://images.unsplash.com/photo-1562813733-b31f71025d54?w=600&h=400&fit=crop' },
  { id: 'used-2', model: 'Swaraj 735 XT', year: 2023, location: 'Nashik, Maharashtra', usedPrice: 535000, newPrice: 633000, emi: 11455, certified: true, image: 'https://images.unsplash.com/photo-1500382017468-9049fed747ef?w=600&h=400&fit=crop' },
  { id: 'used-3', model: 'John Deere 5050 D', year: 2022, location: 'Hanumangarh, Rajasthan', usedPrice: 780000, newPrice: 867000, emi: 16701, certified: true, image: 'https://images.unsplash.com/photo-1464226184884-fa280b87c399?w=600&h=400&fit=crop' },
  { id: 'used-4', model: 'Mahindra YUVO 475 DI', year: 2022, location: 'Ludhiana, Punjab', usedPrice: 500000, newPrice: 689000, emi: 10700, certified: false, image: 'https://images.unsplash.com/photo-1416879595882-3373a0480b5b?w=600&h=400&fit=crop' },
];

const IMPLEMENTS: Implement[] = [
  { id: 'rotavator', name: 'Rotavator', category: 'Tillage', hp: '35–75 HP', priceFrom: 60000, priceTo: 150000, image: 'https://images.unsplash.com/photo-1625246333195-78d9c38ad449?w=400&h=300&fit=crop', icon: '🔄' },
  { id: 'disc-harrow', name: 'Disc Harrow', category: 'Tillage', hp: '40–80 HP', priceFrom: 30000, priceTo: 85000, image: 'https://images.unsplash.com/photo-1540979388789-6cee28a1cdc9?w=400&h=300&fit=crop', icon: '⚙️' },
  { id: 'spray-pump', name: 'Boom Sprayer', category: 'Crop Protection', hp: '24–45 HP', priceFrom: 45000, priceTo: 180000, image: 'https://images.unsplash.com/photo-1587049352846-4a222e784d38?w=400&h=300&fit=crop', icon: '💧' },
  { id: 'thresher', name: 'Thresher / Multicrop', category: 'Harvesting', hp: '8–15 HP', priceFrom: 50000, priceTo: 200000, image: 'https://images.unsplash.com/photo-1483664852095-d6cc6870702d?w=400&h=300&fit=crop', icon: '🌾' },
  { id: 'seed-drill', name: 'Seed Drill', category: 'Planting', hp: '35–55 HP', priceFrom: 40000, priceTo: 120000, image: 'https://images.unsplash.com/photo-1517022812141-23620dba5c23?w=400&h=300&fit=crop', icon: '🌱' },
  { id: 'irrigation-pump', name: 'Irrigation Pump Set', category: 'Irrigation', hp: '3–10 HP', priceFrom: 15000, priceTo: 55000, image: 'https://images.unsplash.com/photo-1558618666-fcd25c85cd64?w=400&h=300&fit=crop', icon: '🚿' },
];

const BRANDS = [
  { name: 'Mahindra', share: '40%', logo: '🟤' },
  { name: 'Swaraj', share: '15%', logo: '🔵' },
  { name: 'John Deere', share: '12%', logo: '🟢' },
  { name: 'Sonalika', share: '10%', logo: '🔴' },
  { name: 'Eicher', share: '7%', logo: '🟡' },
  { name: 'New Holland', share: '6%', logo: '🔵' },
  { name: 'Massey Ferguson', share: '5%', logo: '🔴' },
  { name: 'Kubota', share: '3%', logo: '🟠' },
];

const HP_TABS = [
  { label: 'All', min: 0, max: 999 },
  { label: 'Mini (≤30 HP)', min: 0, max: 30 },
  { label: '31–45 HP', min: 31, max: 45 },
  { label: '46–60 HP', min: 46, max: 60 },
  { label: '60+ HP', min: 61, max: 999 },
];

const BUDGET_TABS = [
  { label: 'All', min: 0, max: 99999999 },
  { label: 'Under ₹5L', min: 0, max: 500000 },
  { label: '₹5–7L', min: 500000, max: 700000 },
  { label: '₹7–10L', min: 700000, max: 1000000 },
  { label: 'Above ₹10L', min: 1000000, max: 99999999 },
];

function lakh(n: number) {
  return `₹${(n / 100000).toFixed(2)} L`;
}

/* ─── Component ─────────────────────────────────────────────────── */

export default function EquipmentPage() {
  const [hpTab, setHpTab] = useState(0);
  const [budgetTab, setBudgetTab] = useState(0);
  const [brand, setBrand] = useState('');
  const [search, setSearch] = useState('');
  const [tab, setTab] = useState<'new' | 'used' | 'implements'>('new');
  const [localListings, setLocalListings] = useState<LocalListing[]>([]);

  useEffect(() => {
    setLocalListings(getListings().filter((l) => l.type === 'equipment' && l.status === 'approved'));
  }, []);

  const filtered = useMemo(() => {
    const hp = HP_TABS[hpTab];
    const bud = BUDGET_TABS[budgetTab];
    const q = search.toLowerCase();
    return TRACTORS.filter((t) =>
      t.hp >= hp.min && t.hp <= hp.max &&
      t.priceFrom >= bud.min && t.priceFrom <= bud.max &&
      (!brand || t.brand === brand) &&
      (!q || t.model.toLowerCase().includes(q) || t.brand.toLowerCase().includes(q))
    );
  }, [hpTab, budgetTab, brand, search]);

  return (
    <div className="min-h-screen bg-gray-50">
      {/* ── Hero / Search bar ── */}
      <div className="bg-gradient-to-br from-green-700 to-green-900 text-white">
        <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
          <div className="mb-1 flex items-center gap-2 text-green-200 text-sm font-medium">
            <Link href="/marketplace" className="hover:text-white">Marketplace</Link>
            <span>/</span>
            <span>Agricultural Equipment</span>
          </div>
          <h1 className="text-3xl font-extrabold sm:text-4xl">🚜 Agricultural Equipment</h1>
          <p className="mt-2 text-green-200 text-base">Tractors, implements, and farm machinery — new, used, and on EMI</p>

          {/* Smart filter */}
          <div className="mt-6 flex flex-col gap-3 rounded-2xl bg-white/10 p-4 backdrop-blur sm:flex-row sm:items-end">
            <div className="flex-1">
              <label className="block text-xs font-semibold text-green-200 mb-1">Search</label>
              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Mahindra 475, rotavator, sprayer…"
                className="w-full rounded-xl bg-white/20 px-4 py-2.5 text-white placeholder-green-200 text-sm focus:outline-none focus:ring-2 focus:ring-white/50"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-green-200 mb-1">Brand</label>
              <select
                value={brand}
                onChange={(e) => setBrand(e.target.value)}
                className="rounded-xl bg-white/20 px-4 py-2.5 text-white text-sm focus:outline-none focus:ring-2 focus:ring-white/50"
              >
                <option value="" className="text-gray-900">All brands</option>
                {BRANDS.map((b) => <option key={b.name} value={b.name} className="text-gray-900">{b.name}</option>)}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-green-200 mb-1">HP Range</label>
              <select
                value={hpTab}
                onChange={(e) => setHpTab(Number(e.target.value))}
                className="rounded-xl bg-white/20 px-4 py-2.5 text-white text-sm focus:outline-none focus:ring-2 focus:ring-white/50"
              >
                {HP_TABS.map((h, i) => <option key={h.label} value={i} className="text-gray-900">{h.label}</option>)}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-green-200 mb-1">Budget</label>
              <select
                value={budgetTab}
                onChange={(e) => setBudgetTab(Number(e.target.value))}
                className="rounded-xl bg-white/20 px-4 py-2.5 text-white text-sm focus:outline-none focus:ring-2 focus:ring-white/50"
              >
                {BUDGET_TABS.map((b, i) => <option key={b.label} value={i} className="text-gray-900">{b.label}</option>)}
              </select>
            </div>
          </div>

          {/* Quick action chips */}
          <div className="mt-4 flex flex-wrap gap-2">
            {[
              { label: '📐 EMI Calculator', href: '/marketplace/equipment/emi-calculator' },
              { label: '⚖️ Compare Tractors', href: '/marketplace/equipment/compare' },
              { label: '📝 Sell Equipment', href: '/marketplace/sell?category=equipment' },
            ].map((a) => (
              <Link key={a.href} href={a.href}
                className="rounded-full bg-white/15 px-4 py-1.5 text-sm font-semibold text-white hover:bg-white/25 transition">
                {a.label}
              </Link>
            ))}
          </div>
        </div>
      </div>

      <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8 space-y-12">

        {/* ── Brand grid ── */}
        <section>
          <h2 className="text-xl font-bold text-gray-900 mb-4">Popular Brands</h2>
          <div className="grid grid-cols-4 gap-3 sm:grid-cols-8">
            {BRANDS.map((b) => (
              <button
                key={b.name}
                onClick={() => setBrand(brand === b.name ? '' : b.name)}
                className={`flex flex-col items-center rounded-2xl border-2 px-2 py-3 text-center transition ${
                  brand === b.name
                    ? 'border-green-500 bg-green-50'
                    : 'border-gray-200 bg-white hover:border-green-300'
                }`}
              >
                <span className="text-2xl mb-1">{b.logo}</span>
                <span className="text-xs font-semibold text-gray-800 leading-tight">{b.name}</span>
                <span className="text-[10px] text-gray-400">{b.share} share</span>
              </button>
            ))}
          </div>
        </section>

        {/* ── Main Tabs ── */}
        <section>
          <div className="flex border-b border-gray-200 mb-6">
            {(['new', 'used', 'implements'] as const).map((t) => (
              <button
                key={t}
                onClick={() => setTab(t)}
                className={`px-6 py-3 text-sm font-semibold capitalize border-b-2 transition -mb-px ${
                  tab === t ? 'border-green-600 text-green-700' : 'border-transparent text-gray-500 hover:text-gray-800'
                }`}
              >
                {t === 'new' ? '🆕 New Tractors' : t === 'used' ? '🔄 Used Tractors' : '🔧 Implements'}
              </button>
            ))}
          </div>

          {/* ── Approved local listings ── */}
          {localListings.length > 0 && (
            <div className="mb-6">
              <h3 className="text-sm font-bold text-green-700 mb-3">✅ Your Live Listings</h3>
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {localListings.map((item) => (
                  <Link key={item.id} href={`/marketplace/equipment/${item.id}`}
                    className="rounded-2xl border-2 border-green-200 bg-white overflow-hidden hover:border-green-400 transition group">
                    <div className="h-32 bg-green-50 flex items-center justify-center text-4xl">🚜</div>
                    <div className="p-4">
                      <span className="text-xs rounded-full bg-green-100 text-green-700 px-2 py-0.5 font-semibold">Live ✓</span>
                      <p className="mt-2 font-bold text-gray-900 truncate">{item.name}</p>
                      <p className="text-sm text-green-700 font-semibold">₹{(item.price / 100000).toFixed(2)} L</p>
                      <p className="text-xs text-gray-500">{item.location}, {item.state} · {item.condition}</p>
                    </div>
                  </Link>
                ))}
              </div>
            </div>
          )}

          {/* ── New Tractors ── */}
          {tab === 'new' && (
            <>
              {/* HP quick-tabs */}
              <div className="flex flex-wrap gap-2 mb-6">
                {HP_TABS.map((h, i) => (
                  <button key={h.label} onClick={() => setHpTab(i)}
                    className={`rounded-full px-4 py-1.5 text-xs font-semibold transition ${
                      hpTab === i ? 'bg-green-600 text-white' : 'bg-gray-100 text-gray-700 hover:bg-green-50'
                    }`}>
                    {h.label}
                  </button>
                ))}
              </div>

              {/* Budget quick-tabs */}
              <div className="flex flex-wrap gap-2 mb-6">
                {BUDGET_TABS.map((b, i) => (
                  <button key={b.label} onClick={() => setBudgetTab(i)}
                    className={`rounded-full px-4 py-1.5 text-xs font-semibold transition ${
                      budgetTab === i ? 'bg-amber-500 text-white' : 'bg-gray-100 text-gray-700 hover:bg-amber-50'
                    }`}>
                    {b.label}
                  </button>
                ))}
              </div>

              <p className="text-sm text-gray-500 mb-4">{filtered.length} tractors found</p>

              {filtered.length === 0 ? (
                <div className="rounded-2xl border border-dashed border-gray-300 bg-white py-16 text-center text-gray-500">
                  <span className="text-5xl">🚜</span>
                  <p className="mt-3 font-medium">No tractors match — try a different filter</p>
                  <button onClick={() => { setHpTab(0); setBudgetTab(0); setBrand(''); setSearch(''); }}
                    className="mt-3 text-sm text-green-700 hover:underline">Clear filters</button>
                </div>
              ) : (
                <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
                  {filtered.map((tractor) => (
                    <div key={tractor.id}
                      className="group flex flex-col overflow-hidden rounded-2xl border border-gray-200 bg-white shadow-sm hover:border-green-300 hover:shadow-md transition">
                      <div className="relative h-44 overflow-hidden bg-gray-100">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img src={tractor.image} alt={tractor.model}
                          className="h-full w-full object-cover group-hover:scale-[1.03] transition-transform duration-300"
                          onError={(e) => { (e.currentTarget as HTMLImageElement).style.display = 'none'; }} />
                        {tractor.popular && (
                          <span className="absolute left-2 top-2 rounded-full bg-amber-500 px-2 py-0.5 text-xs font-bold text-white">🔥 Popular</span>
                        )}
                        <span className="absolute right-2 top-2 rounded-full bg-white/90 px-2 py-0.5 text-xs font-semibold text-gray-700">
                          {tractor.drive}
                        </span>
                      </div>
                      <div className="flex flex-1 flex-col p-4">
                        <p className="text-xs font-semibold uppercase text-green-700">{tractor.brand}</p>
                        <h3 className="mt-0.5 font-bold text-gray-900">{tractor.model}</h3>
                        <div className="mt-2 flex gap-3 text-xs text-gray-500">
                          <span>⚡ {tractor.hp} HP</span>
                          <span>🔩 {(tractor.cc / 1000).toFixed(1)}L CC</span>
                        </div>
                        <div className="mt-3">
                          <p className="text-lg font-bold text-green-800">{lakh(tractor.priceFrom)} – {lakh(tractor.priceTo)}</p>
                          <p className="text-xs text-gray-400">ex-showroom price</p>
                        </div>
                        <div className="mt-auto pt-3 flex gap-2">
                          <Link href={`/marketplace/equipment/compare?a=${tractor.id}`}
                            className="flex-1 rounded-lg border border-green-700 py-2 text-center text-xs font-semibold text-green-800 hover:bg-green-50 transition">
                            Compare
                          </Link>
                          <Link href={`/marketplace/equipment/emi-calculator?price=${tractor.priceFrom}`}
                            className="flex-1 rounded-lg bg-green-600 py-2 text-center text-xs font-semibold text-white hover:bg-green-700 transition">
                            EMI Calc
                          </Link>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </>
          )}

          {/* ── Used Tractors ── */}
          {tab === 'used' && (
            <div className="space-y-4">
              <div className="rounded-xl bg-amber-50 border border-amber-200 px-4 py-3 text-sm text-amber-800">
                💡 <strong>Buy used, save big.</strong> All prices shown vs new MRP so you know exactly how much you save.
              </div>
              <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
                {USED_TRACTORS.map((u) => {
                  const saving = u.newPrice - u.usedPrice;
                  const savingPct = Math.round((saving / u.newPrice) * 100);
                  return (
                    <div key={u.id}
                      className="group flex flex-col overflow-hidden rounded-2xl border border-gray-200 bg-white shadow-sm hover:border-green-300 hover:shadow-md transition">
                      <div className="relative h-44 overflow-hidden bg-gray-100">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img src={u.image} alt={u.model}
                          className="h-full w-full object-cover group-hover:scale-[1.03] transition-transform duration-300"
                          onError={(e) => { (e.currentTarget as HTMLImageElement).style.display = 'none'; }} />
                        {u.certified && (
                          <span className="absolute left-2 top-2 rounded-full bg-green-600 px-2 py-0.5 text-xs font-bold text-white">✓ Certified</span>
                        )}
                        <span className="absolute right-2 top-2 rounded-full bg-green-100 border border-green-300 px-2 py-0.5 text-xs font-bold text-green-800">
                          Save {savingPct}%
                        </span>
                      </div>
                      <div className="flex flex-1 flex-col p-4">
                        <h3 className="font-bold text-gray-900">{u.model}</h3>
                        <p className="mt-0.5 text-xs text-gray-500">{u.year} · 📍 {u.location}</p>
                        <div className="mt-3">
                          <p className="text-xl font-bold text-green-800">{lakh(u.usedPrice)}</p>
                          <p className="text-xs text-gray-400 line-through">New: {lakh(u.newPrice)}</p>
                          <p className="mt-1 text-xs font-semibold text-amber-700">EMI from ₹{u.emi.toLocaleString('en-IN')}/mo</p>
                        </div>
                        <a href={`https://wa.me/919999778321?text=${encodeURIComponent(`नमस्ते! मुझे ${u.model} (${u.year}) ${lakh(u.usedPrice)} में खरीदना है। KisaanMela पर देखा — क्या यह अभी उपलब्ध है?`)}`}
                          target="_blank" rel="noopener noreferrer"
                          className="mt-auto pt-3 block w-full rounded-lg bg-[#25D366] py-2 text-center text-xs font-semibold text-white hover:bg-[#1ebe5d] transition">
                          💬 WhatsApp Seller
                        </a>
                      </div>
                    </div>
                  );
                })}
              </div>
              <p className="text-center text-sm text-gray-500 pt-2">
                Want to sell your old tractor? <Link href="/marketplace/sell?category=equipment" className="text-green-700 font-semibold hover:underline">List it free →</Link>
              </p>
            </div>
          )}

          {/* ── Implements ── */}
          {tab === 'implements' && (
            <div className="space-y-4">
              <div className="rounded-xl bg-blue-50 border border-blue-200 px-4 py-3 text-sm text-blue-800">
                💡 <strong>Match implements to your tractor HP.</strong> HP requirement shown on each implement.
              </div>
              <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
                {IMPLEMENTS.map((impl) => (
                  <div key={impl.id}
                    className="group flex overflow-hidden rounded-2xl border border-gray-200 bg-white shadow-sm hover:border-green-300 hover:shadow-md transition">
                    <div className="w-28 shrink-0 overflow-hidden bg-gray-100">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={impl.image} alt={impl.name}
                        className="h-full w-full object-cover group-hover:scale-[1.03] transition-transform duration-300"
                        onError={(e) => { (e.currentTarget as HTMLImageElement).style.display = 'none'; }} />
                    </div>
                    <div className="flex flex-1 flex-col p-4">
                      <div className="flex items-center gap-2">
                        <span className="text-xl">{impl.icon}</span>
                        <div>
                          <h3 className="font-bold text-gray-900 text-sm">{impl.name}</h3>
                          <p className="text-xs text-gray-500">{impl.category}</p>
                        </div>
                      </div>
                      <div className="mt-2 inline-flex items-center rounded-full bg-amber-50 px-2 py-0.5 text-xs font-medium text-amber-700 ring-1 ring-amber-200 w-fit">
                        ⚡ {impl.hp}
                      </div>
                      <p className="mt-2 text-sm font-bold text-green-800">
                        {lakh(impl.priceFrom)} – {lakh(impl.priceTo)}
                      </p>
                      <a href={`https://wa.me/919999778321?text=${encodeURIComponent(`नमस्ते! मुझे ${impl.name} चाहिए। KisaanMela पर देखा — कीमत और उपलब्धता बताएं।`)}`}
                        target="_blank" rel="noopener noreferrer"
                        className="mt-2 block w-full rounded-lg border border-green-700 py-1.5 text-center text-xs font-semibold text-green-800 hover:bg-green-50 transition">
                        Get Price →
                      </a>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </section>

        {/* ── Why buy from KisaanMela ── */}
        <section className="rounded-3xl bg-green-700 px-8 py-10 text-white">
          <h2 className="text-2xl font-bold text-center mb-8">Why buy equipment here?</h2>
          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
            {[
              { icon: '💰', title: 'EMI options', body: 'Calculate monthly EMI before you buy. Financing from ₹10,000/month.' },
              { icon: '⚖️', title: 'Compare side-by-side', body: 'HP, price, fuel efficiency — compare any 2 tractors at once.' },
              { icon: '✅', title: 'Certified used', body: 'Used tractors inspected by our team. See savings vs new price.' },
              { icon: '🔧', title: 'Implements matched', body: 'Each implement shows compatible HP range so it fits your tractor.' },
            ].map((f) => (
              <div key={f.title} className="text-center">
                <div className="text-3xl mb-2">{f.icon}</div>
                <h3 className="font-bold text-lg mb-1">{f.title}</h3>
                <p className="text-green-100 text-sm">{f.body}</p>
              </div>
            ))}
          </div>
          <div className="mt-8 flex flex-wrap justify-center gap-3">
            <Link href="/marketplace/equipment/emi-calculator"
              className="rounded-xl bg-white px-6 py-3 text-sm font-bold text-green-800 hover:bg-green-50 transition">
              📐 EMI Calculator
            </Link>
            <Link href="/marketplace/equipment/compare"
              className="rounded-xl bg-white/15 px-6 py-3 text-sm font-bold text-white hover:bg-white/25 transition">
              ⚖️ Compare Tractors
            </Link>
          </div>
        </section>

        {/* ── Tractor news ── */}
        <section>
          <h2 className="text-xl font-bold text-gray-900 mb-4">Farm Equipment News</h2>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {[
              { title: 'Top 4WD tractors for winter wheat farming in India', tag: 'Buying Guide', date: 'Dec 2026' },
              { title: 'PM-KISAN scheme now covers tractor subsidies up to 50%', tag: 'Govt. Scheme', date: 'Nov 2026' },
              { title: 'Electric tractors: Mahindra Jivo EV spotted on test runs', tag: 'Technology', date: 'Nov 2026' },
            ].map((n) => (
              <div key={n.title} className="rounded-2xl border border-gray-200 bg-white p-5 hover:border-green-200 hover:shadow-sm transition">
                <span className="rounded-full bg-green-100 px-2 py-0.5 text-xs font-semibold text-green-700">{n.tag}</span>
                <h3 className="mt-3 font-semibold text-gray-900 leading-snug">{n.title}</h3>
                <p className="mt-2 text-xs text-gray-400">{n.date}</p>
              </div>
            ))}
          </div>
        </section>

      </div>
    </div>
  );
}
