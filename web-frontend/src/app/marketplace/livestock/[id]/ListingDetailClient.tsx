'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';
import { ChatWindow } from '@/components/marketplace/ChatWindow';

export type SpecData = Record<string, unknown>;

type Review = { rating: number; comment?: string; buyerName: string; createdAt: string };

const REPORT_REASONS = [
  { value: 'fraud', label: 'Looks like a scam / asks for advance payment' },
  { value: 'wrong_info', label: 'Wrong description, price or photos' },
  { value: 'animal_welfare', label: 'Animal welfare concern' },
  { value: 'already_sold', label: 'Already sold' },
  { value: 'duplicate', label: 'Duplicate listing' },
  { value: 'other', label: 'Something else' },
];

function Stars({ value }: { value: number }) {
  const full = Math.round(value);
  return (
    <span aria-label={`${value} out of 5 stars`} className="text-amber-500">
      {'★'.repeat(full)}<span className="text-gray-300">{'★'.repeat(5 - full)}</span>
    </span>
  );
}

/* ── Image gallery ──────────────────────────────────────────── */
export function ImageGallery({ images }: { images: string[] }) {
  const [idx, setIdx] = useState(0);
  const list = images.length ? images : ['/images/placeholder.jpg'];
  return (
    <div className="relative aspect-[16/10] bg-gray-100">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={list[idx]} alt="" className="h-full w-full object-cover" />
      {list.length > 1 && (
        <div className="absolute bottom-3 left-0 right-0 flex justify-center gap-1">
          {list.map((_, i) => (
            <button key={i} type="button" onClick={() => setIdx(i)}
              className={`h-2 w-2 rounded-full ${i === idx ? 'bg-white' : 'bg-white/50'}`}
              aria-label={`Image ${i + 1}`} />
          ))}
        </div>
      )}
    </div>
  );
}

/* ── Save button ────────────────────────────────────────────── */
export function SaveButton({ id }: { id: string }) {
  const [saved, setSaved] = useState(false);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    fetch(`/api/marketplace/livestock/${id}/save`)
      .then((r) => r.ok ? r.json() : null)
      .then((j) => { if (j) setSaved(!!j.saved); })
      .catch(() => {/* unauthenticated — stay unsaved */});
  }, [id]);

  const toggle = async () => {
    setLoading(true);
    try {
      const res = await fetch(`/api/marketplace/livestock/${id}/save`, { method: 'POST' });
      if (res.ok) {
        const j = await res.json();
        setSaved(!!j.saved);
      } else if (res.status === 401) {
        window.location.href = '/auth/login';
      }
    } catch { /* ignore */ }
    setLoading(false);
  };

  return (
    <button type="button" onClick={toggle} disabled={loading}
      className={`inline-flex items-center justify-center gap-1 rounded-xl border-2 px-4 py-3 text-sm font-semibold transition disabled:opacity-60 ${
        saved ? 'border-rose-400 bg-rose-50 text-rose-700' : 'border-gray-300 text-gray-700 hover:border-rose-300 hover:bg-rose-50 hover:text-rose-600'
      }`}>
      {saved ? '♥ Saved' : '♡ Save'}
    </button>
  );
}

/* ── Lead / enquiry form ────────────────────────────────────── */
export function LeadForm({ listingId }: { listingId: string }) {
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [msg, setMsg] = useState('');
  const [within, setWithin] = useState<'15d' | '30d' | 'later'>('30d');
  const [ok, setOk] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const submit = async () => {
    setErr(null); setOk(null);
    if (!name.trim() || !phone.trim()) { setErr('Name and phone are required.'); return; }
    setSaving(true);
    try {
      const res = await fetch('/api/marketplace/livestock/leads', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ listingId, buyerName: name.trim(), buyerPhone: phone.trim(), buyerMessage: msg.trim() || undefined, buyWithin: within, source: 'web' }),
      });
      const j = await res.json();
      if (j.success) { setOk(j.message || 'Interest sent! Seller will contact you.'); setMsg(''); }
      else setErr(j.error || 'Failed to send');
    } catch { setErr('Failed to send'); }
    finally { setSaving(false); }
  };

  if (ok) return (
    <div className="rounded-xl bg-green-50 border border-green-200 p-5 text-center">
      <p className="text-2xl mb-2">✅</p>
      <p className="font-semibold text-green-800">{ok}</p>
      <p className="text-xs text-gray-500 mt-1">Seller ko aapka number share kiya gaya hai.</p>
    </div>
  );

  return (
    <section id="enquiry" className="rounded-xl border border-dashed border-green-200 bg-green-50/50 p-5">
      <h2 className="font-semibold text-gray-900">Interested? Contact Seller</h2>
      <p className="mt-1 text-sm text-gray-600">Apni details bhejo — seller seedha aapse contact karega.</p>
      <div className="mt-4 grid gap-3 sm:grid-cols-2">
        <input value={name} onChange={(e) => setName(e.target.value)} placeholder="Aapka naam" className="rounded-lg border px-3 py-2 text-sm focus:border-green-500 focus:outline-none" />
        <input value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="Mobile number" maxLength={10} className="rounded-lg border px-3 py-2 text-sm focus:border-green-500 focus:outline-none" />
      </div>
      <textarea value={msg} onChange={(e) => setMsg(e.target.value)} placeholder="Message (optional)" rows={2} className="mt-3 w-full rounded-lg border px-3 py-2 text-sm focus:border-green-500 focus:outline-none" />
      <div className="mt-3">
        <label className="text-sm font-medium text-gray-700">Kab tak khareedna hai?</label>
        <select value={within} onChange={(e) => setWithin(e.target.value as '15d' | '30d' | 'later')} className="mt-1 w-full rounded-lg border px-3 py-2 text-sm sm:w-auto focus:border-green-500 focus:outline-none">
          <option value="15d">15 dinon mein</option>
          <option value="30d">30 dinon mein</option>
          <option value="later">Baad mein / Sirf dekh raha hoon</option>
        </select>
      </div>
      {err && <p className="mt-2 text-sm text-red-600">{err}</p>}
      <button type="button" disabled={saving} onClick={submit}
        className="mt-4 rounded-xl bg-green-600 px-6 py-3 text-sm font-bold text-white hover:bg-green-700 disabled:opacity-50 transition">
        {saving ? 'Bhej raha hoon…' : '📞 Seller se milao'}
      </button>
    </section>
  );
}

