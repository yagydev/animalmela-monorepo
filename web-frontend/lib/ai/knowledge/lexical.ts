import { cropKeys, crops, regions, states } from '../../crops';
import { cropLabel, mentionedCrop, regionIn, stateLabel, topic } from '../../kisaan/language';
import { SCHEME_GUIDES } from '../../schemes/schemeGuides';
import type { Chunk, Corpus, KnowledgeDoc } from './corpus';

/**
 * Keyword search (BM25) over the knowledge chunks, run in-process: free, and it works without
 * a database or embeddings. The corpus is English, so Hindi, Punjabi and Telugu questions get English
 * terms added for crops, states, schemes and common farming words.
 */

const STOP = new Set(
  'a an and are as at be by can do does for from has have how i if in is it its me my of on or our should so that the their this to was what when where which who why will with you your about any get give tell need want much many there'.split(
    ' ',
  ),
);

export function tokens(text: string): string[] {
  return (text.toLowerCase().match(/[\p{L}\p{M}\p{N}]+/gu) ?? [])
    .filter((t) => !STOP.has(t) && (t.length > 1 || /\d/.test(t)))
    .map(stem);
}
function stem(t: string) {
  if (!/^[a-z]+$/.test(t) || t.length < 5) return t;
  return t.replace(/(ings?|ies|es|s)$/, (m) => (m === 'ies' ? 'y' : ''));
}

/** Hindi, Punjabi and Telugu farming words → English terms used in the guides. */
const WORDS: [RegExp, string][] = [
  // Telugu (crop names come from mentionedCrop; these are the farming words around them).
  [/వరి|బియ్యం|ధాన్యం|వడ్లు/, 'rice paddy'],
  [/విత్త|నాట్లు|నాటు/, 'sowing'],
  [/కోత|కోయ/, 'harvest'],
  [/నీటిపారుదల|సాగునీరు|నీరు/, 'irrigation water'],
  [/ఎరువు/, 'fertilizer nutrition'],
  [/విత్తనం|విత్తనాలు|రకం/, 'seed variety'],
  [/పత్రాలు/, 'documents papers'],
  [/అర్హత/, 'eligible apply'],
  [/దరఖాస్తు/, 'apply registration'],
  [/బీమా/, 'insurance'],
  [/రుణం|అప్పు|లోన్/, 'loan credit'],
  // Inflected crop names the site's crop matcher does not know (e.g. ਝੋਨੇ for ਝੋਨਾ).
  [/ਝੋਨ[ਾੇ]|धान|चावल/, 'rice paddy'],
  [/ਕਣਕ|गेहू/, 'wheat'],
  [/ਸਰ੍ਹੋਂ|ਸਰੋਂ|सरसो/, 'mustard'],
  [/ਛੋਲ[ੇਿ]|चने|चना/, 'chickpea gram'],
  [/ਗੰਨ[ਾੇ]|गन्न[ाे]/, 'sugarcane'],
  [/बुवाई|बोना|बोएं|बिजाई|ਬਿਜਾਈ|ਬੀਜਣ/, 'sowing'],
  [/कटाई|ਵਾਢੀ|ਕਟਾਈ/, 'harvest'],
  [/\b(buvai|buwai|buai|bowai|bijai|bijayi)\b/i, 'sowing'],
  [/\b(katai|kataai|vadhi|wadhi)\b/i, 'harvest'],
  [/दस्तावेज|कागज|ਦਸਤਾਵੇਜ਼|ਕਾਗਜ਼/, 'documents papers'],
  [/पात्र|योग्य|ਯੋਗ/, 'eligible apply'],
  [/आवेदन|अर्जी|पंजीकरण|ਅਰਜ਼ੀ|ਰਜਿਸਟ/, 'apply registration'],
  [/बीमा|ਬੀਮਾ/, 'insurance'],
  [/ऋण|कर्ज|लोन|ਕਰਜ਼|ਲੋਨ/, 'loan credit'],
  [/सौर|सोलर|ਸੂਰਜੀ|ਸੋਲਰ/, 'solar'],
  [/पंप|ਪੰਪ/, 'pump'],
  [/भंडारण|गोदाम|कोल्ड|ਭੰਡਾਰ|ਗੋਦਾਮ/, 'storage warehouse'],
  [/सिंचाई|पानी|ਸਿੰਚਾਈ|ਪਾਣੀ/, 'irrigation water'],
  [/बीज|किस्म|ਬੀਜ|ਕਿਸਮ/, 'seed variety'],
  [/रोग|बीमारी|कीट|ਰੋਗ|ਬਿਮਾਰੀ|ਕੀੜ/, 'disease pest'],
  [/खाद|उर्वरक|ਖਾਦ/, 'fertilizer nutrition'],
  [/किस्त|पैसा|राशि|लाभ|ਕਿਸ਼ਤ|ਪੈਸੇ|ਲਾਭ/, 'benefit instalment amount'],
  [/स्थिति|स्टेटस|ਸਥਿਤੀ|ਸਟੇਟਸ/, 'status'],
  [/ऑनलाइन|ਆਨਲਾਈਨ/, 'online'],
  [/मंडी|ਮੰਡੀ/, 'mandi market'],
  [/दावा|क्लेम|ਦਾਅਵਾ|ਕਲੇਮ/, 'claim'],
  [/हेल्पलाइन|ਹੈਲਪਲਾਈਨ/, 'helpline'],
  [/धोखा|फर्जी|ਧੋਖਾ|ਜਾਅਲੀ/, 'fake warning'],
  // Livestock care words (plan EP-18).
  [/गाय|ਗਾਂ|\b(gai|gaay)\b/i, 'cow cattle'],
  [/भैंस|ਮੱਝ|\b(bhains|bhens|majh)\b/i, 'buffalo'],
  [/बकरी|ਬੱਕਰੀ|\b(bakri)\b/i, 'goat'],
  [/भेड़|ਭੇਡ/, 'sheep'],
  [/मुर्गी|ਮੁਰਗੀ|\b(murgi)\b/i, 'poultry hen'],
  [/चारा|दाना|ਚਾਰਾ|ਦਾਣਾ|\b(chara|dana)\b/i, 'feeding fodder feed'],
  [/दूध|ਦੁੱਧ|\b(doodh|dudh)\b/i, 'milk milking'],
  [/सर्दी|ठंड|जाड़|ਸਰਦੀ|ਠੰਢ|ਠੰਡ/, 'winter cold'],
  [/गर्मी|ਗਰਮੀ/, 'summer heat'],
  [/बाड़ा|शेड|ਸ਼ੈੱਡ|ਵਾੜਾ/, 'housing shed shelter'],
  [/सफाई|साफ|ਸਫ਼ਾਈ|ਸਫਾਈ/, 'hygiene clean'],
  [/टीका|ਟੀਕਾ/, 'vaccination'],
];

