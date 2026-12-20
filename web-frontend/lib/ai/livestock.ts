import { states, type Region } from '../crops';
import type { Species } from '../editorial';
import { type Language, SEVERE_ANIMAL, translator } from '../kisaan/language';
import type { Reply } from '../kisaan/respond';
import type { Corpus } from './knowledge/corpus';
import { lexicalSearch } from './knowledge/lexical';
import { evidence } from './knowledge/search';

/**
 * Livestock care in the chat (plan EP-18). General care comes only from guides a named veterinarian
 * reviewed (editorial workflow, `livestockGuide`), for the species asked about (AC-50, AC-51). Urgent
 * signs keep the existing "veterinarian now" answer (AC-52); medicines and doses are never given
 * (AC-53, prompt rules and the dose check); there is no diagnosis (AC-54). With no reviewed guide the
 * answer says so and refers to a veterinarian, free (EV-172).
 */

const SPECIES_WORDS: [Species, RegExp][] = [
  ['buffalo', /\b(buffalo(es)?|bhains|bhens|murrah)\b|भैंस|ਮੱਝ/i],
  ['cow', /\b(cows?|cattle|heifers?|bulls?|oxen|gai|gaay|sahiwal|gir|jersey|holstein)\b|गाय|बैल|ਗਾਂ|ਬਲਦ/i],
  ['goat', /\b(goats?|bakri|bakra)\b|बकरी|बकरा|ਬੱਕਰੀ|ਬੱਕਰਾ/i],
  ['sheep', /\b(sheep|ewes?|rams?|lambs?)\b|भेड़|ਭੇਡ/i],
  ['poultry', /\b(poultry|hens?|chickens?|broilers?|layers?|chicks?|murgi)\b|मुर्गी|ਮੁਰਗੀ/i],
];
/** Animals without a care guide type; the answer says which species are covered. */
const OTHER = /\b(horses?|camels?|pigs?|yaks?|donkeys?|mules?|rabbits?|ducks?|fish|llamas?|dogs?|cats?)\b|ऊँट|ऊंट|घोड़|सूअर|गधा|ਊਠ|ਘੋੜ|ਸੂਰ/i;
/** Livestock words that do not say which animal. */
const GENERIC = /\b(livestock|animals?|calf|calves|dairy|pashu|cattle shed|milch)\b|पशु|बछड़|मवेशी|ਪਸ਼ੂ|ਵੱਛ|ਡੰਗਰ/i;
/** Care topics: what makes it a care question rather than buying, prices or listings. */
const CARE =
  /\b(care|feed|feeding|fodder|diet|water|drink|hydrat|shelter|shed|housing|house|winter|summer|cold|heat|clean|hygiene|milking|milk|vaccin|deworm|health|healthy|sick|ill|symptom|disease|fever|cough|diarrh|bloat|lame|weak|tick|lice|medicine|antibiotic|injection|dose|treat|treatment|cure|vet|dekhbhal|chara|dana|sardi|garmi|pani|safai|doodh|dudh|teeka|bimar|dawai|ilaj)\b|देखभाल|चारा|दाना|पानी|सर्दी|ठंड|गर्मी|बाड़ा|शेड|सफाई|दूध|टीका|बीमार|दवा|बुखार|इलाज|ਦੇਖਭਾਲ|ਚਾਰਾ|ਪਾਣੀ|ਸਰਦੀ|ਠੰਢ|ਗਰਮੀ|ਸ਼ੈੱਡ|ਸਫ਼ਾਈ|ਦੁੱਧ|ਟੀਕਾ|ਬਿਮਾਰ|ਦਵਾਈ|ਬੁਖਾਰ|ਇਲਾਜ/i;

export const speciesIn = (q: string): Species | undefined => SPECIES_WORDS.find(([, r]) => r.test(q))?.[0];

/**
 * A question about caring for an animal. Urgent signs are left to the existing vet answer, and
 * buying, selling, prices and rentals are handled before this by their own branches.
 */