/* ── Report section ─────────────────────────────────────────── */
export function ReportSection({ listingId, category = 'livestock' }: { listingId: string; category?: string }) {
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState('');
  const [details, setDetails] = useState('');
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [sending, setSending] = useState(false);

  const submit = async () => {
    setMsg(null);
    if (!reason) { setMsg({ ok: false, text: 'Ek reason choose karo.' }); return; }
    setSending(true);
    try {
      const res = await fetch(`/api/marketplace/${category}/${listingId}/report`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ reason, details: details.trim() || undefined }),
      });
      if (res.status === 401) { setMsg({ ok: false, text: 'Please log in to report a listing.' }); return; }
      const j = await res.json();
      setMsg({ ok: j.success, text: j.success ? 'Thanks — hamare team review karegi.' : (j.error || 'Could not send.') });
    } catch { setMsg({ ok: false, text: 'Could not send.' }); }
    finally { setSending(false); }
  };

  if (!open) return (
    <button type="button" onClick={() => setOpen(true)} className="text-sm text-gray-500 underline hover:text-red-700">
      ⚑ Report this listing
    </button>
  );

  return (
    <div className="rounded-xl border border-red-100 bg-red-50/40 p-4">
      <h2 className="font-semibold text-gray-900">Report this listing</h2>
      <p className="mt-1 text-xs text-gray-600">Reports are private. Inspect the item before paying.</p>
      <div className="mt-3 space-y-2">
        {REPORT_REASONS.filter(r => category === 'livestock' || r.value !== 'animal_welfare').map((r) => (
          <label key={r.value} className="flex items-center gap-2 text-sm cursor-pointer">
            <input type="radio" name="report-reason" value={r.value} checked={reason === r.value} onChange={() => setReason(r.value)} />
            {r.label}
          </label>
        ))}
      </div>
      <textarea value={details} onChange={(e) => setDetails(e.target.value)} maxLength={1000} rows={2} placeholder="Details (optional)" className="mt-3 w-full rounded-lg border px-3 py-2 text-sm" />
      {msg && <p className={`mt-2 text-sm ${msg.ok ? 'text-green-700' : 'text-red-600'}`}>{msg.text}</p>}
      <div className="mt-3 flex gap-2">
        <button type="button" disabled={sending || msg?.ok === true} onClick={submit}
          className="rounded-lg bg-red-600 px-4 py-2 text-sm font-semibold text-white disabled:opacity-50">
          {sending ? 'Bhej raha hoon…' : 'Send report'}
        </button>
        <button type="button" onClick={() => setOpen(false)} className="rounded-lg border px-4 py-2 text-sm">Close</button>
      </div>
    </div>
  );
}

/* ── Chat with Seller ───────────────────────────────────────── */
interface ChatButtonProps {
  listingId: string;
  listingTitle: string;
  sellerName: string;
}

