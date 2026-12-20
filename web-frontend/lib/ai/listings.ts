import { crops, states, type Crop } from '../crops';
import { mentionedCrop, regionIn, translator, type Language } from '../kisaan/language';
import type { Reply } from '../kisaan/respond';
import { townIn } from '../kisaan/weather';

/**
 * Marketplace discovery for Kisaan AI (plan EP-15, AC-32–37). Searches the site's own approved,
 * unexpired listings and returns them as checked facts: the exact recorded price, the recorded
 * quantity (or that it is not confirmed), the place, a link to the listing, and "Sponsored" for
 * paid boosts. Sponsorship never changes the order. Nothing here buys, pays, books or contacts.
 */

export type ListingCategory = 'product' | 'equipment' | 'livestock';
export const LISTING_CATEGORIES: ListingCategory[] = ['product', 'equipment', 'livestock'];

/** What a listing search may filter on. All filters are applied by the source, not by the model. */
export type ListingFilter = { category?: ListingCategory; maxPrice?: number; location?: string; /** One listing (24 hex characters). */ id?: string };
export type ListingQuery = ListingFilter & { terms: string[] };

/** One approved listing as the source returns it, without seller contact details. */
export type ListingRow = {
  id: string;
  name: string;
  description: string;
  category: ListingCategory;
  price: number;
  unit?: string;
  quantity?: number | null;
  location: string;
  tags: string[];
  /** A paid boost (boostedUntil in the future): shown as "Sponsored". */
  sponsored: boolean;
};

/** Reads approved, unexpired listings matching the filter. Tests use an in-memory one. */
export type ListingSource = (filter: ListingFilter) => Promise<ListingRow[]>;

/** At most this many listings reach one answer. */
export const MAX_LISTINGS = 5;
const SITE = 'https://www.kisaanmela.com';

export { isShopping } from '../shopping';

const EQUIPMENT =
  /\b(tractors?|harvesters?|rotavators?|cultivators?|sprayers?|drills?|threshers?|ploughs?|plows?|tillers?|trolleys?|machines?|machinery|pumps?|implements?|equipment)\b|ट्रैक्टर|मशीन|थ्रेशर|ਟਰੈਕਟਰ|ਮਸ਼ੀਨ/i;
const LIVESTOCK = /\b(cows?|buffalo(es)?|goats?|sheep|calf|calves|bulls?|cattle|livestock|heifers?)\b|गाय|भैंस|बकरी|बछ|पशु|ਗਾਂ|ਮੱਝ|ਬੱਕਰੀ|ਵੱਛ|ਪਸ਼ੂ/i;

/** Hindi and Punjabi words for things farmers list, so they match English listing names. */
const WORDS: [RegExp, string[]][] = [
  [/बीज|ਬੀਜ|\bbeej\b/i, ['seed']],
  [/खाद|उर्वरक|ਖਾਦ|\bkhaad\b/i, ['fertilizer', 'manure', 'compost']],
  [/ट्रैक्टर|ਟਰੈਕਟਰ/, ['tractor']],
  [/गाय|ਗਾਂ/, ['cow']],
  [/भैंस|ਮੱਝ/, ['buffalo']],
  [/बकरी|ਬੱਕਰੀ/, ['goat']],
  [/सब्ज़ी|सब्जी|ਸਬਜ਼ੀ/, ['vegetable']],
  [/जैविक|ਜੈਵਿਕ/, ['organic']],
];
const STOP = new Set(
  'buy buying purchase sale want need looking find show get some any the for and with near from under below within upto less than rupees rs inr price prices cheap cheapest best good available listing listings kisaanmela please can you me my our i a an to of in on at is are kg per kharid kharidna kharidne chahiye chaiye mujhe hai ka ki ke ko se mein tak budget maximum max'.split(
    ' ',
  ),
);

/** A budget in the question: "under ₹500", "below 500", "500 से कम", "₹500 tak", "budget 500". */
export function budgetIn(q: string): number | undefined {
  const m =
    q.match(/(?:under|below|less than|within|up ?to|max(?:imum)?|budget(?: of)?)\s*(?:rs\.?|₹|inr)?\s*([\d,]+)/i) ??
    q.match(/(?:₹|rs\.?\s*)?([\d,]+)\s*(?:rupees?|रुपये|रुपए|रु\.?|ਰੁਪਏ)?\s*(?:से कम|तक|के अंदर|ਤੋਂ ਘੱਟ|ਤੱਕ|tak|se kam)/i);
  const n = m ? Number(m[1].replace(/,/g, '')) : NaN;
  return Number.isFinite(n) && n > 0 ? n : undefined;
}

