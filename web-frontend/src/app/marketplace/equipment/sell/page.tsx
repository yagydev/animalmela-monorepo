'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { saveListing, simulateReview, newId, type LocalListing } from '@/lib/localListings';
import { ImageUploader } from '@/components/marketplace/ImageUploader';

const EQUIPMENT_TYPES = ['Tractor', 'Harvester / Combine', 'Rotavator', 'Cultivator', 'Plough', 'Seed Drill', 'Sprayer', 'Water Pump', 'Generator', 'Other'];
const BRANDS = ['Mahindra', 'Swaraj', 'John Deere', 'Sonalika', 'Eicher', 'Massey Ferguson', 'New Holland', 'Kubota', 'Force', 'Indo Farm', 'Other'];
const STATES = ['Andhra Pradesh', 'Bihar', 'Gujarat', 'Haryana', 'Karnataka', 'Madhya Pradesh', 'Maharashtra', 'Punjab', 'Rajasthan', 'Tamil Nadu', 'Telangana', 'Uttar Pradesh', 'West Bengal', 'Other'];

type FormData = {
  equipmentType: string;
  brand: string;
  model: string;
  year: string;
  condition: 'new' | 'used';
  hp: string;
  price: string;
  description: string;
  location: string;
  state: string;
  sellerName: string;
  sellerPhone: string;
};

const INIT: FormData = {
  equipmentType: '', brand: '', model: '', year: '', condition: 'used',
  hp: '', price: '', description: '', location: '', state: '',
  sellerName: '', sellerPhone: '',
};