export function ChatButton({ listingId, listingTitle, sellerName }: ChatButtonProps) {
  const [open, setOpen] = useState(false);
  const [userId, setUserId] = useState<string | null>(null);
  const [userName, setUserName] = useState('');
  const [authChecked, setAuthChecked] = useState(false);

  useEffect(() => {
    // Read user from localStorage (set by AuthProvider on login)
    try {
      const raw = localStorage.getItem('user') || sessionStorage.getItem('user');
      if (raw) {
        const u = JSON.parse(raw);
        if (u?.id || u?._id) {
          setUserId(u.id || u._id);
          setUserName(u.name || 'You');
        }
      }
    } catch { /* ignore */ }
    setAuthChecked(true);
  }, []);

  // Auto-open if ?chat=open in URL
  useEffect(() => {
    if (typeof window !== 'undefined' && window.location.search.includes('chat=open') && userId) {
      setOpen(true);
    }
  }, [userId]);

  if (!authChecked) return null;

  if (!userId) {
    return (
      <Link href={`/login?next=${encodeURIComponent(typeof window !== 'undefined' ? window.location.pathname : '')}`}
        className="inline-flex items-center gap-2 rounded-xl border-2 border-blue-300 bg-blue-50 px-4 py-3 text-sm font-semibold text-blue-700 hover:bg-blue-100 transition">
        💬 Chat with Seller
      </Link>
    );
  }

  const conversationId = `${listingId}_${userId}`;

  return (
    <>
      <button type="button" onClick={() => setOpen((o) => !o)}
        className="inline-flex items-center gap-2 rounded-xl border-2 border-blue-300 bg-blue-50 px-4 py-3 text-sm font-semibold text-blue-700 hover:bg-blue-100 transition">
        💬 Chat with Seller
      </button>
      {open && (
        <ChatWindow
          conversationId={conversationId}
          myUserId={userId}
          myName={userName}
          sellerName={sellerName}
          listingTitle={listingTitle}
          onClose={() => setOpen(false)}
        />
      )}
    </>
  );
}

/* ── Leave a review ─────────────────────────────────────────── */
export function ReviewForm({ sellerId, listingId }: { sellerId: string; listingId: string }) {
  const [rating, setRating] = useState(0);
  const [hover, setHover] = useState(0);
  const [comment, setComment] = useState('');
  const [state, setState] = useState<'idle' | 'sending' | 'done' | 'error'>('idle');
  const [errMsg, setErrMsg] = useState('');

  const submit = async () => {
    if (rating === 0) return;
    setState('sending');
    try {
      const res = await fetch(`/api/marketplace/livestock/seller/${sellerId}/reviews`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ listingId, rating, comment: comment.trim() || undefined }),
      });
      const j = await res.json();
      if (j.success) { setState('done'); }
      else { setErrMsg(j.error || 'Could not submit review.'); setState('error'); }
    } catch { setState('error'); setErrMsg('Network error. Please try again.'); }
  };

  if (state === 'done') {
    return (
      <div className="rounded-xl border border-green-200 bg-green-50 p-4 text-sm text-green-800">
        ✅ Review submitted — thank you!
      </div>
    );
  }

  return (
    <div className="rounded-xl border border-amber-200 bg-amber-50 p-4">
      <h3 className="font-semibold text-gray-900 text-sm">Leave a review for this seller</h3>
      <p className="mt-0.5 text-xs text-gray-500">Only buyers who contacted the seller can rate. One review per seller.</p>
      <div className="mt-3 flex gap-1">
        {[1, 2, 3, 4, 5].map((s) => (
          <button
            key={s}
            type="button"
            onClick={() => setRating(s)}
            onMouseEnter={() => setHover(s)}
            onMouseLeave={() => setHover(0)}
            className="text-2xl leading-none focus:outline-none"
            aria-label={`${s} star`}
          >
            <span className={(hover || rating) >= s ? 'text-amber-500' : 'text-gray-300'}>★</span>
          </button>
        ))}
      </div>
      <textarea
        className="mt-3 w-full rounded-lg border border-amber-200 bg-white px-3 py-2 text-sm text-gray-800 placeholder-gray-400 focus:border-amber-400 focus:outline-none resize-none"
        rows={3}
        placeholder="Tell other buyers about this seller (optional)…"
        value={comment}
        onChange={(e) => setComment(e.target.value)}
        maxLength={1000}
      />
      {state === 'error' && <p className="mt-1 text-xs text-red-600">{errMsg}</p>}
      <button
        type="button"
        disabled={rating === 0 || state === 'sending'}
        onClick={submit}
        className="mt-2 inline-flex items-center gap-2 rounded-xl bg-amber-500 px-4 py-2 text-sm font-bold text-white hover:bg-amber-600 disabled:opacity-50"
      >
        {state === 'sending' ? 'Submitting…' : '⭐ Submit review'}
      </button>
    </div>
  );
}

/* ── Reviews list (static render, no interaction needed) ─────── */
export function ReviewsList({ reviews, sellerName }: { reviews: Review[]; sellerName: string }) {
  if (!reviews.length) return null;
  return (
    <section className="mt-8">
      <h2 className="font-semibold text-gray-900">What buyers say about {sellerName}</h2>
      <p className="text-xs text-gray-500">Only buyers who enquired and heard back from the seller can rate.</p>
      <ul className="mt-3 space-y-3">
        {reviews.map((r, i) => (
          <li key={i} className="rounded-lg border border-gray-100 bg-white p-3 text-sm">
            <div className="flex items-center justify-between">
              <Stars value={r.rating} />
              <span className="text-xs text-gray-500">{r.buyerName} · {new Date(r.createdAt).toLocaleDateString('en-IN')}</span>
            </div>
            {r.comment && <p className="mt-1 text-gray-700">{r.comment}</p>}
          </li>
        ))}
      </ul>
    </section>
  );
}
