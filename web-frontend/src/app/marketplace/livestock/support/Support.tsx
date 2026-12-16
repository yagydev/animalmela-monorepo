'use client';
import { useState } from 'react';
import Link from 'next/link';
import { useTranslation } from '@/lib/useTranslation';
import { hospitalSearch, tasks } from '@/lib/livestock/support';

export default function Support() {
  const { t, lng } = useTranslation();
  const i = lng.startsWith('hi') ? 1 : lng.startsWith('pa') ? 2 : 0;
  const tr = (...labels: [string, string, string]) => labels[i];
  const [place, setPlace] = useState('');
  const search = hospitalSearch(place);
  const [mode, setMode] = useState<keyof typeof tasks>('buy');
  const [checked, setChecked] = useState<Record<string, boolean>>({});
  const count = tasks[mode].filter((_, n) => checked[mode + n]).length;
  const action =
    'inline-flex items-center rounded-lg bg-green-800 px-4 py-3 font-semibold text-white hover:bg-green-900';
  return (
    <main className="mx-auto max-w-5xl px-4 py-10 text-gray-900">
      <Link className="text-green-800 underline" href="/marketplace/livestock">
        ← {tr('Livestock', 'पशुधन', 'ਪਸ਼ੂ')}
      </Link>
      <h1 className="my-6 text-3xl font-bold">{t('menu.i.vetSupport.t')}</h1>
      <div className="grid gap-5 md:grid-cols-2">
        <section className="rounded-2xl bg-green-50 p-6">
          <h2 className="text-xl font-bold">
            {tr('Veterinary help', 'पशु चिकित्सा सहायता', 'ਪਸ਼ੂ ਡਾਕਟਰੀ ਸਹਾਇਤਾ')}
          </h2>
          <p className="my-4">
            {tr(
              'For urgent care, contact a local veterinarian now. Mobile veterinary service on 1962 varies by area. If unavailable, call the nearest veterinary hospital.',
              'तुरंत मदद के लिए स्थानीय पशु चिकित्सक से संपर्क करें। 1962 सेवा हर जगह उपलब्ध नहीं है। संपर्क न हो तो पास के पशु अस्पताल को फ़ोन करें।',
              'ਤੁਰੰਤ ਮਦਦ ਲਈ ਸਥਾਨਕ ਪਸ਼ੂ ਡਾਕਟਰ ਨਾਲ ਸੰਪਰਕ ਕਰੋ। 1962 ਸੇਵਾ ਹਰ ਥਾਂ ਨਹੀਂ ਮਿਲਦੀ। ਸੰਪਰਕ ਨਾ ਹੋਵੇ ਤਾਂ ਨੇੜਲੇ ਪਸ਼ੂ ਹਸਪਤਾਲ ਨੂੰ ਫ਼ੋਨ ਕਰੋ।',
            )}
          </p>
          <a className={action} href="tel:1962">
            {tr('Call 1962', '1962 पर कॉल करें', '1962 ਤੇ ਕਾਲ ਕਰੋ')}
          </a>
          <a
            className="ml-3 inline-block py-3 text-sm underline"
            href="https://megahvt.gov.in/notification/1962_AnimalInDistress.pdf"
          >
            {tr('Official notice', 'सरकारी सूचना', 'ਸਰਕਾਰੀ ਸੂਚਨਾ')} (PDF)
          </a>
          <hr className="my-5 border-green-200" />
          <label className="block font-semibold">
            {tr(
              'Village and district or PIN code',
              'गाँव और जिला या पिन कोड',
              'ਪਿੰਡ ਅਤੇ ਜ਼ਿਲ੍ਹਾ ਜਾਂ ਪਿੰਨ ਕੋਡ',
            )}
            <input
              className="my-3 block w-full rounded-lg border border-gray-400 p-3 font-normal"
              maxLength={80}
              value={place}
              onChange={(e) => setPlace(e.target.value)}
            />
          </label>
          <a
            className={action + ' aria-disabled:opacity-50'}
            aria-disabled={!search}
            href={search || undefined}
            target="_blank"
            rel="noopener noreferrer"
          >
            {tr(
              'Find hospitals on Google Maps',
              'Google Maps पर अस्पताल खोजें',
              'Google Maps ਉੱਤੇ ਹਸਪਤਾਲ ਲੱਭੋ',
            )}{' '}
            ↗
          </a>
          <p className="mt-3 text-sm">
            {tr(
              'Opening Maps shares the entered area with Google. Call to confirm hours and livestock services.',
              'Maps खोलने पर क्षेत्र Google से साझा होगा। समय और सेवाएँ फोन पर जाँचें।',
              'Maps ਖੋਲ੍ਹਣ ਤੇ ਇਲਾਕਾ Google ਨਾਲ ਸਾਂਝਾ ਹੋਵੇਗਾ। ਸਮਾਂ ਅਤੇ ਸੇਵਾਵਾਂ ਫ਼ੋਨ ਤੇ ਪੁੱਛੋ।',
            )}
          </p>
        </section>
        <section className="rounded-2xl border border-green-200 p-6">
          <h2 className="text-xl font-bold">{tr('Livestock insurance', 'पशुधन बीमा', 'ਪਸ਼ੂ ਬੀਮਾ')}</h2>
          <p className="my-3 text-sm">
            {tr(
              'Your policy sets the rules. Checking boxes here does not submit a claim. Progress clears on reload.',
              'आपकी पॉलिसी की शर्तें लागू हैं। यहाँ चयन से दावा दर्ज नहीं होगा। पेज फिर खोलने पर चयन मिट जाएगा।',
              'ਤੁਹਾਡੀ ਪਾਲਿਸੀ ਦੀਆਂ ਸ਼ਰਤਾਂ ਲਾਗੂ ਹਨ। ਇੱਥੇ ਚੋਣ ਨਾਲ ਦਾਅਵਾ ਦਰਜ ਨਹੀਂ ਹੁੰਦਾ। ਪੰਨਾ ਮੁੜ ਖੋਲ੍ਹਣ ਤੇ ਚੋਣ ਮਿਟ ਜਾਵੇਗੀ।',
            )}
          </p>
          <div className="flex flex-wrap gap-2">
            {(['buy', 'claim'] as const).map((key) => (
              <button
                key={key}
                aria-pressed={mode === key}
                onClick={() => setMode(key)}
                className="rounded-full border border-green-800 px-4 py-2 aria-pressed:bg-green-800 aria-pressed:text-white"
              >
                {key === 'buy'
                  ? tr('Before buying', 'बीमा लेने से पहले', 'ਬੀਮਾ ਲੈਣ ਤੋਂ ਪਹਿਲਾਂ')
                  : tr('Making a claim', 'दावा करना', 'ਦਾਅਵਾ ਕਰਨਾ')}
              </button>
            ))}
          </div>
          {tasks[mode].map((row, n) => {
            const id = mode + n;
            return (
              <label key={id} className="flex gap-3 border-b py-4">
                <input
                  type="checkbox"
                  className="mt-1 h-5 w-5 shrink-0 accent-green-800"
                  checked={!!checked[id]}
                  onChange={(e) => setChecked({ ...checked, [id]: e.target.checked })}
                />
                {row[i]}
              </label>
            );
          })}
          <div className="my-4 flex justify-between">
            <span aria-live="polite">
              {count} / {tasks[mode].length}
            </span>
            <button className="underline" onClick={() => setChecked({})}>
              {tr('Reset both lists', 'दोनों सूचियाँ रीसेट करें', 'ਦੋਵੇਂ ਸੂਚੀਆਂ ਰੀਸੈੱਟ ਕਰੋ')}
            </button>
          </div>
          <a
            className="block text-green-800 underline"
            href="https://www.uiic.co.in/web/sites/default/files/Policy-Document/Rural%20%26%20Social%20-%20Cattle%20Insurance_0.pdf"
          >
            {tr('Example cattle policy', 'पशु बीमा का उदाहरण', 'ਪਸ਼ੂ ਬੀਮਾ ਉਦਾਹਰਨ')} · UIIC (PDF)
          </a>
          <a
            className="mt-3 block text-green-800 underline"
            href="https://bimabharosa.irdai.gov.in/Home/CallCenter"
          >
            {tr('Insurance complaints', 'बीमा शिकायतें', 'ਬੀਮਾ ਸ਼ਿਕਾਇਤਾਂ')} · IRDAI Bima Bharosa ↗
          </a>
        </section>
      </div>
    </main>
  );
}
