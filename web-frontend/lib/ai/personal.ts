import { cropKeys, describe, includesMonth, seasons, type Crop, type Region } from '../crops';
import { indiaDay } from '../mandi';
import { cropLabel, mentionedCrop, regionIn, stateLabel, topic, translator, type Language } from '../kisaan/language';
import { respond, type Reply } from '../kisaan/respond';
import { EMPTY_PROFILE, type ProfileFields } from './profile';

/**
 * Personalized advice (plan EP-20, AC-63–69): for questions about the farmer's own farm, combine the
 * confirmed profile with free, checked facts (the crop calendar for their state and month, and the
 * dated forecast for their district). Nothing here calls a model.
 * - Only confirmed profile values are used; a crop or state named in the question wins over the profile.
 * - Missing crop or state: ask, and spend nothing. Missing stage, water source, district or a local
 *   area unit: answer what the facts allow and ask for the detail.
 * - Weather is used only as a dated forecast; when there is none, the facts say so.
 */

const PERSONAL = /\b(my|our|mine)\b|मेरी|मेरा|मेरे|हमारी|हमारा|हमारे|ਮੇਰੀ|ਮੇਰਾ|ਮੇਰੇ|ਸਾਡੀ|ਸਾਡਾ|ਸਾਡੇ/i;
const IRRIGATION = /irrigat|\bwater(ing)?\b|सिंचाई|पानी|ਸਿੰਚਾਈ|ਪਾਣੀ/i;
/** Local land units whose size differs between states. */
const LOCAL_AREA = /bigha|biswa|kanal|killa|marla|guntha|बीघा|बिस्वा|कनाल|किल्ला|ਕਨਾਲ|ਕਿੱਲੇ|ਕਿੱਲਾ|ਬਿੱਘਾ|ਮਰਲਾ/i;

/** Topics where the farm profile matters; "my bank account" in a scheme question is not farm advice. */
// 'expert' (spraying, pests) stays: weather and stage matter, and the prompt never names chemicals or doses.
const FARM_TOPICS = new Set<string>([...cropKeys, 'calendar', 'weather', 'mandi', 'expert']);
export const isPersonal = (q: string) => {
  if (!PERSONAL.test(q)) return false;
  const t = topic(q);
  return !t || FARM_TOPICS.has(t);
};

export type Missing = 'crop' | 'state' | 'stage' | 'water' | 'district' | 'area';
export type PersonalPlan = {
  crops: Crop[];
  state: Region | '';
  district: string;
  missing: Missing[];
  /** Crop or state is missing: there is nothing specific to answer from. */
  blocking: boolean;
};

/** undefined when the question is not about the farmer's own farm. */
export function planPersonal(q: string, profile: ProfileFields | undefined): PersonalPlan | undefined {
  if (!isPersonal(q)) return undefined;
  const p = profile ?? EMPTY_PROFILE;
  const asked = mentionedCrop(q);
  const crops = asked ? [asked] : p.crops.slice(0, 2);
  const state = regionIn(q) ?? p.state;
  const missing: Missing[] = [];
  if (!crops.length) missing.push('crop');
  if (!state) missing.push('state');
  const blocking = missing.length > 0;
  if (crops.some((c) => !p.stages[c])) missing.push('stage');
  if (IRRIGATION.test(q) && !p.water) missing.push('water');
  if (!p.district) missing.push('district');
  if (LOCAL_AREA.test(q)) missing.push('area');
  return { crops, state, district: p.district, missing, blocking };
}

