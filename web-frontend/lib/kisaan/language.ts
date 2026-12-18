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
/** An animal named together with a sign that needs a veterinarian now (plan AC-52). */
export const SEVERE_ANIMAL =
  /^(?=.*(cow|buffalo|goat|sheep|calf|animal|cattle|bull|ox|गाय|भैंस|बकरी|बछ|पशु|बैल|ਗਾਂ|ਮੱਝ|ਬੱਕਰੀ|ਵੱਛ|ਪਸ਼ੂ))(?=.*(cannot stand|can't stand|unable to stand|not standing|breath|bleed|wound|injur|fracture|collaps|unconscious|convuls|worse|not eating|stopped eating|सांस|साँस|खून|घाव|चोट|खड़ी नहीं|खड़ा नहीं|बेहोश|खाना नहीं|ਸਾਹ|ਖੂਨ|ਜ਼ਖ਼ਮ|ਜ਼ਖਮ|ਸੱਟ|ਖੜ੍ਹ|ਬੇਹੋਸ਼))/is;
const aliases: [RegExp, string][] = [
  [SEVERE_ANIMAL, 'vet'],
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
/** A Hindi or Punjabi word on its own, not inside a longer word ("चना" is not in "बेचना"). */
const INDIC = '\\u0900-\\u097F\\u0A00-\\u0A7F';
const hasWord = (q: string, word: string) =>
  new RegExp('(?<![' + INDIC + '])' + word + '(?![' + INDIC + '])').test(q);
/** Crop names as farmers type them in Latin letters (romanized Hindi and Punjabi). */
const ROMANIZED: [RegExp, Crop][] = [
  [/\b(gehu|gehun|gehoon|gehoo|kanak)\b/i, 'wheat'],
  [/\b(dhan|chawal|jhona|jhone)\b/i, 'rice'],
  [/\b(makka|makki|makai)\b/i, 'maize'],
  [/\b(sarso|sarson|sarsoon)\b/i, 'mustard'],
  [/\b(soyabean|soya)\b/i, 'soybean'],
  [/\b(masoor|masur)\b/i, 'lentil'],
  [/\b(kapas|narma)\b/i, 'cotton'],
  [/\bganna\b/i, 'sugarcane'],
  [/\b(aloo|alu)\b/i, 'potato'],
];
export function mentionedCrop(q: string) {
  return (
    cropKeys.find(
      (k) => new RegExp('\\b' + k + '\\b', 'i').test(q) || hasWord(q, crops[k][1]) || hasWord(q, punjabi[k]),
    ) ||
    ROMANIZED.find(([pattern]) => pattern.test(q))?.[1] ||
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
