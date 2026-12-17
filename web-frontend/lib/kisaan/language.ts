import { cropKeys, crops, regions, states, type Region, type Crop, months } from '../crops';
import { localIntent } from '../assistant';
import { SCHEME_GUIDES } from '../schemes/schemeGuides';
export type Language = 'en' | 'hi' | 'pa';
export const translator = (lang: Language) => (en: string, hi: string, pa: string) =>
  ({ en, hi, pa })[lang];
const localStates: Record<Region, [string, string]> = {
  PB: ['पंजाब', 'ਪੰਜਾਬ'],
  HR: ['हरियाणा', 'ਹਰਿਆਣਾ'],
  UP: ['उत्तर प्रदेश', 'ਉੱਤਰ ਪ੍ਰਦੇਸ਼'],
  MP: ['मध्य प्रदेश', 'ਮੱਧ ਪ੍ਰਦੇਸ਼'],
  RJ: ['राजस्थान', 'ਰਾਜਸਥਾਨ'],
};
const punjabi: Record<Crop, string> = {
  wheat: 'ਕਣਕ',
  rice: 'ਝੋਨਾ',
  maize: 'ਮੱਕੀ',
  mustard: 'ਸਰ੍ਹੋਂ',
  soybean: 'ਸੋਇਆਬੀਨ',
  gram: 'ਛੋਲੇ',
  lentil: 'ਮਸਰ',
  cotton: 'ਕਪਾਹ',
  sugarcane: 'ਗੰਨਾ',
  potato: 'ਆਲੂ',
};
export const stateLabel = (k: Region, l: Language) => translator(l)(states[k], ...localStates[k]);
export const cropLabel = (k: Crop, l: Language) => translator(l)(crops[k][0], crops[k][1], punjabi[k]);
export const priceWords =
  /\b(prices?|mandi|msp|rates?|bhaav|bhav)\b|भाव|कीमत|मंडी|दाम|ਮੰਡੀ|ਭਾਅ|ਕੀਮਤ|ਰੇਟ/i;