export default function EquipmentSellPage() {
  const router = useRouter();
  const [form, setForm] = useState<FormData>(INIT);
  const [images, setImages] = useState<string[]>([]);
  const [errors, setErrors] = useState<Partial<Record<keyof FormData, string>>>({});
  const [submitting, setSubmitting] = useState(false);

  function set(field: keyof FormData, value: string) {
    setForm((f) => ({ ...f, [field]: value }));
    setErrors((e) => ({ ...e, [field]: undefined }));
  }

  function validate(): boolean {
    const e: Partial<Record<keyof FormData, string>> = {};
    if (!form.equipmentType) e.equipmentType = 'Required';
    if (!form.brand) e.brand = 'Required';
    if (!form.model.trim()) e.model = 'Required';
    if (!form.price || isNaN(Number(form.price)) || Number(form.price) <= 0) e.price = 'Enter a valid price';
    if (!form.description.trim() || form.description.trim().length < 20) e.description = 'Min 20 characters';
    if (!form.location.trim()) e.location = 'Required';
    if (!form.state) e.state = 'Required';
    if (!form.sellerName.trim()) e.sellerName = 'Required';
    if (!form.sellerPhone.match(/^[6-9]\d{9}$/)) e.sellerPhone = 'Enter valid 10-digit mobile number';
    setErrors(e);
    return Object.keys(e).length === 0;
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!validate()) return;
    setSubmitting(true);

    const id = newId();
    const listing: LocalListing = {
      id,
      type: 'equipment',
      status: 'pending',
      submittedAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      name: `${form.brand} ${form.model}`,
      description: form.description,
      price: Number(form.price),
      location: form.location,
      state: form.state,
      images,
      sellerName: form.sellerName,
      sellerPhone: form.sellerPhone,
      condition: form.condition,
      equipmentType: form.equipmentType,
      brand: form.brand,
      model: form.model,
      year: form.year ? Number(form.year) : undefined,
      hp: form.hp ? Number(form.hp) : undefined,
    };

    saveListing(listing);
    simulateReview(id);
    router.push('/marketplace/my-listings');
  }

  const F = ({ label, error, children }: { label: string; error?: string; children: React.ReactNode }) => (
    <div>
      <label className="block text-sm font-semibold text-gray-700 mb-1">{label}</label>
      {children}
      {error && <p className="mt-1 text-xs text-red-600">{error}</p>}
    </div>
  );

  const inputCls = (err?: string) =>
    `w-full rounded-xl border ${err ? 'border-red-400' : 'border-gray-200'} px-4 py-3 text-sm focus:border-green-500 focus:outline-none focus:ring-2 focus:ring-green-100`;

  const selectCls = (err?: string) =>
    `w-full rounded-xl border ${err ? 'border-red-400' : 'border-gray-200'} px-4 py-3 text-sm focus:border-green-500 focus:outline-none focus:ring-2 focus:ring-green-100 bg-white`;

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Header */}
      <div className="bg-white border-b border-gray-200">
        <div className="mx-auto max-w-2xl px-4 py-8 sm:px-6">
          <div className="mb-1 flex items-center gap-2 text-sm text-gray-500">
            <Link href="/marketplace/equipment" className="text-green-700 hover:underline">Equipment</Link>
            <span>/</span><span>Post Your Equipment</span>
          </div>
          <h1 className="text-3xl font-extrabold text-gray-900">🚜 List Your Equipment</h1>
          <p className="mt-1 text-sm text-gray-500">Fill in the details below — your listing goes live after a quick review (usually within minutes).</p>

          <div className="mt-4 flex gap-4 text-sm">
            <div className="flex items-center gap-2 rounded-xl bg-green-50 px-3 py-2">
              <span className="text-green-600 font-bold">1,200+</span>
              <span className="text-gray-600">buyers browsing daily</span>
            </div>
            <div className="flex items-center gap-2 rounded-xl bg-green-50 px-3 py-2">
              <span className="text-green-600 font-bold">Free</span>
              <span className="text-gray-600">to list</span>
            </div>
          </div>
        </div>
      </div>

      <div className="mx-auto max-w-2xl px-4 py-8 sm:px-6">
        <form onSubmit={handleSubmit} className="space-y-6">

          {/* Equipment details */}
          <div className="rounded-2xl bg-white border border-gray-200 p-6 space-y-5">
            <h2 className="font-bold text-gray-900 text-lg">Equipment Details</h2>

            <F label="Equipment Type *" error={errors.equipmentType}>
              <select value={form.equipmentType} onChange={(e) => set('equipmentType', e.target.value)} className={selectCls(errors.equipmentType)}>
                <option value="">Select type…</option>
                {EQUIPMENT_TYPES.map((t) => <option key={t} value={t}>{t}</option>)}
              </select>
            </F>

            <div className="grid grid-cols-2 gap-4">
              <F label="Brand *" error={errors.brand}>
                <select value={form.brand} onChange={(e) => set('brand', e.target.value)} className={selectCls(errors.brand)}>
                  <option value="">Select brand…</option>
                  {BRANDS.map((b) => <option key={b} value={b}>{b}</option>)}
                </select>
              </F>
              <F label="Model *" error={errors.model}>
                <input value={form.model} onChange={(e) => set('model', e.target.value)} placeholder="e.g. 475 DI" className={inputCls(errors.model)} />
              </F>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <F label="Year of Manufacture" error={errors.year}>
                <input type="number" value={form.year} onChange={(e) => set('year', e.target.value)} placeholder="e.g. 2019" min={1990} max={new Date().getFullYear()} className={inputCls(errors.year)} />
              </F>
              <F label="HP (Horsepower)" error={errors.hp}>
                <input type="number" value={form.hp} onChange={(e) => set('hp', e.target.value)} placeholder="e.g. 45" min={1} max={500} className={inputCls(errors.hp)} />
              </F>
            </div>

            <F label="Condition *" error={errors.condition}>
              <div className="flex gap-3">
                {(['used', 'new'] as const).map((c) => (
                  <button key={c} type="button" onClick={() => set('condition', c)}
                    className={`flex-1 rounded-xl border-2 py-3 text-sm font-semibold transition ${form.condition === c ? 'border-green-500 bg-green-50 text-green-800' : 'border-gray-200 text-gray-600 hover:border-gray-300'}`}>
                    {c === 'used' ? '🔧 Used / Second-hand' : '✨ New / Unused'}
                  </button>
                ))}
              </div>
            </F>
          </div>

          {/* Pricing */}
          <div className="rounded-2xl bg-white border border-gray-200 p-6 space-y-5">
            <h2 className="font-bold text-gray-900 text-lg">Pricing & Description</h2>

            <F label="Asking Price (₹) *" error={errors.price}>
              <div className="relative">
                <span className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-500 font-bold">₹</span>
                <input type="number" value={form.price} onChange={(e) => set('price', e.target.value)} placeholder="e.g. 450000" min={0} className={`${inputCls(errors.price)} pl-8`} />
              </div>
              {form.price && !errors.price && (
                <p className="mt-1 text-xs text-gray-500">≈ ₹{(Number(form.price) / 100000).toFixed(2)} lakh</p>
              )}
            </F>

            <F label="Description *" error={errors.description}>
              <textarea value={form.description} onChange={(e) => set('description', e.target.value)} rows={4}
                placeholder="Describe the condition, maintenance history, any accessories included, reason for selling…"
                className={`${inputCls(errors.description)} resize-none`} />
              <p className="mt-1 text-xs text-gray-400">{form.description.length} / min 20 characters</p>
            </F>
          </div>

          {/* Photos */}
          <div className="rounded-2xl bg-white border border-gray-200 p-6 space-y-4">
            <h2 className="font-bold text-gray-900 text-lg">Photos</h2>
            <ImageUploader images={images} onChange={setImages} maxImages={8} />
            <p className="text-xs text-gray-400">Upload up to 8 photos. Equipment listings with photos sell 2× faster.</p>
          </div>

          {/* Location */}
          <div className="rounded-2xl bg-white border border-gray-200 p-6 space-y-5">
            <h2 className="font-bold text-gray-900 text-lg">Location</h2>
            <div className="grid grid-cols-2 gap-4">
              <F label="City / Village *" error={errors.location}>
                <input value={form.location} onChange={(e) => set('location', e.target.value)} placeholder="e.g. Ludhiana" className={inputCls(errors.location)} />
              </F>
              <F label="State *" error={errors.state}>
                <select value={form.state} onChange={(e) => set('state', e.target.value)} className={selectCls(errors.state)}>
                  <option value="">Select state…</option>
                  {STATES.map((s) => <option key={s} value={s}>{s}</option>)}
                </select>
              </F>
            </div>
          </div>

          {/* Contact */}
          <div className="rounded-2xl bg-white border border-gray-200 p-6 space-y-5">
            <h2 className="font-bold text-gray-900 text-lg">Your Contact Details</h2>
            <div className="grid grid-cols-2 gap-4">
              <F label="Your Name *" error={errors.sellerName}>
                <input value={form.sellerName} onChange={(e) => set('sellerName', e.target.value)} placeholder="e.g. Ramesh Kumar" className={inputCls(errors.sellerName)} />
              </F>
              <F label="Mobile Number *" error={errors.sellerPhone}>
                <input value={form.sellerPhone} onChange={(e) => set('sellerPhone', e.target.value)} placeholder="10-digit mobile" maxLength={10} className={inputCls(errors.sellerPhone)} />
              </F>
            </div>
            <p className="text-xs text-gray-400">Your number will be shared with verified buyers only after you approve their request.</p>
          </div>

          {/* Submit */}
          <div className="rounded-2xl bg-green-50 border border-green-200 p-5 flex flex-col sm:flex-row items-center gap-4">
            <div className="flex-1 text-sm text-gray-700">
              <p className="font-semibold">📋 What happens next?</p>
              <p className="mt-0.5 text-gray-500">Your listing is submitted for review → goes live in a few minutes → buyers start contacting you.</p>
            </div>
            <button type="submit" disabled={submitting}
              className="w-full sm:w-auto rounded-xl bg-green-600 px-8 py-3 text-sm font-bold text-white hover:bg-green-700 disabled:opacity-60 disabled:cursor-not-allowed transition">
              {submitting ? 'Submitting…' : 'Submit Listing →'}
            </button>
          </div>
        </form>

        <div className="mt-6 text-center">
          <Link href="/marketplace/equipment" className="text-sm text-green-700 hover:underline">← Back to equipment</Link>
        </div>
      </div>
    </div>
  );
}
