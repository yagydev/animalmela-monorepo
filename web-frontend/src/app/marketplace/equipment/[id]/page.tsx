'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { getListing, type LocalListing } from '@/lib/localListings';

/* ─── Static catalogue (same as hub page) ─────────────────────── */
type StaticTractor = {
  id: string; brand: string; model: string; hp: number; cc: number;
  cylinder: number; drive: '2WD' | '4WD'; pto: number;
  priceFrom: number; priceTo: number; fuelTank: number; weight: number;
  image: string; liftCapacity: number; transmission: string;
  description: string; popular?: boolean;
};

const STATIC_EQUIPMENT: StaticTractor[] = [
  { id: 'mah-475', brand: 'Mahindra', model: '475 DI', hp: 42, cc: 2731, cylinder: 3, drive: '2WD', pto: 36, priceFrom: 659000, priceTo: 689000, fuelTank: 60, weight: 1900, image: 'https://images.unsplash.com/photo-1562813733-b31f71025d54?w=800&h=600&fit=crop', liftCapacity: 1800, transmission: 'Constant Mesh (8F+2R)', popular: true, description: 'India\'s best-selling tractor. The Mahindra 475 DI delivers 42 HP with proven reliability across all soil types. Ideal for paddy, wheat and sugarcane operations.' },
  { id: 'swa-744', brand: 'Swaraj', model: '744 XT', hp: 50, cc: 3478, cylinder: 4, drive: '2WD', pto: 42, priceFrom: 760000, priceTo: 820000, fuelTank: 68, weight: 2250, image: 'https://images.unsplash.com/photo-1500382017468-9049fed747ef?w=800&h=600&fit=crop', liftCapacity: 2000, transmission: 'Synchromesh (8F+2R)', popular: true, description: 'The Swaraj 744 XT is a workhorse for medium-large farms. High torque backup with power steering makes long-hours comfortable.' },
  { id: 'jd-5050', brand: 'John Deere', model: '5050 D', hp: 50, cc: 2900, cylinder: 3, drive: '2WD', pto: 42, priceFrom: 850000, priceTo: 920000, fuelTank: 72, weight: 2100, image: 'https://images.unsplash.com/photo-1464226184884-fa280b87c399?w=800&h=600&fit=crop', liftCapacity: 2000, transmission: 'Collar Shift (9F+3R)', popular: true, description: 'John Deere 5050 D — premium build quality, global technology. Best for precision farming, heavy tillage, and row-crop cultivation.' },
  { id: 'son-42rx', brand: 'Sonalika', model: '42 RX Sikander', hp: 42, cc: 2454, cylinder: 3, drive: '2WD', pto: 35, priceFrom: 654000, priceTo: 697000, fuelTank: 55, weight: 1850, image: 'https://images.unsplash.com/photo-1574943320219-553eb213f72d?w=800&h=600&fit=crop', liftCapacity: 1700, transmission: 'Constant Mesh (8F+2R)', description: 'The Sonalika 42 RX Sikander offers great value in the 42 HP segment with a Japanese-engineered engine and wide service network.' },
  { id: 'eic-485', brand: 'Eicher', model: '485', hp: 50, cc: 2800, cylinder: 3, drive: '2WD', pto: 42, priceFrom: 700000, priceTo: 750000, fuelTank: 60, weight: 2050, image: 'https://images.unsplash.com/photo-1560493676-04071c5f467b?w=800&h=600&fit=crop', liftCapacity: 1800, transmission: 'Constant Mesh (8F+2R)', description: 'Eicher 485 is built for heavy-duty field work. Its powerful 50 HP engine and comfortable cabin make it ideal for large farm operations.' },
  { id: 'mf-241', brand: 'Massey Ferguson', model: '241 DI Maha Shakti', hp: 42, cc: 2500, cylinder: 3, drive: '2WD', pto: 36, priceFrom: 625000, priceTo: 660000, fuelTank: 60, weight: 1980, image: 'https://images.unsplash.com/photo-1416879595882-3373a0480b5b?w=800&h=600&fit=crop', liftCapacity: 1800, transmission: 'Synchromesh (8F+2R)', popular: true, description: 'Massey Ferguson 241 DI Maha Shakti — trusted by generations of Indian farmers. Excellent fuel efficiency and low maintenance costs.' },
  { id: 'nh-3032', brand: 'New Holland', model: '3032 TX Smart', hp: 32, cc: 2200, cylinder: 3, drive: '2WD', pto: 28, priceFrom: 508000, priceTo: 560000, fuelTank: 50, weight: 1700, image: 'https://images.unsplash.com/photo-1587049352846-4a222e784d38?w=800&h=600&fit=crop', liftCapacity: 1500, transmission: 'Constant Mesh (8F+2R)', description: 'New Holland 3032 TX Smart — an affordable entry-point for small and marginal farmers. Light, fuel-efficient, easy to maintain.' },
  { id: 'kub-mu45', brand: 'Kubota', model: 'MU4501 2WD', hp: 45, cc: 2434, cylinder: 4, drive: '2WD', pto: 38, priceFrom: 710000, priceTo: 750000, fuelTank: 55, weight: 2000, image: 'https://images.unsplash.com/photo-1625246333195-78d9c38ad449?w=800&h=600&fit=crop', liftCapacity: 1800, transmission: 'Synchromesh (8F+2R)', description: 'Kubota MU4501 — Japanese precision engineering for Indian farms. Excellent for horticulture, vegetable farming, and orchard work.' },
  { id: 'pow-439', brand: 'Powertrac', model: 'Euro 439', hp: 42, cc: 2339, cylinder: 3, drive: '2WD', pto: 36, priceFrom: 590000, priceTo: 630000, fuelTank: 58, weight: 1850, image: 'https://images.unsplash.com/photo-1540979388789-6cee28a1cdc9?w=800&h=600&fit=crop', liftCapacity: 1700, transmission: 'Constant Mesh (8F+2R)', description: 'Powertrac Euro 439 is the most affordable 42 HP option from ESCORTS with proven fuel efficiency and strong after-sales network.' },
  { id: 'mah-jivo225', brand: 'Mahindra', model: 'JIVO 225 DI 4WD', hp: 20, cc: 1008, cylinder: 2, drive: '4WD', pto: 15, priceFrom: 345000, priceTo: 390000, fuelTank: 28, weight: 975, image: 'https://images.unsplash.com/photo-1558618666-fcd25c85cd64?w=800&h=600&fit=crop', liftCapacity: 800, transmission: 'Constant Mesh (6F+2R)', description: 'Mahindra JIVO 225 DI 4WD — compact mini tractor perfect for small farms, orchards, vineyards and poly-house operations.' },
  { id: 'vst-270', brand: 'VST', model: 'MT 270 Agrimaster', hp: 27, cc: 1306, cylinder: 3, drive: '2WD', pto: 22, priceFrom: 390000, priceTo: 430000, fuelTank: 32, weight: 1150, image: 'https://images.unsplash.com/photo-1517022812141-23620dba5c23?w=800&h=600&fit=crop', liftCapacity: 1000, transmission: 'Constant Mesh (6F+2R)', description: 'VST MT 270 Agrimaster — well-suited for small and medium farmers who need a reliable, low-cost option for field preparation.' },
  { id: 'jd-6120', brand: 'John Deere', model: '6120 B 4WD', hp: 120, cc: 4500, cylinder: 4, drive: '4WD', pto: 100, priceFrom: 2200000, priceTo: 2500000, fuelTank: 180, weight: 4800, image: 'https://images.unsplash.com/photo-1483664852095-d6cc6870702d?w=800&h=600&fit=crop', liftCapacity: 4500, transmission: 'PowerQuad (20F+20R)', description: 'John Deere 6120 B 4WD — heavy-duty 120 HP tractor for large commercial farms and contract farming operations.' },
];