/** The listing search a shopping question asks for. The model never writes the filter. */
export function listingQuery(q: string): ListingQuery {
  const crop = mentionedCrop(q) as Crop | undefined;
  const town = townIn(q);
  const region = regionIn(q);
  const location = town || (region ? states[region] : undefined);
  const terms = new Set<string>();
  const latin = q
    .toLowerCase()
    .replace(/[^a-z\s-]/g, ' ')
    .split(/[\s-]+/)
    .filter((w) => w.length >= 3 && !STOP.has(w) && w !== location?.toLowerCase());
  latin.forEach((w) => terms.add(w.replace(/(?<=[a-z]{3})(es|s)$/, '')));
  for (const [pattern, words] of WORDS) if (pattern.test(q)) words.forEach((w) => terms.add(w));
  if (crop) {
    terms.add(crop);
    terms.add(crops[crop][1]);
  }
  if (region) states[region].toLowerCase().split(' ').forEach((w) => terms.delete(w));
  const category: ListingCategory | undefined = EQUIPMENT.test(q)
    ? 'equipment'
    : LIVESTOCK.test(q)
      ? 'livestock'
      : crop || terms.has('seed') || terms.has('fertilizer')
        ? 'product'
        : undefined;
  return { category, maxPrice: budgetIn(q), location, terms: Array.from(terms) };
}

/**
 * How well a listing matches the search terms: name counts most, then tags, then description.
 * Sponsorship is not part of it (AC-36).
 */
export function relevance(row: Pick<ListingRow, 'name' | 'tags' | 'description'>, terms: string[]): number {
  if (!terms.length) return 1;
  const name = row.name.toLowerCase();
  const tags = row.tags.join(' ').toLowerCase();
  const description = row.description.toLowerCase();
  return terms.reduce(
    (score, t) => score + (name.includes(t) ? 3 : 0) + (tags.includes(t) ? 2 : 0) + (description.includes(t) ? 1 : 0),
    0,
  );
}

/** Listings that match the query, most relevant first; ties go to the lower price. */
export async function searchListings(source: ListingSource, query: ListingQuery): Promise<ListingRow[]> {
  const { terms, ...filter } = query;
  const rows = await source(filter);
  return rows
    .filter(
      (r) =>
        r.price > 0 &&
        (!filter.category || r.category === filter.category) &&
        (filter.maxPrice === undefined || r.price <= filter.maxPrice),
    )
    .map((row) => ({ row, score: relevance(row, terms) }))
    .filter((s) => s.score > 0)
    .sort((a, b) => b.score - a.score || a.row.price - b.row.price)
    .slice(0, MAX_LISTINGS)
    .map((s) => s.row);
}

export const listingHref = (r: Pick<ListingRow, 'category' | 'id'>) => `/marketplace/${r.category}/${r.id}`;
const rupees = (n: number) => '₹' + n.toLocaleString('en-IN');
const IST = (now: Date) => new Date(now.getTime() + 330 * 60000).toISOString().slice(0, 16).replace('T', ' ') + ' IST';