export function isLivestockCare(q: string) {
  if (SEVERE_ANIMAL.test(q)) return false;
  return (!!speciesIn(q) || GENERIC.test(q) || OTHER.test(q)) && CARE.test(q);
}

const REFERRAL = {
  en: 'Kisaan AI does not diagnose or prescribe. For illness, medicines or doses, a veterinarian must examine the animal.',
  hi: 'Kisaan AI न रोग बताता है, न दवा। बीमारी, दवा या खुराक के लिए पशु चिकित्सक को पशु की जाँच करनी होगी।',
  pa: 'Kisaan AI ਨਾ ਰੋਗ ਦੱਸਦਾ ਹੈ, ਨਾ ਦਵਾਈ। ਬਿਮਾਰੀ, ਦਵਾਈ ਜਾਂ ਖੁਰਾਕ ਲਈ ਪਸ਼ੂ ਡਾਕਟਰ ਨੂੰ ਪਸ਼ੂ ਦੀ ਜਾਂਚ ਕਰਨੀ ਪਵੇਗੀ।',
};
const SPECIES_LABEL: Record<Species, [string, string, string, string]> = {
  cow: ['cow', 'गाय', 'ਗਾਂ', 'ఆవు'],
  buffalo: ['buffalo', 'भैंस', 'ਮੱਝ', 'గేదె'],
  goat: ['goat', 'बकरी', 'ਬੱਕਰੀ', 'మేక'],
  sheep: ['sheep', 'भेड़', 'ਭੇਡ', 'గొర్రె'],
  poultry: ['poultry', 'मुर्गी', 'ਮੁਰਗੀ', 'కోళ్లు'],
};
const VET_HREF = '/marketplace/livestock/support';

/** Which animal? Free, no model call (AC-50, EV-169). */
export function askSpecies(language: Language, unsupported = false): Reply {
  const t = translator(language);
  return {
    text: [
      unsupported
        ? t(
            'Kisaan Mela’s reviewed care guides cover cows, buffaloes, goats, sheep and poultry only, so I cannot advise on this animal.',
            'Kisaan Mela की जाँची गई देखभाल गाइड सिर्फ़ गाय, भैंस, बकरी, भेड़ और मुर्गी के लिए हैं, इसलिए इस पशु पर सलाह नहीं दे सकता।',
            'Kisaan Mela ਦੀਆਂ ਜਾਂਚੀਆਂ ਦੇਖਭਾਲ ਗਾਈਡਾਂ ਸਿਰਫ਼ ਗਾਂ, ਮੱਝ, ਬੱਕਰੀ, ਭੇਡ ਅਤੇ ਮੁਰਗੀ ਲਈ ਹਨ, ਇਸ ਲਈ ਇਸ ਪਸ਼ੂ ਬਾਰੇ ਸਲਾਹ ਨਹੀਂ ਦੇ ਸਕਦਾ।',
          )
        : t(
            'Which animal is this about: cow, buffalo, goat, sheep or poultry?',
            'यह किस पशु के बारे में है: गाय, भैंस, बकरी, भेड़ या मुर्गी?',
            'ਇਹ ਕਿਸ ਪਸ਼ੂ ਬਾਰੇ ਹੈ: ਗਾਂ, ਮੱਝ, ਬੱਕਰੀ, ਭੇਡ ਜਾਂ ਮੁਰਗੀ?',
          ),
      t(
        'If the animal is ill or injured, contact a veterinarian or the nearest government veterinary hospital.',
        'अगर पशु बीमार या घायल है, तो पशु चिकित्सक या नज़दीकी सरकारी पशु अस्पताल से संपर्क करें।',
        'ਜੇ ਪਸ਼ੂ ਬਿਮਾਰ ਜਾਂ ਜ਼ਖ਼ਮੀ ਹੈ, ਤਾਂ ਪਸ਼ੂ ਡਾਕਟਰ ਜਾਂ ਨੇੜਲੇ ਸਰਕਾਰੀ ਪਸ਼ੂ ਹਸਪਤਾਲ ਨਾਲ ਸੰਪਰਕ ਕਰੋ।',
      ),
    ].join(' '),
    label: t('Livestock care', 'पशु देखभाल', 'ਪਸ਼ੂ ਦੇਖਭਾਲ'),
    href: '/livestock-care',
    matched: false,
  };
}

