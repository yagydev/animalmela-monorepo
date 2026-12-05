'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { parseLivestockSpec } from '@/lib/livestock/livestockSpecifications';
import { LivestockAnimalCard, PashuGyanChat, type LivestockListingCard } from '@/components/marketplace/livestock';

type Listing = {
  _id: string;
  name: string;
  description: string;
  price: number;
  images: string[];
  location: string;
  specifications?: unknown;
  viewsCount?: number;
  sellerId: {
    _id: string;
    name: string;
    phone: string;
    location: string;
    /** Average of real buyer reviews; null when nobody has rated the seller yet. */
    rating: number | null;
    ratingCount: number;
    verifiedSeller?: boolean;
  };
};

type Review = { rating: number; comment: string; buyerName: string; createdAt: string };

const REPORT_REASONS: { value: string; label: string }[] = [
  { value: 'fraud', label: 'Looks like a scam / asks for advance payment' },
  { value: 'wrong_info', label: 'Wrong details (breed, age, milk yield, photos)' },
  { value: 'animal_welfare', label: 'Animal welfare concern' },
  { value: 'already_sold', label: 'Already sold' },
  { value: 'duplicate', label: 'Duplicate listing' },
  { value: 'other', label: 'Something else' },
];

function Stars({ value }: { value: number }) {
  const full = Math.round(value);
  return (
    <span aria-label={`${value} out of 5 stars`} className="text-amber-500">
      {'★'.repeat(full)}
      <span className="text-gray-300">{'★'.repeat(5 - full)}</span>
    </span>
  );
}

function money(n: number) {
  return `₹${Number(n).toLocaleString('en-IN')}`;
}