/** The listings as one checked fact, with each listing's own link. */
export function listingReply(rows: ListingRow[], query: ListingQuery, lang: Language, now = new Date()): Reply {
  const t = translator(lang);
  const all = query.category ? `/marketplace/${query.category}` : '/marketplace';
  const label = t('KisaanMela listings', 'KisaanMela लिस्टिंग', 'KisaanMela ਲਿਸਟਿੰਗ');
  if (!rows.length)
    return {
      matched: false,
      label,
      href: all,
      text: t(
        'No approved listing on KisaanMela matches this right now' +
          (query.maxPrice ? ` within ${rupees(query.maxPrice)}` : '') +
          (query.location ? ` in ${query.location}` : '') +
          '. See all listings, or ask again with other words.',
        'अभी KisaanMela पर इससे मिलती कोई स्वीकृत लिस्टिंग नहीं है' +
          (query.maxPrice ? ` (${rupees(query.maxPrice)} तक)` : '') +
          (query.location ? ` (${query.location})` : '') +
          '। सभी लिस्टिंग देखें या दूसरे शब्दों में पूछें।',
        'ਹੁਣ KisaanMela ਉੱਤੇ ਇਸ ਨਾਲ ਮਿਲਦੀ ਕੋਈ ਮਨਜ਼ੂਰ ਲਿਸਟਿੰਗ ਨਹੀਂ ਹੈ' +
          (query.maxPrice ? ` (${rupees(query.maxPrice)} ਤੱਕ)` : '') +
          (query.location ? ` (${query.location})` : '') +
          '। ਸਾਰੀਆਂ ਲਿਸਟਿੰਗ ਵੇਖੋ ਜਾਂ ਹੋਰ ਸ਼ਬਦਾਂ ਨਾਲ ਪੁੱਛੋ।',
        'ప్రస్తుతం KisaanMelaలో దీనికి సరిపోయే ఆమోదించిన జాబితా లేదు' +
          (query.maxPrice ? ` (${rupees(query.maxPrice)} లోపు)` : '') +
          (query.location ? ` (${query.location})` : '') +
          '. అన్ని జాబితాలు చూడండి, లేదా వేరే మాటలతో అడగండి.',
      ),
    };
  const lines = rows.map((r) => {
    const price = rupees(r.price) + (r.unit ? t(` per ${r.unit}`, ` प्रति ${r.unit}`, ` ਪ੍ਰਤੀ ${r.unit}`, ` ఒక్కో ${r.unit}కు`) : '');
    const stock =
      typeof r.quantity === 'number' && r.quantity > 0
        ? t(
            `${r.quantity}${r.unit ? ' ' + r.unit : ''} listed by the seller`,
            `विक्रेता ने ${r.quantity}${r.unit ? ' ' + r.unit : ''} बताया है`,
            `ਵਿਕਰੇਤਾ ਨੇ ${r.quantity}${r.unit ? ' ' + r.unit : ''} ਦੱਸਿਆ ਹੈ`,
            `అమ్మకందారు ${r.quantity}${r.unit ? ' ' + r.unit : ''} అని పేర్కొన్నారు`,
          )
        : t('quantity not confirmed by the seller', 'मात्रा की पुष्टि नहीं', 'ਮਾਤਰਾ ਦੀ ਪੁਸ਼ਟੀ ਨਹੀਂ');
    const sponsored = r.sponsored ? t(' (Sponsored)', ' (प्रायोजित)', ' (ਸਪਾਂਸਰਡ)') : '';
    return `${r.name}${sponsored}: ${price}, ${r.location}, ${stock}. ${SITE}${listingHref(r)}`;
  });
  return {
    matched: true,
    label,
    href: all,
    source: t('Approved KisaanMela listings', 'स्वीकृत KisaanMela लिस्टिंग', 'ਮਨਜ਼ੂਰ KisaanMela ਲਿਸਟਿੰਗ'),
    checked: IST(now),
    text: [
      ...lines,
      t(
        'Prices and quantities are what sellers listed. Check the animal or item and the seller before paying; KisaanMela AI cannot buy, pay or book.',
        'भाव और मात्रा विक्रेता के बताए हुए हैं। पैसे देने से पहले सामान और विक्रेता की जाँच करें; KisaanMela AI खरीद, भुगतान या बुकिंग नहीं कर सकता।',
        'ਭਾਅ ਅਤੇ ਮਾਤਰਾ ਵਿਕਰੇਤਾ ਦੇ ਦੱਸੇ ਹੋਏ ਹਨ। ਪੈਸੇ ਦੇਣ ਤੋਂ ਪਹਿਲਾਂ ਸਮਾਨ ਅਤੇ ਵਿਕਰੇਤਾ ਦੀ ਜਾਂਚ ਕਰੋ; KisaanMela AI ਖਰੀਦ, ਭੁਗਤਾਨ ਜਾਂ ਬੁਕਿੰਗ ਨਹੀਂ ਕਰ ਸਕਦਾ।',
      ),
    ].join('\n'),
  };
}

/** Searches and formats; a failed source says the listings are unavailable instead of guessing. */
export async function findListings(source: ListingSource, query: ListingQuery, lang: Language, now = new Date()) {
  try {
    return listingReply(await searchListings(source, query), query, lang, now);
  } catch {
    const t = translator(lang);
    return {
      matched: false,
      label: t('KisaanMela listings', 'KisaanMela लिस्टिंग', 'KisaanMela ਲਿਸਟਿੰਗ'),
      href: '/marketplace',
      text: t(
        'Listings could not be loaded right now. Open the marketplace to search them.',
        'अभी लिस्टिंग लोड नहीं हो सकीं। खोजने के लिए मार्केटप्लेस खोलें।',
        'ਹੁਣ ਲਿਸਟਿੰਗ ਲੋਡ ਨਹੀਂ ਹੋ ਸਕੀਆਂ। ਖੋਜਣ ਲਈ ਮਾਰਕੀਟਪਲੇਸ ਖੋਲ੍ਹੋ।',
      ),
    } satisfies Reply;
  }
}