const aliases: [RegExp, string][] = [
  [
    /ਖਾਦ ਦੀ ਖੁਰਾਕ|ਰੋਗ|ਬਿਮਾਰ|ਕੀਟਨਾਸ਼ਕ|ਦਵਾਈ|spray|fungicide|herbicide|dosage|रोग|छिड़काव|कीटनाशक|ਪੀਲੇ|yellow leaves|पत्ते पीले/i,
    'expert',
  ],
  [
    /umbrella|forecast|weather|^ain\s+(tomorrow|today)\b|\brain\b|mausam|छाता|मौसम|बारिश|ਮੌਸਮ|ਮੀਂਹ|ਛਤਰੀ|ਬਾਰਿਸ਼|temperature|गर्मी/i,
    'weather',
  ],
  [/crop insurance|fasal bima|फसल बीमा|ਫਸਲ ਬੀਮਾ|ਫ਼ਸਲ ਬੀਮਾ/i, 'pmfby'],
  [/ਕਿਸਾਨ ਸਨਮਾਨ|ਪੀਐਮ ਕਿਸਾਨ|किसान सम्मान|पीएम किसान/, 'pm-kisan'],
  [/ਕ੍ਰੈਡਿਟ ਕਾਰਡ|किसान क्रेडिट|kisan credit/i, 'kcc'],
  [/solar pump|ਸੋਲਰ ਪੰਪ|सोलर पंप/i, 'pm-kusum'],
  [/soil test|soil health|मिट्टी|ਮਿੱਟੀ/i, 'soil-health-card'],
  [/micro irrigation|drip irrigation|सिंचाई|ਸਿੰਚਾਈ/i, 'pmksy'],
  [/organic farming|जैविक खेती|ਜੈਵਿਕ ਖੇਤੀ/i, 'pkvy'],
  [/machinery subsidy|मशीन सब्सिडी|ਮਸ਼ੀਨ ਸਬਸਿਡੀ/i, 'mechanisation'],
  [/food processing|खाद्य प्रसंस्करण|ਫੂਡ ਪ੍ਰੋਸੈਸਿੰਗ/i, 'pmfme'],
  [/ਪਸ਼ੂ ਬੀਮਾ|पशु बीमा|veterinar|livestock insurance/i, 'vet'],
  [/ਕਿਰਾਏ|ਕਿਰਾਇਆ|ਟਰੈਕਟਰ|tractor rental/i, 'rentals'],
  [/ਖਰੀਦਦਾਰ|ਵੇਚ/, 'buyers'],
  [/ਮੇਲਾ|ਮੇਲੇ/, 'events'],
  [/ਗਾਂ|ਮੱਝ|ਪਸ਼ੂ/, 'livestock'],
  [/ਯੋਜਨਾ|ਸਬਸਿਡੀ/, 'schemes'],
  [/paddy|ਚੌਲ/i, 'rice'],
  [/chickpea|chana/i, 'gram'],
  [/masur/i, 'lentil'],
  [/gehun|गेहूं/i, 'wheat'],
];
export function mentionedCrop(q: string) {
  return (
    cropKeys.find(
      (k) =>
        new RegExp('\\b' + k + '\\b', 'i').test(q) || q.includes(crops[k][1]) || q.includes(punjabi[k]),
    ) ||
    (/गेहूं|gehun/i.test(q)
      ? 'wheat'
      : /paddy|ਚੌਲ/i.test(q)
        ? 'rice'
        : /chickpea|chana/i.test(q)
          ? 'gram'
          : undefined)
  );
}
export function topic(q: string, previous?: string) {
  const local = localIntent(q);
  if (local === 'expert') return local;
  const explicit = aliases.find(([pattern]) => pattern.test(q))?.[1];
  if (explicit) return explicit;
  const crop = mentionedCrop(q);
  if (crop && (!local || ['calendar', 'mandi', ...cropKeys].includes(local))) return crop;
  if (
    previous &&
    cropKeys.some((k) => k === previous) &&
    (!local || local === 'calendar' || local === 'mandi') &&
    (priceWords.test(q) || /sow|harvest|कटाई|बुवाई|ਬਿਜਾਈ|ਵਾਢੀ/i.test(q) || regionIn(q))
  )
    return previous;
  if (local) return local;
  if (priceWords.test(q)) return 'mandi';
  if (previous === 'weather' && /tomorrow|today|कल|आज|ਕੱਲ|ਅੱਜ/i.test(q)) return previous;
  if (
    previous &&
    SCHEME_GUIDES.some((g) => g.slug === previous) &&
    /eligib|benefit|document|apply|status|papers|who can|आवेदन|पात्र|दस्तावेज|लाभ|ਅਰਜ਼ੀ|ਦਸਤਾਵੇਜ਼|ਲਾਭ|ਯੋਗ/i.test(
      q,
    )
  )
    return previous;
}
export const regionIn = (q: string) =>
  regions.find((k) =>
    [states[k], ...localStates[k]].some((s) => q.toLowerCase().includes(s.toLowerCase())),
  );
export function localCalendar(text: string, l: Language) {
  if (l === 'en') return text;
  const translated =
    l === 'hi'
      ? 'जनवरी फरवरी मार्च अप्रैल मई जून जुलाई अगस्त सितंबर अक्टूबर नवंबर दिसंबर'
      : 'ਜਨਵਰੀ ਫਰਵਰੀ ਮਾਰਚ ਅਪ੍ਰੈਲ ਮਈ ਜੂਨ ਜੁਲਾਈ ਅਗਸਤ ਸਤੰਬਰ ਅਕਤੂਬਰ ਨਵੰਬਰ ਦਸੰਬਰ';
  months.forEach((s, i) => {
    text = text.split(s).join(translated.split(' ')[i]);
  });
  for (const k of regions) text = text.split(states[k]).join(stateLabel(k, l));
  text = text
    .replace(/Harvest only/g, l === 'hi' ? 'केवल कटाई' : 'ਸਿਰਫ਼ ਵਾਢੀ')
    .replace(/Mustard/g, l === 'hi' ? 'सरसों' : 'ਸਰ੍ਹੋਂ')
    .replace(/Autumn/g, l === 'hi' ? 'शरद' : 'ਪਤਝੜ')
    .replace(/Spring/g, l === 'hi' ? 'वसंत' : 'ਬਸੰਤ');
  return text
    .replace(/Rabi/g, l === 'hi' ? 'रबी' : 'ਹਾੜੀ')
    .replace(/Kharif/g, l === 'hi' ? 'खरीफ' : 'ਸਾਉਣੀ')
    .replace(/बुवाई/g, l === 'hi' ? 'बुवाई' : 'ਬਿਜਾਈ')
    .replace(/कटाई/g, l === 'hi' ? 'कटाई' : 'ਵਾਢੀ');
}
