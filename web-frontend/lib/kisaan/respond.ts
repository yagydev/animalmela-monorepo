import { answer, type Answer } from '../assistant';
import { cropKeys, crops, regions, states } from '../crops';
import { benchmark, getPrices, indiaDay, mspSource, source } from '../mandi';
import { SCHEME_GUIDES, isGuideStale } from '../schemes/schemeGuides';
import { type Language, translator, priceWords, localCalendar, cropLabel } from './language';
import { findPlaces, outlook } from './weather';
import { passages, evidence } from './guides';

export type Reply = Answer & { provider?: string; extraSource?: string };
const services: Record<string, [string, string, string]> = {
  rentals: ['मशीन किराया', 'ਮਸ਼ੀਨ ਕਿਰਾਇਆ', 'ਮਸ਼ੀਨ, ਥਾਂ ਅਤੇ ਤਾਰੀਖ ਚੁਣ ਕੇ ਕੁੱਲ ਕਿਰਾਇਆ ਪੁੱਛੋ।'],
  buyers: ['खरीदार', 'ਖਰੀਦਦਾਰ', 'ਫ਼ਸਲ ਅਤੇ ਥਾਂ ਨਾਲ ਖਰੀਦਦਾਰ ਲੱਭੋ ਜਾਂ ਆਪਣੀ ਲੋੜ ਦਰਜ ਕਰੋ।'],
  events: ['कृषि मेले', 'ਖੇਤੀ ਮੇਲੇ', 'ਜਾਣ ਤੋਂ ਪਹਿਲਾਂ ਤਾਰੀਖਾਂ ਅਤੇ ਪ੍ਰਬੰਧਕ ਦੀ ਪੁਸ਼ਟੀ ਕਰੋ।'],
  schemes: ['योजनाएँ', 'ਯੋਜਨਾਵਾਂ', 'ਆਪਣੀ ਭੂਮਿਕਾ ਅਤੇ ਲੋੜ ਅਨੁਸਾਰ ਯੋਜਨਾਵਾਂ ਵੇਖੋ।'],
  calendar: ['फसल कैलेंडर', 'ਫ਼ਸਲ ਕੈਲੰਡਰ', 'ਸੂਬਾ, ਮਹੀਨਾ ਅਤੇ ਫ਼ਸਲ ਚੁਣੋ।'],
  livestock: ['पशु गाइड', 'ਪਸ਼ੂ ਗਾਈਡ', 'ਖਰੀਦਣ ਤੋਂ ਪਹਿਲਾਂ ਪਸ਼ੂ ਦੀ ਜਾਂਚ ਅਤੇ ਵਿਕਰੇਤਾ ਦੀ ਪੁਸ਼ਟੀ ਕਰੋ।'],
  expert: [
    'विशेषज्ञ सहायता',
    'ਮਾਹਿਰ ਸਹਾਇਤਾ',
    'ਰੋਗ ਦੀ ਪੁਸ਼ਟੀ ਜਾਂ ਦਵਾਈ ਦੀ ਮਾਤਰਾ ਲਈ ਸਥਾਨਕ ਖੇਤੀ ਮਾਹਿਰ ਜਾਂ ਪਸ਼ੂ ਡਾਕਟਰ ਨਾਲ ਸੰਪਰਕ ਕਰੋ।',
  ],
};
export async function respond(
  intent: string | undefined,
  q: string,
  state: string,
  city: string,
  lang: Language,
  market: boolean,
  rank?: (facts: string[]) => Promise<number[]>,
): Promise<Reply> {
  const t = translator(lang);
  const base = answer(intent, q, state, lang !== 'en');
  const g = SCHEME_GUIDES.find((s) => s.slug === intent && !isGuideStale(s));
  if (g) {
    const facts = passages(g, q, lang);
    const fixed =
      /apply|application|register|document|papers|proof|eligib|qualify|who can|tenant|benefit|amount|दस्तावेज|कागज|कागज़|ਦਸਤਾਵੇਜ਼|ਕਾਗਜ਼/i.test(
        q,
      );
    const corpus = fixed ? facts : evidence(g, lang);
    const order =
      rank && corpus.length > 1 && !/apply|application|register/i.test(q) ? await rank(corpus) : [];
    const indexes = Array.from(new Set(order));
    const selected = !indexes.length
      ? facts
      : fixed
        ? Array.from(new Set([...indexes.map((i) => corpus[i]), ...facts]))
        : indexes.slice(0, 4).map((i) => corpus[i]);
    return {
      ...base,
      text:
        selected.join('\n') +
        (lang === 'en' ? '\nVerify current conditions and exclusions with the official provider.' : ''),
    };
  }
  if (intent === 'vet')
    return {
      matched: true,
      label: t('Veterinary help', 'पशु सहायता', 'ਪਸ਼ੂ ਸਹਾਇਤਾ'),
      href: '/marketplace/livestock/support',
      text: t(
        'Find veterinary services and insurance checklists.',
        'पशु चिकित्सक और बीमा की जानकारी देखें।',
        'ਪਸ਼ੂ ਡਾਕਟਰ ਅਤੇ ਬੀਮਾ ਜਾਣਕਾਰੀ ਵੇਖੋ।',
      ),
    };
  if (intent === 'weather') {
    const label = t('Weather', 'मौसम', 'ਮੌਸਮ');
    if (!city)
      return {
        ...base,
        label,
        text: t(
          'Enter your town in the location field and ask again.',
          'शहर भरकर फिर पूछें।',
          'ਸ਼ਹਿਰ ਭਰ ਕੇ ਮੁੜ ਪੁੱਛੋ।',
        ),
      };
    try {
      const matches = await findPlaces(city);
      const region = regions.find((r) => r === state);
      const place =
        matches.length === 1 ? matches[0] : matches.find((m) => region && m.state === states[region]);
      if (!place) throw Error('Ambiguous location');
      const { slots, provider } = await outlook(place.lat, place.lon);
      const days = Array.from(new Set(slots.map((s) => s.day)));
      const target = /tomorrow|कल|ਕੱਲ/i.test(q)
        ? [indiaDay(Date.now() + 86400000)]
        : /today|आज|ਅੱਜ/i.test(q)
          ? [indiaDay()]
          : days.slice(0, 5);
      const summary = target.flatMap((day) => {
        const group = slots.filter((s) => s.day === day);
        if (!group.length) return [];
        const temps = group.map((s) => s.temp);
        const rain = group.reduce((sum, s) => sum + s.rain, 0);
        return [
          day +
            ' · ' +
            Math.min(...temps) +
            '–' +
            Math.max(...temps) +
            '°C · ' +
            t('Rain', 'वर्षा', 'ਮੀਂਹ') +
            ' ' +
            rain.toFixed(1) +
            ' mm · ' +
            t('Peak wind', 'अधिकतम हवा', 'ਤੇਜ਼ ਹਵਾ') +
            ' ' +
            Math.max(...group.map((s) => s.wind)) +
            ' km/h',
        ];
      });
      if (!summary.length) throw Error('No forecast');
      return {
        ...base,
        label,
        provider,
        text: [
          place.name + ' · ' + (place.state || 'IN'),
          ...summary,
          t(
            'Forecast for available intervals (IST).',
            'उपलब्ध अवधि का पूर्वानुमान (IST)।',
            'ਉਪਲਬਧ ਸਮੇਂ ਦਾ ਪੂਰਵ ਅਨੁਮਾਨ (IST)।',
          ),
        ].join('\n'),
        source:
          provider === 'MET Norway'
            ? 'https://api.met.no/weatherapi/locationforecast/2.0/'
            : 'https://openweathermap.org/api/forecast5',
      };
    } catch {
      return {
        ...base,
        label,
        matched: false,
        text: t(
          'No reliable forecast for that town. Try a nearby city or check IMD.',
          'पूर्वानुमान उपलब्ध नहीं। पास का शहर आज़माएँ या IMD देखें।',
          'ਪੂਰਵ ਅਨੁਮਾਨ ਨਹੀਂ ਮਿਲਿਆ। ਨੇੜਲਾ ਸ਼ਹਿਰ ਜਾਂ IMD ਵੇਖੋ।',
        ),
        source: 'https://mausam.imd.gov.in/',
      };
    }
  }
  const crop = cropKeys.find((k) => k === intent);
  if (intent === 'mandi')
    return {
      ...base,
      label: t('Mandi', 'मंडी', 'ਮੰਡੀ'),
      text: t('Which crop and state?', 'कौन सी फसल और राज्य?', 'ਕਿਹੜੀ ਫ਼ਸਲ ਅਤੇ ਸੂਬਾ?'),
    };
  if (crop) {
    const name = cropLabel(crop, lang);
    if (market || priceWords.test(q)) {
      const commodity = crops[crop][2],
        region = regions.find((k) => k === state);
      const filters: Record<string, string> = { commodity };
      if (region) filters.state = states[region];
      if (city) filters.district = city;
      const today = indiaDay();
      const rows = await getPrices(filters, today);
      const reports =
        rows
          ?.filter((r) =>
            Object.entries(filters).every(
              ([key, value]) => String(r[key as keyof typeof r]).toLowerCase() === value.toLowerCase(),
            ),
          )
          .slice(0, 3) || [];
      const msp = benchmark(commodity);
      const unit = t('quintal', 'क्विंटल', 'ਕੁਇੰਟਲ');
      const lines = reports.map((r) =>
        [
          r.date === today ? t('Today', 'आज', 'ਅੱਜ') : t('Historical', 'पुराना', 'ਪੁਰਾਣਾ'),
          r.date,
          r.market,
          r.state,
          r.variety,
          t('Modal', 'प्रचलित', 'ਪ੍ਰਚਲਿਤ') + ' ₹' + r.modal_price + '/' + unit,
        ].join(' · '),
      );
      if (rows === null)
        lines.push(
          t(
            'Live market feed unavailable.',
            'अभी मंडी डेटा सेवा उपलब्ध नहीं है।',
            'ਮੰਡੀ ਡਾਟਾ ਸੇਵਾ ਉਪਲਬਧ ਨਹੀਂ ਹੈ।',
          ),
        );
      else if (!lines.length)
        lines.push(
          t(
            'No matching market report available.',
            'मिलती मंडी रिपोर्ट उपलब्ध नहीं है।',
            'ਮਿਲਦੀ ਮੰਡੀ ਰਿਪੋਰਟ ਉਪਲਬਧ ਨਹੀਂ ਹੈ।',
          ),
        );
      if (msp)
        lines.push(
          t('Separate support price', 'अलग समर्थन मूल्य', 'ਵੱਖਰਾ ਸਮਰਥਨ ਮੁੱਲ') +
            ' · 2026–27 MSP ₹' +
            msp +
            '/' +
            unit,
        );
      return {
        label: name + ' · ' + t('Mandi', 'मंडी', 'ਮੰਡੀ'),
        text: [name, ...lines].join('\n'),
        href: '/mandi-prices?' + new URLSearchParams(filters),
        source,
        extraSource: msp ? mspSource : undefined,
        matched: reports.length > 0 || !!msp,
      };
    }
    const text = base.matched
      ? localCalendar(base.text.replace(crops[crop][1], name), lang)
      : t(
          'No calendar entry for this state.',
          'इस राज्य की जानकारी उपलब्ध नहीं है।',
          'ਇਸ ਸੂਬੇ ਦਾ ਵੇਰਵਾ ਉਪਲਬਧ ਨਹੀਂ ਹੈ।',
        );
    return { ...base, label: name, text };
  }
  const service = Object.entries(services).find(([key]) => key === intent)?.[1];
  if (service)
    return {
      ...base,
      label: t(base.label, service[0], service[1]),
      text: lang === 'pa' ? service[2] : base.text,
    };
  return {
    ...base,
    label: t('Contact support', 'सहायता', 'ਸਹਾਇਤਾ'),
    text: lang === 'pa' ? 'ਜਾਣਕਾਰੀ ਨਹੀਂ ਮਿਲੀ। ਫ਼ਸਲ, ਯੋਜਨਾ ਜਾਂ ਸੇਵਾ ਦਾ ਨਾਮ ਲਿਖੋ।' : base.text,
  };
}