/** One short question per missing detail, in the farmer's language. */
export function clarifyText(plan: PersonalPlan, lang: Language): string {
  const t = translator(lang);
  const crop = plan.crops[0] ? cropLabel(plan.crops[0], lang) : '';
  const lines: Record<Missing, string> = {
    crop: t('Which crop is this about?', 'यह किस फसल के बारे में है?', 'ਇਹ ਕਿਹੜੀ ਫ਼ਸਲ ਬਾਰੇ ਹੈ?'),
    state: t('Which state is your farm in?', 'आपका खेत किस राज्य में है?', 'ਤੁਹਾਡਾ ਖੇਤ ਕਿਸ ਸੂਬੇ ਵਿੱਚ ਹੈ?'),
    stage: t(
      `What stage is your ${crop} at: not sown, recently sown, growing, or ready for harvest?`,
      `आपकी ${crop} किस अवस्था में है: बोई नहीं, अभी बोई, बढ़ रही है, या कटाई के लिए तैयार?`,
      `ਤੁਹਾਡੀ ${crop} ਕਿਸ ਪੜਾਅ ਵਿੱਚ ਹੈ: ਬੀਜੀ ਨਹੀਂ, ਹੁਣੇ ਬੀਜੀ, ਵਧ ਰਹੀ ਹੈ, ਜਾਂ ਵਾਢੀ ਲਈ ਤਿਆਰ?`,
      `మీ ${crop} పంట ఏ దశలో ఉంది: ఇంకా విత్తలేదు, ఇటీవలే విత్తారు, పెరుగుతోంది, లేదా కోతకు సిద్ధంగా ఉంది?`,
    ),
    water: t('Is your field irrigated or rain-fed?', 'आपका खेत सिंचित है या बारिश पर निर्भर?', 'ਤੁਹਾਡਾ ਖੇਤ ਸਿੰਜਿਆ ਹੈ ਜਾਂ ਮੀਂਹ ਉੱਤੇ ਨਿਰਭਰ?'),
    district: t(
      'Add your district to get your local forecast.',
      'स्थानीय मौसम के लिए अपना ज़िला जोड़ें।',
      'ਸਥਾਨਕ ਮੌਸਮ ਲਈ ਆਪਣਾ ਜ਼ਿਲ੍ਹਾ ਜੋੜੋ।',
    ),
    area: t(
      'How many acres is that? Bigha and kanal sizes differ between states.',
      'यह कितने एकड़ है? बीघा और कनाल का माप राज्यों में अलग होता है।',
      'ਇਹ ਕਿੰਨੇ ਏਕੜ ਹੈ? ਬਿੱਘਾ ਅਤੇ ਕਨਾਲ ਦਾ ਮਾਪ ਸੂਬਿਆਂ ਵਿੱਚ ਵੱਖਰਾ ਹੁੰਦਾ ਹੈ।',
    ),
  };
  return [
    ...plan.missing.map((m) => lines[m]),
    t(
      'You can save these in “My farm profile” below.',
      'आप इन्हें नीचे “मेरी खेती की जानकारी” में सहेज सकते हैं।',
      'ਤੁਸੀਂ ਇਹਨਾਂ ਨੂੰ ਹੇਠਾਂ “ਮੇਰੀ ਖੇਤੀ ਦੀ ਜਾਣਕਾਰੀ” ਵਿੱਚ ਸੰਭਾਲ ਸਕਦੇ ਹੋ।',
    ),
  ].join(' ');
}

const istMonth = (now: number) => new Date(now + 5.5 * 3600e3).getUTCMonth() + 1;
const istTime = (now: number) =>
  new Date(now).toLocaleTimeString('en-GB', { timeZone: 'Asia/Kolkata', hour: '2-digit', minute: '2-digit', hour12: false });

