'use client';
import Link from 'next/link';
import { useState } from 'react';
import { useTranslation } from '@/lib/useTranslation';
import { dairyBudget, limits, type Budget } from '@/lib/livestock/dairyBudget';

const initial: Budget = { days: '30', salesDays: '30', litres: '', price: '', feed: '', other: '' };
const money = new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR' });
export default function DairyCalculator() {
  const { lng, t } = useTranslation();
  const tr = (en: string, hi: string, pa: string) =>
    lng.startsWith('hi') ? hi : lng.startsWith('pa') ? pa : en;
  const [input, setInput] = useState(initial);
  const result = dairyBudget(input);
  const fields: Record<keyof Budget, string> = {
    days: tr('Days in month', 'महीने के दिन', 'ਮਹੀਨੇ ਦੇ ਦਿਨ'),
    salesDays: tr('Days selling milk', 'दूध बिक्री के दिन', 'ਦੁੱਧ ਵੇਚਣ ਦੇ ਦਿਨ'),
    litres: tr(
      'Litres sold per selling day',
      'बिक्री वाले दिन का दूध (लीटर)',
      'ਵਿਕਰੀ ਵਾਲੇ ਦਿਨ ਦਾ ਦੁੱਧ (ਲੀਟਰ)',
    ),
    price: tr('Price per litre (₹)', 'प्रति लीटर मूल्य (₹)', 'ਪ੍ਰਤੀ ਲੀਟਰ ਮੁੱਲ (₹)'),
    feed: tr('Daily feed cost (₹)', 'रोज़ का चारा खर्च (₹)', 'ਰੋਜ਼ ਦਾ ਚਾਰਾ ਖਰਚ (₹)'),
    other: tr('Other monthly costs (₹)', 'महीने के अन्य खर्च (₹)', 'ਮਹੀਨੇ ਦੇ ਹੋਰ ਖਰਚੇ (₹)'),
  };
  const rows = result
    ? [
        [tr('Milk sold', 'बेचा गया दूध', 'ਵੇਚਿਆ ਦੁੱਧ'), result.litres.toLocaleString('en-IN') + ' L'],
        [tr('Milk revenue', 'दूध की आय', 'ਦੁੱਧ ਦੀ ਆਮਦਨ'), money.format(result.revenue)],
        [
          tr('Feed for the full month', 'पूरे महीने का चारा', 'ਪੂਰੇ ਮਹੀਨੇ ਦਾ ਚਾਰਾ'),
          money.format(result.feed),
        ],
        [tr('Total costs', 'कुल खर्च', 'ਕੁੱਲ ਖਰਚਾ'), money.format(result.costs)],
        [
          tr('Break-even price per litre', 'लागत वसूली मूल्य प्रति लीटर', 'ਲਾਗਤ ਵਸੂਲੀ ਮੁੱਲ ਪ੍ਰਤੀ ਲੀਟਰ'),
          result.breakEven === null ? '—' : money.format(result.breakEven),
        ],
      ]
    : [];
  return (
    <main className="mx-auto max-w-4xl px-4 py-10 text-gray-900">
      <Link className="text-green-800 underline" href="/marketplace/livestock">
        ← {tr('Livestock', 'पशुधन', 'ਪਸ਼ੂ')}
      </Link>
      <h1 className="mt-5 text-3xl font-bold">{t('menu.i.dairy.t')}</h1>
      <p className="mt-2 mb-6">
        {tr(
          'Enter totals for the whole herd. Include labour, veterinary care and utilities in other costs. Enter 0 where applicable.',
          'सभी पशुओं का कुल विवरण भरें। अन्य खर्च में मज़दूरी, इलाज, बिजली और पानी जोड़ें। जहाँ ज़रूरी हो 0 भरें।',
          'ਸਾਰੇ ਪਸ਼ੂਆਂ ਦਾ ਕੁੱਲ ਵੇਰਵਾ ਭਰੋ। ਹੋਰ ਖਰਚਿਆਂ ਵਿੱਚ ਮਜ਼ਦੂਰੀ, ਇਲਾਜ, ਬਿਜਲੀ ਅਤੇ ਪਾਣੀ ਜੋੜੋ। ਜਿੱਥੇ ਲੋੜ ਹੋਵੇ 0 ਭਰੋ।',
        )}
      </p>
      <div className="grid gap-6 md:grid-cols-2">
        <section className="space-y-3">
          {(Object.keys(fields) as (keyof Budget)[]).map((key) => {
            const whole = key === 'days' || key === 'salesDays';
            return (
              <label key={key} className="block font-medium">
                {fields[key]}
                <input
                  required
                  type="number"
                  min={key === 'days' ? 28 : 0}
                  max={key === 'salesDays' ? Number(input.days) : limits[key]}
                  step={whole ? 1 : 0.01}
                  inputMode={whole ? 'numeric' : 'decimal'}
                  value={input[key]}
                  onChange={(e) => setInput({ ...input, [key]: e.target.value })}
                  className="mt-1 block w-full rounded-lg border border-gray-400 p-2 focus:ring-2 focus:ring-green-600"
                />
              </label>
            );
          })}
          <button className="text-green-800 underline" onClick={() => setInput(initial)}>
            {tr('Reset', 'रीसेट करें', 'ਰੀਸੈੱਟ ਕਰੋ')}
          </button>
        </section>
        <section aria-live="polite" className="rounded-2xl bg-green-50 p-6">
          <h2 className="text-xl font-semibold">
            {tr(
              'Estimated monthly profit or loss',
              'अनुमानित मासिक लाभ या हानि',
              'ਅੰਦਾਜ਼ਨ ਮਹੀਨਾਵਾਰ ਲਾਭ ਜਾਂ ਘਾਟਾ',
            )}
          </h2>
          {result ? (
            <>
              <p
                className={
                  'my-4 text-3xl font-bold ' + (result.balance < 0 ? 'text-red-800' : 'text-green-900')
                }
              >
                {money.format(result.balance)}
              </p>
              <dl>
                {rows.map(([name, value]) => (
                  <div
                    key={name}
                    className="flex flex-wrap justify-between gap-2 border-b border-green-200 py-3"
                  >
                    <dt>{name}</dt>
                    <dd className="font-semibold">{value}</dd>
                  </div>
                ))}
              </dl>
              <p className="mt-5 text-sm">
                {tr(
                  'Milk revenue minus entered costs only. Feed is charged every day.',
                  'दूध की आय में से केवल दर्ज खर्च घटाए गए हैं। चारे का खर्च हर दिन जुड़ता है।',
                  'ਦੁੱਧ ਦੀ ਆਮਦਨ ਵਿੱਚੋਂ ਸਿਰਫ਼ ਦਰਜ ਖਰਚੇ ਘਟਾਏ ਹਨ। ਚਾਰੇ ਦਾ ਖਰਚਾ ਹਰ ਦਿਨ ਜੁੜਦਾ ਹੈ।',
                )}
              </p>
            </>
          ) : (
            <p className="my-4">
              {Number(input.salesDays) > Number(input.days)
                ? tr(
                    'Selling days exceed days in month.',
                    'बिक्री के दिन महीने के दिनों से अधिक हैं।',
                    'ਵਿਕਰੀ ਦੇ ਦਿਨ ਮਹੀਨੇ ਦੇ ਦਿਨਾਂ ਤੋਂ ਵੱਧ ਹਨ।',
                  )
                : tr(
                    'Complete all fields with non-negative values. Use 28–31 days and up to two decimal places for amounts.',
                    'सभी मान शून्य या अधिक भरें। महीने में 28–31 दिन और राशि में दो दशमलव तक भरें।',
                    'ਸਾਰੇ ਮੁੱਲ ਸਿਫ਼ਰ ਜਾਂ ਵੱਧ ਭਰੋ। ਮਹੀਨੇ ਵਿੱਚ 28–31 ਦਿਨ ਅਤੇ ਰਕਮ ਵਿੱਚ ਦੋ ਦਸ਼ਮਲਵ ਤੱਕ ਭਰੋ।',
                  )}
            </p>
          )}
          <Link
            className="mt-6 block text-green-800 underline"
            href="/marketplace/livestock/tools/ration"
          >
            {t('menu.i.ration.t')} →
          </Link>
        </section>
      </div>
    </main>
  );
}
