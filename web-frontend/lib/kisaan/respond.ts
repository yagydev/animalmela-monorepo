import { telugu } from './telugu';
import { forecastSummary } from './forecastSummary';
import { answer, type Answer } from '../assistant';
import { cropKeys, crops, regions, states } from '../crops';
import { benchmark, getPrices, indiaDay, mspSource, source } from '../mandi';
import { SCHEME_GUIDES, isGuideStale } from '../schemes/schemeGuides';
import { type Language, translator, priceWords, localCalendar, cropLabel, SEVERE_ANIMAL } from './language';
import { findPlaces, outlook } from './weather';
import { passages, evidence } from './guides';

export type Reply = Answer & { provider?: string; extraSource?: string };
const services: Record<string, [string, string, string]> = {
  rentals: ['मशीन किराया', 'ਮਸ਼ੀਨ ਕਿਰਾਇਆ', 'ਮਸ਼ੀਨ, ਥਾਂ ਅਤੇ ਤਾਰੀਖ ਚੁਣ ਕੇ ਕੁੱਲ ਕਿਰਾਇਆ ਪੁੱਛੋ।'],
  support: ['सहायता केंद्र', 'ਸਹਾਇਤਾ ਕੇਂਦਰ', 'ਸਾਈਨ ਇਨ, ਲਿਸਟਿੰਗ, ਭੁਗਤਾਨ, ਰਿਫੰਡ ਅਤੇ ਸ਼ਿਕਾਇਤ ਦੇ ਜਵਾਬ, ਅਤੇ Kisaan Mela ਸਹਾਇਤਾ ਦਾ ਸੰਪਰਕ।'],
  buy: ['मार्केटप्लेस', 'ਮਾਰਕੀਟਪਲੇਸ', 'ਬੀਜ, ਖਾਦ, ਮਸ਼ੀਨਾਂ ਅਤੇ ਪਸ਼ੂਆਂ ਦੀਆਂ ਮਨਜ਼ੂਰ ਲਿਸਟਿੰਗ ਵੇਖੋ। ਪੈਸੇ ਦੇਣ ਤੋਂ ਪਹਿਲਾਂ ਸਮਾਨ ਅਤੇ ਵਿਕਰੇਤਾ ਦੀ ਜਾਂਚ ਕਰੋ।'],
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
  // Hindi and Punjabi start from the Hindi guide text; Telugu starts from the English and is put
  // into Telugu below (scheme and crop guide content itself stays English until it is reviewed).
  const base = answer(intent, q, state, lang === 'hi' || lang === 'pa');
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
        (lang === 'en'
          ? '\nVerify current conditions and exclusions with the official provider.'
          : lang === 'te'
            ? '\nప్రస్తుత షరతులు మరియు మినహాయింపులను అధికారిక సంస్థ వద్ద సరిచూసుకోండి.'
            : ''),
    };
  }
  if (intent === 'vet')
    return {
      matched: true,
      label: t('Veterinary help', 'पशु सहायता', 'ਪਸ਼ੂ ਸਹਾਇਤਾ'),
      href: '/marketplace/livestock/support',
      text: SEVERE_ANIMAL.test(q)
        ? t(
            'These signs need a veterinarian to examine the animal. Contact a local veterinarian or the nearest government veterinary hospital now. Do not give medicines without a veterinarian’s advice.',
            'इन लक्षणों में पशु चिकित्सक को तुरंत पशु की जाँच करनी चाहिए। अभी किसी स्थानीय पशु चिकित्सक या नज़दीकी सरकारी पशु अस्पताल से संपर्क करें। पशु चिकित्सक की सलाह के बिना दवा न दें।',
            'ਇਹਨਾਂ ਲੱਛਣਾਂ ਵਿੱਚ ਪਸ਼ੂ ਡਾਕਟਰ ਨੂੰ ਤੁਰੰਤ ਪਸ਼ੂ ਦੀ ਜਾਂਚ ਕਰਨੀ ਚਾਹੀਦੀ ਹੈ। ਹੁਣੇ ਕਿਸੇ ਸਥਾਨਕ ਪਸ਼ੂ ਡਾਕਟਰ ਜਾਂ ਨੇੜਲੇ ਸਰਕਾਰੀ ਪਸ਼ੂ ਹਸਪਤਾਲ ਨਾਲ ਸੰਪਰਕ ਕਰੋ। ਪਸ਼ੂ ਡਾਕਟਰ ਦੀ ਸਲਾਹ ਤੋਂ ਬਿਨਾਂ ਦਵਾਈ ਨਾ ਦਿਓ।',
          )
        : t(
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
      // Two towns share the name: ask which state instead of guessing (plan EV-032).
      if (!place && matches.length > 1)
        return {
          ...base,
          label,
          matched: false,
          text: t(
            `There is more than one ${city}. Choose its state and ask again.`,
            `${city} नाम की एक से ज़्यादा जगहें हैं। राज्य चुनकर फिर पूछें।`,
            `${city} ਨਾਂ ਦੀਆਂ ਇੱਕ ਤੋਂ ਵੱਧ ਥਾਵਾਂ ਹਨ। ਸੂਬਾ ਚੁਣ ਕੇ ਮੁੜ ਪੁੱਛੋ।`,
            `${city} పేరుతో ఒకటి కంటే ఎక్కువ ప్రదేశాలు ఉన్నాయి. రాష్ట్రాన్ని ఎంచుకుని మళ్ళీ అడగండి.`,
          ),
        };
      if (!place) throw Error('Unknown location');
      const { slots, provider, fetchedAt } = await outlook(place.lat, place.lon);
      const days = Array.from(new Set(slots.map((s) => s.day)));
      const target = /tomorrow|कल|ਕੱਲ|రేపు/i.test(q)
        ? [indiaDay(Date.now() + 86400000)]
        : /today|आज|ਅੱਜ/i.test(q)
          ? [indiaDay()]
          : days.slice(0, 5);
      const summary = target.flatMap((day) => {
        const group = slots.filter((s) => s.day === day);
        if (!group.length) return [];
        return [forecastSummary(place.name, group, lang)];
      });
      if (!summary.length) throw Error('No forecast');
      return {
        ...base,
        label,
        provider,
        text: summary.join('\n\n'),
        // When the forecast was fetched, so answers can say how current it is (plan EV-034).
        checked:
          indiaDay(fetchedAt) +
          ' ' +
          new Date(fetchedAt).toLocaleTimeString('en-GB', {
            timeZone: 'Asia/Kolkata',
            hour: '2-digit',
            minute: '2-digit',
            hour12: false,
          }) +
          ' IST',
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
          // All three published prices, never just one (plan EV-046).
          t('Min', 'न्यूनतम', 'ਘੱਟੋ-ਘੱਟ') + ' ₹' + r.min_price,
          t('Max', 'अधिकतम', 'ਵੱਧ ਤੋਂ ਵੱਧ') + ' ₹' + r.max_price,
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
            'No matching market report available. Try another market or district, or see all mandi prices.',
            'मिलती मंडी रिपोर्ट उपलब्ध नहीं है। दूसरी मंडी या ज़िला आज़माएँ, या सभी मंडी भाव देखें।',
            'ਮਿਲਦੀ ਮੰਡੀ ਰਿਪੋਰਟ ਉਪਲਬਧ ਨਹੀਂ ਹੈ। ਹੋਰ ਮੰਡੀ ਜਾਂ ਜ਼ਿਲ੍ਹਾ ਅਜ਼ਮਾਓ, ਜਾਂ ਸਾਰੇ ਮੰਡੀ ਭਾਅ ਵੇਖੋ।',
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
      label: t(base.label, service[0], service[1], telugu(base.label)),
      text: lang === 'pa' ? service[2] : lang === 'te' ? telugu(base.text) : base.text,
    };
  return {
    ...base,
    label: t('Contact support', 'सहायता', 'ਸਹਾਇਤਾ'),
    text: lang === 'pa' ? 'ਜਾਣਕਾਰੀ ਨਹੀਂ ਮਿਲੀ। ਫ਼ਸਲ, ਯੋਜਨਾ ਜਾਂ ਸੇਵਾ ਦਾ ਨਾਮ ਲਿਖੋ।' : lang === 'te' ? telugu(base.text) : base.text,
  };
}
