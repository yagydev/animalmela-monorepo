import { cropKeys, crops, regions, states, type Region, type Crop, months } from '../crops';
import { localIntent } from '../assistant';
import { SCHEME_GUIDES } from '../schemes/schemeGuides';
import { telugu } from './telugu';
export type Language = 'en' | 'hi' | 'pa' | 'te';
export const LANGUAGES = ['en', 'hi', 'pa', 'te'] as const;
/**
 * Picks the text for the language. Telugu comes from the fourth argument when the text is built
 * from values, otherwise from the Telugu dictionary keyed by the English (lib/kisaan/telugu.ts).
 */
export const translator = (lang: Language) => (en: string, hi: string, pa: string, te?: string) =>
  lang === 'te' ? (te ?? telugu(en)) : ({ en, hi, pa })[lang];
const localStates: Record<Region, [string, string, string]> = {
  PB: ['पंजाब', 'ਪੰਜਾਬ', 'పంజాబ్'],
  HR: ['हरियाणा', 'ਹਰਿਆਣਾ', 'హర్యానా'],
  UP: ['उत्तर प्रदेश', 'ਉੱਤਰ ਪ੍ਰਦੇਸ਼', 'ఉత్తర ప్రదేశ్'],
  MP: ['मध्य प्रदेश', 'ਮੱਧ ਪ੍ਰਦੇਸ਼', 'మధ్యప్రదేశ్'],
  RJ: ['राजस्थान', 'ਰਾਜਸਥਾਨ', 'రాజస్థాన్'],
};
/** Telugu crop names (the first is used for labels; the rest are other common words for it). */
const TELUGU_CROPS: Record<Crop, string[]> = {
  wheat: ['గోధుమ', 'గోధుమలు'],
  rice: ['వరి', 'బియ్యం', 'ధాన్యం', 'వడ్లు'],
  maize: ['మొక్కజొన్న'],
  mustard: ['ఆవాలు'],
  soybean: ['సోయాబీన్', 'సోయా'],
  gram: ['శనగ', 'శనగలు'],
  lentil: ['మసూర్ పప్పు', 'ఎర్ర కందిపప్పు'],
  cotton: ['పత్తి'],
  sugarcane: ['చెరకు'],
  potato: ['బంగాళదుంప', 'ఆలుగడ్డ'],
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
export const cropLabel = (k: Crop, l: Language) => translator(l)(crops[k][0], crops[k][1], punjabi[k], TELUGU_CROPS[k][0]);
export const priceWords =
  /\b(prices?|mandi|msp|rates?|bhaav|bhav)\b|भाव|कीमत|मंडी|दाम|ਮੰਡੀ|ਭਾਅ|ਕੀਮਤ|ਰੇਟ|ధర|మండి|రేటు/i;
/** An animal named together with a sign that needs a veterinarian now (plan AC-52). */
export const SEVERE_ANIMAL =
  /^(?=.*(cow|buffalo|goat|sheep|calf|animal|cattle|bull|ox|गाय|भैंस|बकरी|बछ|पशु|बैल|ਗਾਂ|ਮੱਝ|ਬੱਕਰੀ|ਵੱਛ|ਪਸ਼ੂ|ఆవు|గేదె|మేక|గొర్రె|దూడ|పశువు|ఎద్దు))(?=.*(cannot stand|can't stand|unable to stand|not standing|breath|bleed|wound|injur|fracture|collaps|unconscious|convuls|worse|not eating|stopped eating|सांस|साँस|खून|घाव|चोट|खड़ी नहीं|खड़ा नहीं|बेहोश|खाना नहीं|ਸਾਹ|ਖੂਨ|ਜ਼ਖ਼ਮ|ਜ਼ਖਮ|ਸੱਟ|ਖੜ੍ਹ|ਬੇਹੋਸ਼|శ్వాస|ఊపిరి|రక్తం|గాయం|దెబ్బ|నిలబడ|స్పృహ|మేత తినడం లేదు|తినడం లేదు))/is;
const aliases: [RegExp, string][] = [
  [SEVERE_ANIMAL, 'vet'],
  [
    /ਖਾਦ ਦੀ ਖੁਰਾਕ|ਰੋਗ|ਬਿਮਾਰ|ਕੀਟਨਾਸ਼ਕ|ਦਵਾਈ|spray|fungicide|herbicide|dosage|रोग|छिड़काव|कीटनाशक|ਪੀਲੇ|yellow leaves|पत्ते पीले|తెగులు|పురుగుమందు|మందు|పిచికారీ|మోతాదు|పసుపు ఆకులు/i,
    'expert',
  ],
  [
    /umbrella|forecast|weather|^ain\s+(tomorrow|today)\b|\brain\b|mausam|छाता|मौसम|बारिश|ਮੌਸਮ|ਮੀਂਹ|ਛਤਰੀ|ਬਾਰਿਸ਼|temperature|गर्मी|వాతావరణం|వర్షం|వాన|గొడుగు|ఉష్ణోగ్రత/i,
    'weather',
  ],
  [/crop insurance|fasal bima|फसल बीमा|ਫਸਲ ਬੀਮਾ|ਫ਼ਸਲ ਬੀਮਾ|పంట బీమా/i, 'pmfby'],
  [/ਕਿਸਾਨ ਸਨਮਾਨ|ਪੀਐਮ ਕਿਸਾਨ|किसान सम्मान|पीएम किसान|కిసాన్ సమ్మాన్|పీఎం కిసాన్|పిఎం కిసాన్/, 'pm-kisan'],
  [/ਕ੍ਰੈਡਿਟ ਕਾਰਡ|किसान क्रेडिट|kisan credit|కిసాన్ క్రెడిట్|క్రెడిట్ కార్డ్/i, 'kcc'],
  [/solar pump|ਸੋਲਰ ਪੰਪ|सोलर पंप|సోలార్ పంప్|సౌర పంపు/i, 'pm-kusum'],
  [/soil test|soil health|मिट्टी|ਮਿੱਟੀ|మట్టి పరీక్ష|నేల ఆరోగ్య/i, 'soil-health-card'],
  [/micro irrigation|drip irrigation|सिंचाई|ਸਿੰਚਾਈ|బిందు సేద్యం|డ్రిప్/i, 'pmksy'],
  [/organic farming|जैविक खेती|ਜੈਵਿਕ ਖੇਤੀ|సేంద్రియ వ్యవసాయం/i, 'pkvy'],
  [/machinery subsidy|मशीन सब्सिडी|ਮਸ਼ੀਨ ਸਬਸਿਡੀ/i, 'mechanisation'],
  [/food processing|खाद्य प्रसंस्करण|ਫੂਡ ਪ੍ਰੋਸੈਸਿੰਗ/i, 'pmfme'],
  [/ਪਸ਼ੂ ਬੀਮਾ|पशु बीमा|veterinar|livestock insurance|పశు బీమా|పశువైద్య/i, 'vet'],
  [/ਕਿਰਾਏ|ਕਿਰਾਇਆ|ਟਰੈਕਟਰ|tractor rental|అద్దె|ట్రాక్టర్|హార్వెస్టర్|యంత్రం/i, 'rentals'],
  [/ਖਰੀਦਦਾਰ|ਵੇਚ|కొనుగోలుదారు|అమ్మాలి|అమ్ముతాను/, 'buyers'],
  [/ਮੇਲਾ|ਮੇਲੇ|మేళా/, 'events'],
  [/ਗਾਂ|ਮੱਝ|ਪਸ਼ੂ|ఆవు|గేదె|పశువు|మేక|గొర్రె/, 'livestock'],
  [/ਯੋਜਨਾ|ਸਬਸਿਡੀ|పథకం|పథకాలు|యోజన|సబ్సిడీ|రాయితీ/, 'schemes'],
  [/paddy|ਚੌਲ/i, 'rice'],
  [/chickpea|chana/i, 'gram'],
  [/masur/i, 'lentil'],
  [/gehun|गेहूं/i, 'wheat'],
];
/** A Hindi, Punjabi or Telugu word on its own, not inside a longer word ("चना" is not in "बेचना"). */
const INDIC = '\\u0900-\\u097F\\u0A00-\\u0A7F\\u0C00-\\u0C7F';
/** Telugu adds case endings to nouns ("గోధుమలో", "వరికి"), so a Telugu crop word may be followed by more letters. */
const teluguWord = (q: string, word: string) => new RegExp('(?<![' + INDIC + '])' + word).test(q);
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
      (k) =>
        new RegExp('\\b' + k + '\\b', 'i').test(q) ||
        hasWord(q, crops[k][1]) ||
        hasWord(q, punjabi[k]) ||
        TELUGU_CROPS[k].some((w) => teluguWord(q, w)),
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
  if (previous === 'weather' && /tomorrow|today|कल|आज|ਕੱਲ|ਅੱਜ|రేపు|ఈ రోజు|ఈరోజు/i.test(q)) return previous;
  if (
    previous &&
    SCHEME_GUIDES.some((g) => g.slug === previous) &&
    /eligib|benefit|document|apply|status|papers|who can|आवेदन|पात्र|दस्तावेज|लाभ|ਅਰਜ਼ੀ|ਦਸਤਾਵੇਜ਼|ਲਾਭ|ਯੋਗ|అర్హత|పత్రాలు|దరఖాస్తు|ప్రయోజనం|లాభం/i.test(
      q,
    )
  )
    return previous;
}
export const regionIn = (q: string) =>
  regions.find((k) =>
    [states[k], ...localStates[k]].some((s) => q.toLowerCase().includes(s.toLowerCase())),
  );
const TELUGU_MONTHS = 'జనవరి ఫిబ్రవరి మార్చి ఏప్రిల్ మే జూన్ జూలై ఆగస్టు సెప్టెంబర్ అక్టోబర్ నవంబర్ డిసెంబర్';
/** The calendar answer is built in English for Telugu; this puts its fixed words into Telugu. */
function teluguCalendar(text: string) {
  months.forEach((s, i) => {
    text = text.split(s).join(TELUGU_MONTHS.split(' ')[i]);
  });
  for (const k of regions) text = text.split(states[k]).join(localStates[k][2]);
  for (const k of cropKeys) text = text.split(crops[k][0]).join(TELUGU_CROPS[k][0]);
  return text
    .replace(/Not reported/g, 'నమోదు కాలేదు')
    .replace(/Harvest only/g, 'కోత మాత్రమే')
    .replace(/\bSow /g, 'విత్తడం ')
    .replace(/\bHarvest /g, 'కోత ')
    .replace(/Autumn/g, 'శరదృతువు')
    .replace(/Spring/g, 'వసంతం')
    .replace(/Rabi/g, 'రబీ')
    .replace(/Kharif/g, 'ఖరీఫ్')
    .replace(/No calendar entry for that state\./g, telugu('No calendar entry for that state.'));
}
export function localCalendar(text: string, l: Language) {
  if (l === 'en') return text;
  if (l === 'te') return teluguCalendar(text);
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