export default function LivestockDetailPage() {
  const params = useParams();
  const id = params?.id as string;
  const [data, setData] = useState<{ listing: Listing; relatedListings: LivestockListingCard[]; reviews?: Review[] } | null>(
    null
  );
  const [reportOpen, setReportOpen] = useState(false);
  const [reportReason, setReportReason] = useState('');
  const [reportDetails, setReportDetails] = useState('');
  const [reportMsg, setReportMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [reporting, setReporting] = useState(false);
  const [insight, setInsight] = useState<{ label: string; tone: string } | null>(null);
  const [loading, setLoading] = useState(true);
  const [imgIdx, setImgIdx] = useState(0);
  const [leadName, setLeadName] = useState('');
  const [leadPhone, setLeadPhone] = useState('');
  const [leadMsg, setLeadMsg] = useState('');
  const [leadBuyWithin, setLeadBuyWithin] = useState<'15d' | '30d' | 'later'>('30d');
  const [leadOk, setLeadOk] = useState<string | null>(null);
  const [leadErr, setLeadErr] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);

  // Hydrate saved state from localStorage after mount
  useEffect(() => {
    if (!id) return;
    try {
      const list = JSON.parse(localStorage.getItem('livestock_saved') || '[]');
      setSaved(Array.isArray(list) && list.includes(id));
    } catch { /* ignore */ }
  }, [id]);

  const toggleSave = () => {
    try {
      const existing: string[] = JSON.parse(localStorage.getItem('livestock_saved') || '[]');
      const next = saved
        ? existing.filter((x) => x !== id)
        : [...existing, id];
      localStorage.setItem('livestock_saved', JSON.stringify(next));
      setSaved(!saved);
    } catch { /* ignore */ }
  };

  const load = useCallback(async () => {
    if (!id) return;
    setLoading(true);
    try {
      const res = await fetch(`/api/marketplace/livestock/${id}`);
      const j = await res.json();
      if (j.success && j.data?.listing) {
        setData(j.data);
        const L = j.data.listing;
        const spec = parseLivestockSpec(L.specifications);
        const ir = await fetch(
          `/api/marketplace/livestock/insights?price=${encodeURIComponent(String(L.price))}&breed=${encodeURIComponent(spec.breed || '')}&animalType=${encodeURIComponent(String(spec.animalType || ''))}`
        );
        const ij = await ir.json();
        if (ij.success && ij.data?.insightLabel) {
          setInsight({ label: ij.data.insightLabel, tone: ij.data.insightTone || 'neutral' });
        }
      } else {
        setData(null);
      }
    } catch {
      setData(null);
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    load();
  }, [load]);

  const submitLead = async () => {
    setLeadErr(null);
    setLeadOk(null);
    if (!leadName.trim() || !leadPhone.trim()) {
      setLeadErr('Name and phone are required.');
      return;
    }
    setSaving(true);
    try {
      // Session cookies are sent automatically on same-origin requests.
      const res = await fetch('/api/marketplace/livestock/leads', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          listingId: id,
          buyerName: leadName.trim(),
          buyerPhone: leadPhone.trim(),
          buyerMessage: leadMsg.trim() || undefined,
          buyWithin: leadBuyWithin,
          source: 'web'
        })
      });
      const j = await res.json();
      if (j.success) {
        setLeadOk(j.message || 'Interest sent.');
        setLeadMsg('');
      } else {
        setLeadErr(j.error || 'Failed to send');
      }
    } catch {
      setLeadErr('Failed to send');
    } finally {
      setSaving(false);
    }
  };

  const submitReport = async () => {
    setReportMsg(null);
    if (!reportReason) {
      setReportMsg({ ok: false, text: 'Choose a reason.' });
      return;
    }
    setReporting(true);
    try {
      const res = await fetch(`/api/marketplace/livestock/${id}/report`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ reason: reportReason, details: reportDetails.trim() || undefined }),
      });
      if (res.status === 401) {
        setReportMsg({ ok: false, text: 'Please log in to report a listing.' });
        return;
      }
      const j = await res.json();
      if (j.success) {
        setReportMsg({ ok: true, text: j.message || 'Thanks — our team will review this listing.' });
        setReportDetails('');
      } else {
        setReportMsg({ ok: false, text: j.error || 'Could not send the report.' });
      }
    } catch {
      setReportMsg({ ok: false, text: 'Could not send the report.' });
    } finally {
      setReporting(false);
    }
  };

  if (loading) {
    return (
      <div className="mx-auto max-w-4xl animate-pulse px-4 py-10">
        <div className="h-64 rounded-2xl bg-gray-200" />
        <div className="mt-6 h-8 w-2/3 rounded bg-gray-200" />
      </div>
    );
  }

  if (!data) {
    return (
      <div className="mx-auto max-w-4xl px-4 py-16 text-center">
        <h1 className="text-xl font-bold text-gray-900">Listing not found</h1>
        <Link href="/marketplace/livestock" className="mt-4 inline-block text-green-800 underline">
          Back to livestock marketplace
        </Link>
      </div>
    );
  }

  const L = data.listing;
  const spec = parseLivestockSpec(L.specifications);
  const images = L.images?.length ? L.images : ['/images/placeholder.jpg'];
  // Seller phone is never exposed to the browser — buyers contact via the structured lead form below

  return (
    <div className="mx-auto max-w-4xl px-4 py-6 sm:py-10">
      <Link href="/marketplace/livestock" className="text-sm font-medium text-green-800 hover:underline">
        ← All livestock
      </Link>

      <div className="mt-4 overflow-hidden rounded-2xl border border-gray-200 bg-white shadow-sm">
        <div className="relative aspect-[16/10] bg-gray-100">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={images[imgIdx]} alt="" className="h-full w-full object-cover" />
          {images.length > 1 && (
            <div className="absolute bottom-3 left-0 right-0 flex justify-center gap-1">
              {images.map((_, i) => (
                <button
                  key={i}
                  type="button"
                  onClick={() => setImgIdx(i)}
                  className={`h-2 w-2 rounded-full ${i === imgIdx ? 'bg-white' : 'bg-white/50'}`}
                  aria-label={`Image ${i + 1}`}
                />
              ))}
            </div>
          )}
        </div>
        <div className="p-5 sm:p-8">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              {spec.animalType && (
                <p className="text-sm font-medium uppercase text-green-800">{String(spec.animalType)}</p>
              )}
              <h1 className="text-2xl font-bold text-gray-900">{L.name}</h1>
              <p className="mt-2 text-3xl font-bold text-green-800">{money(L.price)}</p>
              {spec.negotiable && <p className="text-sm text-gray-600">Price negotiable</p>}
            </div>
            <div className="text-right text-sm text-gray-500">
              <p>📍 {L.location}</p>
              {(L.viewsCount ?? 0) > 0 && (
                <p className="mt-1">
                  {L.viewsCount} view{L.viewsCount === 1 ? '' : 's'}
                </p>
              )}
            </div>
          </div>

          {insight && (
            <div
              className={`mt-4 rounded-xl border px-4 py-3 text-sm ${
                insight.tone === 'good'
                  ? 'border-green-200 bg-green-50 text-green-900'
                  : insight.tone === 'high'
                    ? 'border-amber-200 bg-amber-50 text-amber-900'
                    : 'border-gray-200 bg-gray-50 text-gray-800'
              }`}
            >
              <strong>Price check:</strong> {insight.label}
            </div>
          )}

          <div className="mt-8 grid gap-6 sm:grid-cols-2">
            <section>
              <h2 className="font-semibold text-gray-900">Animal details</h2>
              <ul className="mt-2 space-y-1 text-sm text-gray-700">
                {spec.breed && <li>Breed: {spec.breed}</li>}
                {spec.ageYears != null && <li>Age: {spec.ageYears} years</li>}
                {spec.ageMonths != null && spec.ageYears == null && <li>Age: {spec.ageMonths} months</li>}
                {spec.milkYieldPerDay != null && <li>Milk yield: ~{spec.milkYieldPerDay} L/day</li>}
                {spec.lactationStatus && <li>Lactation: {spec.lactationStatus}</li>}
                {spec.pregnant === true && <li>Currently pregnant</li>}
                {spec.healthSummary && <li>Health: {spec.healthSummary}</li>}
                {spec.vaccinationSummary && <li>Vaccination: {spec.vaccinationSummary}</li>}
                {spec.sellerType && <li>Seller type: {spec.sellerType}</li>}
              </ul>
            </section>
            <section className="rounded-xl border border-gray-100 bg-gray-50 p-4">
              <h2 className="font-semibold text-gray-900">Seller</h2>
              <p className="mt-2 font-medium text-gray-800">{L.sellerId.name}</p>
              <p className="text-sm text-gray-600">
                {L.sellerId.rating != null && L.sellerId.ratingCount > 0 ? (
                  <>
                    <Stars value={L.sellerId.rating} /> {L.sellerId.rating.toFixed(1)} ({L.sellerId.ratingCount} buyer
                    {L.sellerId.ratingCount === 1 ? '' : 's'})
                  </>
                ) : (
                  <span className="text-gray-500">No ratings yet</span>
                )}
                {' · '}
                {L.sellerId.location}
              </p>
              {L.sellerId.verifiedSeller && (
                <span
                  className="mt-2 inline-block rounded-full bg-green-600 px-2 py-0.5 text-xs font-semibold text-white"
                  title="Details and photos checked by the KisaanMela team"
                >
                  ✓ Verified by KisaanMela
                </span>
              )}
              <div className="mt-4 flex flex-col gap-2 sm:flex-row">
                <a
                  href="#enquiry"
                  className="inline-flex justify-center rounded-xl bg-green-600 px-4 py-3 text-center text-sm font-bold text-white hover:bg-green-700"
                >
                  Contact seller
                </a>
                <button
                  type="button"
                  onClick={toggleSave}
                  title={saved ? 'Remove from saved' : 'Save animal'}
                  className={`inline-flex items-center justify-center gap-1 rounded-xl border-2 px-4 py-3 text-sm font-semibold transition ${
                    saved
                      ? 'border-rose-400 bg-rose-50 text-rose-700'
                      : 'border-gray-300 text-gray-700 hover:border-rose-300 hover:bg-rose-50 hover:text-rose-600'
                  }`}
                >
                  {saved ? '♥ Saved' : '♡ Save'}
                </button>
              </div>
            </section>
          </div>

          {spec.videoUrl && (
            <section className="mt-8">
              <h2 className="font-semibold text-gray-900">Video</h2>
              <a
                href={spec.videoUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="mt-2 inline-block text-green-800 underline"
              >
                Open video link
              </a>
            </section>
          )}

          {data.reviews && data.reviews.length > 0 && (
            <section className="mt-8">
              <h2 className="font-semibold text-gray-900">What buyers say about {L.sellerId.name}</h2>
              <p className="text-xs text-gray-500">Only buyers who enquired and heard back from the seller can rate.</p>
              <ul className="mt-3 space-y-3">
                {data.reviews.map((r, i) => (
                  <li key={i} className="rounded-lg border border-gray-100 bg-white p-3 text-sm">
                    <div className="flex items-center justify-between">
                      <Stars value={r.rating} />
                      <span className="text-xs text-gray-500">
                        {r.buyerName} · {new Date(r.createdAt).toLocaleDateString('en-IN')}
                      </span>
                    </div>
                    {r.comment && <p className="mt-1 text-gray-700">{r.comment}</p>}
                  </li>
                ))}
              </ul>
            </section>
          )}

          <section id="enquiry" className="mt-8 rounded-xl border border-dashed border-green-200 bg-green-50/50 p-5">
            <h2 className="font-semibold text-gray-900">Interested?</h2>
            <p className="mt-1 text-sm text-gray-600">Send a lead to the seller (stored in KisaanMela).</p>
            <div className="mt-4 grid gap-3 sm:grid-cols-2">
              <input
                value={leadName}
                onChange={(e) => setLeadName(e.target.value)}
                placeholder="Your name"
                className="rounded-lg border px-3 py-2 text-sm"
              />
              <input
                value={leadPhone}
                onChange={(e) => setLeadPhone(e.target.value)}
                placeholder="Mobile"
                className="rounded-lg border px-3 py-2 text-sm"
              />
            </div>
            <textarea
              value={leadMsg}
              onChange={(e) => setLeadMsg(e.target.value)}
              placeholder="Optional message"
              rows={2}
              className="mt-3 w-full rounded-lg border px-3 py-2 text-sm"
            />
            <div className="mt-3">
              <label className="text-sm font-medium text-gray-700">Planning to buy within</label>
              <select
                value={leadBuyWithin}
                onChange={(e) => setLeadBuyWithin(e.target.value as '15d' | '30d' | 'later')}
                className="mt-1 w-full rounded-lg border px-3 py-2 text-sm focus:border-green-500 focus:outline-none sm:w-auto"
              >
                <option value="15d">15 days</option>
                <option value="30d">30 days</option>
                <option value="later">Later / Just browsing</option>
              </select>
            </div>
            {leadErr && <p className="mt-2 text-sm text-red-600">{leadErr}</p>}
            {leadOk && <p className="mt-2 text-sm text-green-700">{leadOk}</p>}
            <button
              type="button"
              disabled={saving}
              onClick={submitLead}
              className="mt-4 rounded-xl bg-gray-900 px-6 py-3 text-sm font-semibold text-white disabled:opacity-50"
            >
              {saving ? 'Sending…' : "I'm interested"}
            </button>
          </section>

          <section className="mt-10">
            <h2 className="text-lg font-semibold text-gray-900">Similar nearby</h2>
            <div className="mt-4 grid gap-4 sm:grid-cols-2">
              {data.relatedListings?.map((item) => (
                <LivestockAnimalCard key={item._id} item={item} />
              ))}
            </div>
          </section>

          <p className="mt-8 whitespace-pre-wrap text-sm text-gray-700">{L.description}</p>

          <section className="mt-8 border-t border-gray-100 pt-4 text-sm">
            {!reportOpen ? (
              <button
                type="button"
                onClick={() => setReportOpen(true)}
                className="text-gray-500 underline hover:text-red-700"
              >
                ⚑ Report this listing
              </button>
            ) : (
              <div className="rounded-xl border border-red-100 bg-red-50/40 p-4">
                <h2 className="font-semibold text-gray-900">Report this listing</h2>
                <p className="mt-1 text-xs text-gray-600">
                  Reports are private. Never pay an advance before seeing the animal.
                </p>
                <div className="mt-3 space-y-2">
                  {REPORT_REASONS.map((r) => (
                    <label key={r.value} className="flex items-center gap-2">
                      <input
                        type="radio"
                        name="report-reason"
                        value={r.value}
                        checked={reportReason === r.value}
                        onChange={() => setReportReason(r.value)}
                      />
                      <span>{r.label}</span>
                    </label>
                  ))}
                </div>
                <textarea
                  value={reportDetails}
                  onChange={(e) => setReportDetails(e.target.value)}
                  maxLength={1000}
                  rows={2}
                  placeholder="Details (optional)"
                  className="mt-3 w-full rounded-lg border px-3 py-2"
                />
                {reportMsg && (
                  <p className={`mt-2 ${reportMsg.ok ? 'text-green-700' : 'text-red-600'}`}>
                    {reportMsg.text}{' '}
                    {!reportMsg.ok && reportMsg.text.startsWith('Please log in') && (
                      <Link href={`/login?redirect=/marketplace/livestock/${id}`} className="underline">
                        Log in
                      </Link>
                    )}
                  </p>
                )}
                <div className="mt-3 flex gap-2">
                  <button
                    type="button"
                    disabled={reporting || reportMsg?.ok}
                    onClick={submitReport}
                    className="rounded-lg bg-red-600 px-4 py-2 font-semibold text-white disabled:opacity-50"
                  >
                    {reporting ? 'Sending…' : 'Send report'}
                  </button>
                  <button type="button" onClick={() => setReportOpen(false)} className="rounded-lg border px-4 py-2">
                    Close
                  </button>
                </div>
              </div>
            )}
          </section>
        </div>
      </div>

      <PashuGyanChat
        listingContext={[
          spec.animalType && `Animal: ${String(spec.animalType)}`,
          spec.breed && `Breed: ${spec.breed}`,
          `Price: ₹${L.price.toLocaleString('en-IN')}`,
          spec.milkYieldPerDay != null && `Milk yield: ${spec.milkYieldPerDay} L/day`,
          spec.ageYears != null && `Age: ${spec.ageYears} years`,
          L.location && `Location: ${L.location}`
        ].filter(Boolean).join(', ')}
      />
    </div>
  );
}
