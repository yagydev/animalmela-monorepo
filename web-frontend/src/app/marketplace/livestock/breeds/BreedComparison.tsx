'use client';
import { useState } from 'react';
import Link from 'next/link';
import { useTranslation } from '@/lib/useTranslation';
import { breedGuides, listingsFor } from '@/lib/livestock/breedGuides';

export default function BreedComparison() {
  const { t, lng } = useTranslation();
  const i = lng.startsWith('hi') ? 1 : lng.startsWith('pa') ? 2 : 0;
  const tr = (...labels: [string, string, string]) => labels[i];
  const [selected, setSelected] = useState<string[]>([]);
  const full = selected.length === 2;
  return (
    <main className="mx-auto max-w-5xl px-4 py-10 text-gray-900">
      <Link href="/marketplace/livestock" className="text-green-800 underline">
        ← {tr('Livestock', 'पशुधन', 'ਪਸ਼ੂ')}
      </Link>
      <h1 className="mt-4 text-3xl font-bold">{t('menu.i.breedGuides.t')}</h1>
      <p className="mt-3">
        {tr(
          'Appearance alone cannot verify ancestry or milk yield. Listings can include crosses. Check records and arrange an independent veterinary inspection before buying.',
          'रंग और आकार से नस्ल या दूध की पुष्टि नहीं होती। सूची में संकर भी हो सकते हैं। खरीदने से पहले रिकॉर्ड देखें और स्वतंत्र पशु चिकित्सक से जाँच करवाएँ।',
          'ਦਿੱਖ ਤੋਂ ਨਸਲ ਜਾਂ ਦੁੱਧ ਦੀ ਪੁਸ਼ਟੀ ਨਹੀਂ ਹੁੰਦੀ। ਸੂਚੀ ਵਿੱਚ ਕਰਾਸ ਵੀ ਹੋ ਸਕਦੇ ਹਨ। ਖਰੀਦਣ ਤੋਂ ਪਹਿਲਾਂ ਰਿਕਾਰਡ ਵੇਖੋ ਅਤੇ ਸੁਤੰਤਰ ਪਸ਼ੂ ਡਾਕਟਰ ਤੋਂ ਜਾਂਚ ਕਰਵਾਓ।',
        )}
      </p>
      <fieldset className="my-6">
        <legend className="font-semibold">
          {tr('Select two breeds to compare', 'तुलना के लिए दो नस्लें चुनें', 'ਤੁਲਨਾ ਲਈ ਦੋ ਨਸਲਾਂ ਚੁਣੋ')}
        </legend>
        <div className="mt-2 flex flex-wrap gap-2">
          {breedGuides.map((b) => {
            const active = selected.includes(b.id);
            return (
              <button
                key={b.id}
                aria-pressed={active}
                disabled={full && !active}
                className="rounded-full border border-green-800 px-4 py-2 text-green-900 aria-pressed:bg-green-800 aria-pressed:text-white disabled:opacity-40"
                onClick={() =>
                  setSelected(active ? selected.filter((id) => id !== b.id) : [...selected, b.id])
                }
              >
                {b.name[i]}
              </button>
            );
          })}
          {!!selected.length && (
            <button className="p-2 underline" onClick={() => setSelected([])}>
              {tr('Clear', 'हटाएँ', 'ਹਟਾਓ')}
            </button>
          )}
        </div>
      </fieldset>
      <div aria-live="polite" className="grid gap-4 sm:grid-cols-2">
        {breedGuides
          .filter((b) => !full || selected.includes(b.id))
          .map((b) => (
            <article key={b.id} className="flex flex-col rounded-2xl border border-green-200 p-5">
              <span className="text-sm text-green-800">
                {b.animal === 'buffalo' ? tr('Buffalo', 'भैंस', 'ਮੱਝ') : tr('Cow', 'गाय', 'ਗਾਂ')}
              </span>
              <h2 className="text-xl font-bold">{b.name[i]}</h2>
              <p className="my-2">{b.traits[i]}</p>
              <a className="mb-4 text-sm text-green-800 underline" href={b.source}>
                {b.source.includes('nddb.coop') ? 'NDDB (PDF)' : 'Oklahoma State University'} ↗
              </a>
              <div className="mb-4 flex-1 rounded-xl bg-green-50 p-4">
                <strong>{tr('Ask the seller', 'विक्रेता से पूछें', 'ਵੇਚਣ ਵਾਲੇ ਨੂੰ ਪੁੱਛੋ')}</strong>
                <p>{b.question[i]}</p>
              </div>
              <Link href={listingsFor(b)} className="font-semibold text-green-800">
                {tr('View listings', 'सूची देखें', 'ਸੂਚੀ ਵੇਖੋ')} · {b.name[i]} →
              </Link>
            </article>
          ))}
      </div>
      <div className="mt-6 flex flex-wrap gap-6 text-green-800 underline">
        <Link href="/marketplace/livestock/support">{t('menu.i.vetSupport.t')}</Link>
        <Link href="/marketplace/livestock/guide">{t('menu.i.guide.t')}</Link>
        <Link href="/marketplace/livestock/tools/dairy">{t('menu.i.dairy.t')}</Link>
      </div>
    </main>
  );
}