/** The question's own terms plus English terms for crops, states, schemes and farming words in it. */
export function expandQuery(q: string): string[] {
  const extra: string[] = [];
  const crop = mentionedCrop(q);
  if (crop) extra.push(crops[crop][0], crop);
  for (const k of cropKeys)
    if (q.includes(crops[k][1]) || q.includes(cropLabel(k, 'pa')) || q.includes(cropLabel(k, 'te'))) extra.push(crops[k][0]);
  const region = regionIn(q);
  if (region) extra.push(states[region]);
  for (const r of regions)
    if (q.includes(stateLabel(r, 'hi')) || q.includes(stateLabel(r, 'pa')) || q.includes(stateLabel(r, 'te'))) extra.push(states[r]);
  const intent = topic(q);
  const scheme = SCHEME_GUIDES.find((g) => g.slug === intent);
  if (scheme) extra.push(scheme.shortName, scheme.slug);
  for (const [pattern, words] of WORDS) if (pattern.test(q)) extra.push(words);
  return tokens([q, ...extra].join(' '));
}

export type Hit = { chunk: Chunk; doc: KnowledgeDoc; score: number };

const K1 = 1.2;
const B = 0.75;
/**
 * A search abstains (returns nothing) unless the best chunk scores at least this much.
 * Calibrated on the labelled questions in golden.ts: the lowest on-topic best score was 7.9 and
 * the highest off-topic one 3.7 ("best smartphone under 10000"). Raised from 5 to 6 when the plan's
 * evaluation found "dragon fruit pruning schedule" scoring 5.3 against an unrelated scheme section
 * (now in OFF_TOPIC). Recalibrate when cases are added.
 */
export const MIN_SCORE = 6;

type Index = {
  docs: Map<string, KnowledgeDoc>;
  rows: { chunk: Chunk; tf: Map<string, number>; length: number }[];
  df: Map<string, number>;
  avgLength: number;
};
const indexes = new WeakMap<Corpus, Index>();

function indexFor(corpus: Corpus): Index {
  const existing = indexes.get(corpus);
  if (existing) return existing;
  const docs = new Map(corpus.docs.map((d) => [d.docId, d]));
  const df = new Map<string, number>();
  const rows = corpus.chunks.map((chunk) => {
    const doc = docs.get(chunk.docId)!;
    // Title and heading count twice: they say what the chunk is about.
    const terms = tokens([doc.title, doc.title, chunk.heading, chunk.heading, chunk.text].join(' '));
    const tf = new Map<string, number>();
    for (const t of terms) tf.set(t, (tf.get(t) ?? 0) + 1);
    tf.forEach((_, t) => df.set(t, (df.get(t) ?? 0) + 1));
    return { chunk, tf, length: terms.length };
  });
  const avgLength = rows.reduce((n, r) => n + r.length, 0) / Math.max(1, rows.length);
  const index = { docs, rows, df, avgLength };
  indexes.set(corpus, index);
  return index;
}

/** Top chunks for a question, best first; empty when nothing reaches MIN_SCORE. */
export function lexicalSearch(corpus: Corpus, q: string, limit = 10, only?: (doc: KnowledgeDoc) => boolean): Hit[] {
  const index = indexFor(corpus);
  const terms = Array.from(new Set(expandQuery(q)));
  const n = index.rows.length;
  const crop = mentionedCrop(q);
  const region = regionIn(q);
  const intent = topic(q);
  const scheme = SCHEME_GUIDES.some((g) => g.slug === intent) ? 'scheme:' + intent : undefined;
  const hits = index.rows
    .map(({ chunk, tf, length }) => {
      let score = 0;
      for (const t of terms) {
        const f = tf.get(t);
        if (!f) continue;
        const df = index.df.get(t)!;
        const idf = Math.log(1 + (n - df + 0.5) / (df + 0.5));
        score += idf * ((f * (K1 + 1)) / (f + K1 * (1 - B + (B * length) / index.avgLength)));
      }
      const doc = index.docs.get(chunk.docId)!;
      if (only && !only(doc)) return { chunk, doc, score: 0 };
      // A question about one crop, state or named scheme prefers chunks about it.
      if (score && crop && doc.crop === crop) score *= 1.3;
      if (score && scheme && doc.docId === scheme) score *= 1.5;
      if (score && region && chunk.heading.includes(states[region])) score *= 1.3;
      return { chunk, doc, score };
    })
    .filter((h) => h.score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, limit);
  return hits.length && hits[0].score >= MIN_SCORE ? hits : [];
}