/** Where this month falls in the crop's calendar windows for the state (AC-66). */
export function seasonStatus(crop: Crop, state: Region, month: number, lang: Language): string {
  const t = translator(lang);
  const name = cropLabel(crop, lang);
  const where = stateLabel(state, lang);
  const rows = seasons.filter((r) => r.crop === crop && r.state === state);
  if (!rows.length)
    return t(
      `The crop calendar has no ${name} season for ${where}.`,
      `फसल कैलेंडर में ${where} के लिए ${name} का मौसम नहीं है।`,
      `ਫ਼ਸਲ ਕੈਲੰਡਰ ਵਿੱਚ ${where} ਲਈ ${name} ਦਾ ਮੌਸਮ ਨਹੀਂ ਹੈ।`,
      `పంట కాలపట్టికలో ${where}కు ${name} కాలం లేదు.`,
    );
  return rows
    .map((r) => {
      const sow = includesMonth(r.sow, month);
      const harvest = includesMonth(r.harvest, month);
      const windows = `${r.season}: ${describe(r.sow)} / ${describe(r.harvest)}`;
      return sow && harvest
        ? t(`This month is in both the sowing and harvest windows (${windows}).`, `यह महीना बुवाई और कटाई दोनों के समय में है (${windows})।`, `ਇਹ ਮਹੀਨਾ ਬਿਜਾਈ ਅਤੇ ਵਾਢੀ ਦੋਹਾਂ ਦੇ ਸਮੇਂ ਵਿੱਚ ਹੈ (${windows})।`, `ఈ నెల విత్తే మరియు కోసే సమయం రెండింటిలోనూ ఉంది (${windows}).`)
        : sow
          ? t(`This month is in the ${r.season} sowing window (${windows}).`, `यह महीना ${r.season} बुवाई के समय में है (${windows})।`, `ਇਹ ਮਹੀਨਾ ${r.season} ਬਿਜਾਈ ਦੇ ਸਮੇਂ ਵਿੱਚ ਹੈ (${windows})।`, `ఈ నెల ${r.season} విత్తే సమయంలో ఉంది (${windows}).`)
          : harvest
            ? t(`This month is in the ${r.season} harvest window (${windows}).`, `यह महीना ${r.season} कटाई के समय में है (${windows})।`, `ਇਹ ਮਹੀਨਾ ${r.season} ਵਾਢੀ ਦੇ ਸਮੇਂ ਵਿੱਚ ਹੈ (${windows})।`, `ఈ నెల ${r.season} కోత సమయంలో ఉంది (${windows}).`)
            : t(`This month is outside the ${r.season} sowing and harvest windows (${windows}).`, `यह महीना ${r.season} बुवाई और कटाई के समय से बाहर है (${windows})।`, `ਇਹ ਮਹੀਨਾ ${r.season} ਬਿਜਾਈ ਅਤੇ ਵਾਢੀ ਦੇ ਸਮੇਂ ਤੋਂ ਬਾਹਰ ਹੈ (${windows})।`, `ఈ నెల ${r.season} విత్తే మరియు కోసే సమయాలకు బయట ఉంది (${windows}).`);
    })
    .join(' ');
}

/** Free, checked facts for the plan: calendar and season status per crop, and the district forecast. */
export async function personalFacts(plan: PersonalPlan, lang: Language, now = Date.now()): Promise<Reply[]> {
  if (plan.blocking || !plan.state) return [];
  const t = translator(lang);
  const state = plan.state;
  const month = istMonth(now);
  const calendar = await Promise.all(
    plan.crops.map(async (crop) => {
      const r = await respond(crop, 'calendar', state, '', lang, false).catch(() => undefined);
      const status = seasonStatus(crop, state, month, lang);
      const base: Reply = r?.matched
        ? r
        : { matched: true, label: cropLabel(crop, lang), href: '/crops/' + crop, text: '' };
      return { ...base, matched: true, text: [base.text, status].filter(Boolean).join('\n') };
    }),
  );
  if (!plan.district) return calendar;
  const w = await respond('weather', 'forecast', state, plan.district, lang, false).catch(() => undefined);
  const weather: Reply = w?.matched
    ? { ...w, checked: `${indiaDay(now)} ${istTime(now)} IST` }
    : {
        matched: true,
        label: t('Weather', 'मौसम', 'ਮੌਸਮ'),
        href: '/weather',
        source: 'https://mausam.imd.gov.in/',
        text: t(
          `No current forecast is available for ${plan.district}, so this advice does not use weather.`,
          `${plan.district} का मौजूदा पूर्वानुमान उपलब्ध नहीं, इसलिए यह सलाह मौसम पर आधारित नहीं है।`,
          `${plan.district} ਦਾ ਮੌਜੂਦਾ ਪੂਰਵ ਅਨੁਮਾਨ ਉਪਲਬਧ ਨਹੀਂ, ਇਸ ਲਈ ਇਹ ਸਲਾਹ ਮੌਸਮ ਉੱਤੇ ਅਧਾਰਿਤ ਨਹੀਂ ਹੈ।`,
          `${plan.district}కు ప్రస్తుత వాతావరణ అంచనా లేదు, కాబట్టి ఈ సలహా వాతావరణాన్ని ఉపయోగించదు.`,
        ),
      };
  return [...calendar, weather];
}

export const personalLabel = (plan: PersonalPlan, lang: Language) =>
  [...plan.crops.map((c) => cropLabel(c, lang)), plan.state ? stateLabel(plan.state, lang) : '', plan.district]
    .filter(Boolean)
    .join(' · ');