function lakh(n: number) { return `₹${(n / 100000).toFixed(2)} L`; }
function fmt(n: number) { return `₹${n.toLocaleString('en-IN')}`; }

function SpecRow({ label, value }: { label: string; value: string | number }) {
  return (
    <div className="flex justify-between py-2 border-b border-gray-100 last:border-0">
      <span className="text-sm text-gray-500">{label}</span>
      <span className="text-sm font-semibold text-gray-900">{value}</span>
    </div>
  );
}

export default function EquipmentDetailPage() {
  const params = useParams();
  const id = params?.id as string;
  const [localItem, setLocalItem] = useState<LocalListing | null>(null);

  useEffect(() => {
    const l = getListing(id);
    if (l && l.type === 'equipment') setLocalItem(l);
  }, [id]);

  const staticItem = STATIC_EQUIPMENT.find((e) => e.id === id);

  /* ── local listing detail ── */
  if (localItem) {
    const whatsapp = encodeURIComponent(
      `नमस्ते! मुझे आपका ${localItem.name} (${fmt(localItem.price)}) खरीदना है। KisaanMela पर देखा — क्या यह अभी उपलब्ध है?`
    );
    return (
      <div className="min-h-screen bg-gray-50">
        <div className="mx-auto max-w-4xl px-4 py-8 sm:px-6">
          <Link href="/marketplace/equipment" className="text-sm text-green-700 hover:underline">← Back to Equipment</Link>
          <div className="mt-4 rounded-2xl overflow-hidden border border-gray-200 bg-white shadow-sm">
            <div className="relative h-72 bg-gray-100">
              {localItem.images[0] ? (
                /* eslint-disable-next-line @next/next/no-img-element */
                <img src={localItem.images[0]} alt={localItem.name} className="h-full w-full object-cover" />
              ) : (
                <div className="flex h-full items-center justify-center text-6xl opacity-30">🚜</div>
              )}
              <span className={`absolute left-3 top-3 rounded-full px-3 py-1 text-xs font-bold ${localItem.condition === 'new' ? 'bg-green-600 text-white' : 'bg-amber-500 text-white'}`}>
                {localItem.condition === 'new' ? 'New' : 'Used'}
              </span>
            </div>
            <div className="p-6 space-y-4">
              <h1 className="text-2xl font-extrabold text-gray-900">{localItem.name}</h1>
              <p className="text-3xl font-bold text-green-800">{fmt(localItem.price)}</p>
              <p className="text-gray-600">{localItem.description}</p>
              <div className="grid gap-2 sm:grid-cols-2">
                {localItem.equipmentType && <SpecRow label="Type" value={localItem.equipmentType} />}
                {localItem.brand && <SpecRow label="Brand" value={localItem.brand} />}
                {localItem.model && <SpecRow label="Model" value={localItem.model} />}
                {localItem.year && <SpecRow label="Year" value={localItem.year} />}
                {localItem.hp && <SpecRow label="Engine HP" value={`${localItem.hp} HP`} />}
                <SpecRow label="Condition" value={localItem.condition} />
                <SpecRow label="Location" value={localItem.location} />
              </div>
              <div className="flex gap-3 pt-2">
                <a href={`https://wa.me/91${localItem.sellerPhone}?text=${whatsapp}`} target="_blank" rel="noopener noreferrer"
                  className="flex-1 rounded-xl bg-[#25D366] py-3 text-center font-bold text-white hover:bg-[#1ebe5d] transition">
                  💬 WhatsApp Seller
                </a>
                <Link href={`/marketplace/my-listings`}
                  className="rounded-xl border border-green-700 px-5 py-3 text-sm font-semibold text-green-800 hover:bg-green-50">
                  My Listings
                </Link>
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  }

  /* ── static catalogue detail ── */
  if (staticItem) {
    const whatsapp = encodeURIComponent(
      `नमस्ते! मुझे ${staticItem.brand} ${staticItem.model} (${lakh(staticItem.priceFrom)}) के बारे में जानकारी चाहिए। KisaanMela पर देखा।`
    );
    return (
      <div className="min-h-screen bg-gray-50">
        <div className="mx-auto max-w-5xl px-4 py-8 sm:px-6 space-y-6">
          <div className="flex items-center gap-2 text-sm text-gray-500">
            <Link href="/marketplace/equipment" className="text-green-700 hover:underline">Equipment</Link>
            <span>/</span><span>{staticItem.brand}</span><span>/</span><span>{staticItem.model}</span>
          </div>

          <div className="grid gap-6 lg:grid-cols-5">
            {/* Image + gallery */}
            <div className="lg:col-span-3">
              <div className="relative overflow-hidden rounded-2xl bg-gray-100">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={staticItem.image} alt={`${staticItem.brand} ${staticItem.model}`}
                  className="w-full object-cover aspect-[4/3]"
                  onError={(e) => { (e.currentTarget as HTMLImageElement).style.display = 'none'; }} />
                {staticItem.popular && (
                  <span className="absolute left-3 top-3 rounded-full bg-amber-500 px-3 py-1 text-xs font-bold text-white">🔥 Popular</span>
                )}
              </div>
            </div>

            {/* Info panel */}
            <div className="lg:col-span-2 space-y-4">
              <div>
                <p className="text-sm font-bold uppercase text-green-700">{staticItem.brand}</p>
                <h1 className="text-2xl font-extrabold text-gray-900 mt-0.5">{staticItem.model}</h1>
                <div className="mt-2 flex gap-3 text-sm text-gray-500">
                  <span>⚡ {staticItem.hp} HP</span>
                  <span>· {staticItem.drive}</span>
                  <span>· {staticItem.cylinder} cyl</span>
                </div>
              </div>

              <div>
                <p className="text-3xl font-bold text-green-800">{lakh(staticItem.priceFrom)}</p>
                <p className="text-sm text-gray-400">to {lakh(staticItem.priceTo)} ex-showroom</p>
              </div>

              <p className="text-gray-600 text-sm leading-relaxed">{staticItem.description}</p>

              <div className="flex flex-col gap-2">
                <a href={`https://wa.me/919999778321?text=${whatsapp}`} target="_blank" rel="noopener noreferrer"
                  className="block rounded-xl bg-[#25D366] py-3 text-center font-bold text-white hover:bg-[#1ebe5d] transition">
                  💬 WhatsApp for Price
                </a>
                <Link href={`/marketplace/equipment/emi-calculator?price=${staticItem.priceFrom}`}
                  className="block rounded-xl border border-green-700 py-3 text-center text-sm font-semibold text-green-800 hover:bg-green-50 transition">
                  📐 Calculate EMI
                </Link>
                <Link href={`/marketplace/equipment/compare?a=${staticItem.id}`}
                  className="block rounded-xl border border-gray-300 py-3 text-center text-sm font-semibold text-gray-700 hover:bg-gray-50 transition">
                  ⚖️ Compare with another
                </Link>
              </div>
            </div>
          </div>

          {/* Full specs table */}
          <div className="rounded-2xl border border-gray-200 bg-white overflow-hidden">
            <div className="px-6 py-4 border-b border-gray-100 font-bold text-gray-900">Full Specifications</div>
            <div className="grid gap-0 sm:grid-cols-2 divide-y sm:divide-y-0 sm:divide-x divide-gray-100">
              <div className="p-6 space-y-0 divide-y divide-gray-100">
                <SpecRow label="Engine HP" value={`${staticItem.hp} HP`} />
                <SpecRow label="Engine CC" value={`${staticItem.cc} cc`} />
                <SpecRow label="Cylinders" value={staticItem.cylinder} />
                <SpecRow label="Drive" value={staticItem.drive} />
                <SpecRow label="PTO Power" value={`${staticItem.pto} HP`} />
              </div>
              <div className="p-6 space-y-0 divide-y divide-gray-100">
                <SpecRow label="Lift Capacity" value={`${staticItem.liftCapacity} kg`} />
                <SpecRow label="Fuel Tank" value={`${staticItem.fuelTank} L`} />
                <SpecRow label="Weight" value={`${staticItem.weight} kg`} />
                <SpecRow label="Transmission" value={staticItem.transmission} />
                <SpecRow label="Price Range" value={`${lakh(staticItem.priceFrom)} – ${lakh(staticItem.priceTo)}`} />
              </div>
            </div>
          </div>

          {/* Inline price banner (like Animall) */}
          <div className="flex items-center justify-between rounded-xl bg-amber-50 border border-amber-200 px-5 py-3">
            <span className="text-sm text-amber-800">Know the fair market price for this tractor in your area</span>
            <Link href="/marketplace/equipment/emi-calculator" className="text-sm font-bold text-amber-700 hover:underline whitespace-nowrap">
              Price + EMI →
            </Link>
          </div>

          {/* Back + sell CTA */}
          <div className="flex flex-wrap gap-3">
            <Link href="/marketplace/equipment" className="text-sm font-medium text-green-700 hover:underline">← All equipment</Link>
            <Link href="/marketplace/equipment/sell" className="ml-auto rounded-xl bg-green-600 px-5 py-2 text-sm font-bold text-white hover:bg-green-700">
              + List your equipment
            </Link>
          </div>
        </div>
      </div>
    );
  }

  /* ── 404 fallback ── */
  return (
    <div className="min-h-screen bg-gray-50 flex items-center justify-center">
      <div className="text-center space-y-4">
        <span className="text-6xl">🚜</span>
        <h1 className="text-2xl font-bold text-gray-900">Equipment not found</h1>
        <p className="text-gray-500">This listing may have been removed or the link is incorrect.</p>
        <div className="flex flex-wrap justify-center gap-3">
          <Link href="/marketplace/equipment" className="rounded-xl bg-green-600 px-6 py-2 text-sm font-bold text-white hover:bg-green-700">
            Browse equipment
          </Link>
          <Link href="/marketplace/equipment/sell" className="rounded-xl border border-green-700 px-6 py-2 text-sm font-semibold text-green-800 hover:bg-green-50">
            List your equipment
          </Link>
        </div>
      </div>
    </div>
  );
}