/** No reviewed guide answers this: say so and refer to a veterinarian, free (AC-51, EV-172). */
export function noGuide(species: Species, language: Language): Reply {
  const t = translator(language);
  const [en, hi, pa, te] = SPECIES_LABEL[species];
  return {
    text: [
      t(
        `No veterinarian-reviewed guide on Kisaan Mela covers this for ${en} yet, so I will not guess.`,
        `Kisaan Mela पर ${hi} के लिए इस बारे में पशु चिकित्सक की जाँची कोई गाइड अभी नहीं है, इसलिए मैं अंदाज़ा नहीं लगाऊँगा।`,
        `Kisaan Mela ’ਤੇ ${pa} ਲਈ ਇਸ ਬਾਰੇ ਪਸ਼ੂ ਡਾਕਟਰ ਦੀ ਜਾਂਚੀ ਕੋਈ ਗਾਈਡ ਅਜੇ ਨਹੀਂ ਹੈ, ਇਸ ਲਈ ਮੈਂ ਅੰਦਾਜ਼ਾ ਨਹੀਂ ਲਾਵਾਂਗਾ।`,
        `Kisaan Melaలో ${te} గురించి దీనిపై పశువైద్యుడు పరిశీలించిన గైడ్ ఇంకా లేదు, కాబట్టి ఊహించి చెప్పను.`,
      ),
      t(
        'Ask a local veterinarian, the nearest government veterinary hospital or the Krishi Vigyan Kendra.',
        'स्थानीय पशु चिकित्सक, नज़दीकी सरकारी पशु अस्पताल या कृषि विज्ञान केंद्र से पूछें।',
        'ਸਥਾਨਕ ਪਸ਼ੂ ਡਾਕਟਰ, ਨੇੜਲੇ ਸਰਕਾਰੀ ਪਸ਼ੂ ਹਸਪਤਾਲ ਜਾਂ ਕ੍ਰਿਸ਼ੀ ਵਿਗਿਆਨ ਕੇਂਦਰ ਤੋਂ ਪੁੱਛੋ।',
      ),
    ].join(' '),
    label: t('Veterinary services', 'पशु चिकित्सा सेवाएँ', 'ਪਸ਼ੂ ਡਾਕਟਰੀ ਸੇਵਾਵਾਂ'),
    href: VET_HREF,
    matched: false,
  };
}

/**
 * Reviewed care guidance for the species asked about. Guides written for the farmer's state come
 * first; a guide for another region says so (EV-173). The referral line always goes with the facts.
 */
export function livestockFacts(q: string, corpus: Corpus | undefined, region: Region | '' | undefined, language: Language): Reply[] {
  const species = speciesIn(q);
  if (!species) return [askSpecies(language, OTHER.test(q))];
  const hits = corpus ? lexicalSearch(corpus, q, 10, (d) => d.domain === 'livestock-guide' && d.species === species) : [];
  if (!hits.length) return [noGuide(species, language)];
  const place = region ? states[region].toLowerCase() : '';
  const local = (d: { region?: string }) => !!place && !!d.region && d.region.toLowerCase().includes(place);
  const ordered = place ? [...hits.filter((h) => local(h.doc)), ...hits.filter((h) => !local(h.doc))] : hits;
  const facts = evidence(ordered, 2).map((f, i) => {
    const doc = ordered.find((h) => h.doc.href === f.href)!.doc;
    const note =
      place && !local(doc)
        ? `\nThis guide was written for ${doc.region}, not ${states[region as Region]}; local conditions may differ, so check with a local veterinarian.`
        : `\nWritten for ${doc.region}. Reviewed by ${doc.reviewedBy}.`;
    return { ...f, text: f.text + note + (i === 0 ? '\n' + REFERRAL.en : '') };
  });
  return facts;
}
