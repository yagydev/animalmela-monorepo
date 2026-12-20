import { states } from '../crops';
import { regionIn, translator, type Language } from '../kisaan/language';
import type { Reply } from '../kisaan/respond';
import { townIn } from '../kisaan/weather';
import { relevance } from './listings';

/**
 * Equipment rental discovery for Kisaan AI (plan EP-16, AC-44–49). Searches equipment listings that
 * offer rental terms on the site (/rentals): the owner's daily rate, what it includes, the radius
 * served and the offered dates. Availability for the farmer's own dates is never confirmed here:
 * the answer links to /rentals, where requests are made. Nothing here books, quotes or pays.
 */

export type RentalFilter = { location?: string; today: string; /** One listing (24 hex characters). */ id?: string };
export type RentalRow = {
  id: string;
  name: string;
  description: string;
  location: string;
  tags: string[];
  dailyRate: number;
  radius: number;
  operator: 'Included' | 'Not included';
  fuel: 'Included' | 'Not included';
  from: string;
  until: string;
  terms: string;
};
/** Approved equipment listings with rental terms whose offered dates have not ended. */
export type RentalSource = (filter: RentalFilter) => Promise<RentalRow[]>;
export type RentalQuery = { location?: string; terms: string[]; attributes: string[] };

export const MAX_RENTALS = 5;
const SITE = 'https://www.kisaanmela.com';

const RENTAL = /\b(rent|rental|rented|hire|hiring|on rent|kiraye|kiraya|kirae)\b|किराय|किराए|ਕਿਰਾ/i;
const MACHINE: [RegExp, string][] = [
  [/\btractors?\b|ट्रैक्टर|ਟਰੈਕਟਰ/i, 'tractor'],
  [/\b(harvesters?|combines?)\b|हार्वेस्टर|कंबाइन|ਹਾਰਵੈਸਟਰ|ਕੰਬਾਈਨ/i, 'harvester'],
  [/\brotavators?\b|रोटावेटर|ਰੋਟਾਵੇਟਰ/i, 'rotavator'],
  [/\b(cultivators?|tillers?)\b|कल्टीवेटर|ਕਲਟੀਵੇਟਰ/i, 'cultivator'],
  [/\b(seed drills?|drills?)\b|सीड ड्रिल|ਸੀਡ ਡਰਿੱਲ/i, 'drill'],
  [/\bthreshers?\b|थ्रेशर|ਥਰੈਸ਼ਰ/i, 'thresher'],
  [/\bsprayers?\b|स्प्रेयर|ਸਪਰੇਅਰ/i, 'sprayer'],
  [/\b(balers?|straw)\b|बेलर|ਬੇਲਰ/i, 'baler'],
  [/\bhappy seeder\b|ਹੈਪੀ ਸੀਡਰ/i, 'happy seeder'],
  [/\b(trolleys?|trailers?)\b|ट्रॉली|ਟਰਾਲੀ/i, 'trolley'],
  [/\bjcb|excavators?|backhoe\b/i, 'jcb'],
];
/** Rental, booking or deposit wording together with a machine, or plain rental wording. */
export const isRentalQuestion = (q: string) =>
  RENTAL.test(q) || (/\b(book|booking|deposit)\b|बुक|ਬੁੱਕ/i.test(q) && MACHINE.some(([m]) => m.test(q)));

/** Size requirements such as "50 HP", "9 row", "14 feet": every one given must match. */
function attributesIn(q: string): string[] {
  return Array.from(q.toLowerCase().matchAll(/(\d+)\s*-?\s*(hp|horse ?power|row|rows|tyne|tine|feet|foot|ft)\b/g), (m) => {
    const unit = m[2].startsWith('horse') ? 'hp' : m[2].replace(/s$/, '').replace(/^(foot|ft)$/, 'feet').replace('tine', 'tyne');
    return m[1] + ' ' + unit;
  });
}
const squash = (s: string) =>
  s
    .toLowerCase()
    .replace(/horse ?power/g, 'hp')
    .replace(/\b(rows|tines|tynes)\b/g, (w) => w.replace(/e?s$/, '').replace('tine', 'tyne'))
    .replace(/\b(ft|foot)\b/g, 'feet')
    .replace(/(\d)\s*-?\s*(hp|row|tyne|feet)/g, '$1 $2');

/** Machine, size and place come from the question; the farmer's confirmed place fills a gap. */
export function rentalQuery(q: string, place?: { district?: string; state?: string }): RentalQuery {
  const region = regionIn(q);
  const location =
    townIn(q) || (region ? states[region] : undefined) || place?.district || (place?.state ? states[place.state as keyof typeof states] : undefined);
  const terms = MACHINE.filter(([m]) => m.test(q)).map(([, term]) => term);
  return { location: location || undefined, terms, attributes: attributesIn(q) };
}

/** Rentals that match the machine and every size given, most relevant first, then the lower rate. */
export async function searchRentals(source: RentalSource, query: RentalQuery, today: string): Promise<RentalRow[]> {
  const rows = await source({ location: query.location, today });
  return rows
    .filter((r) => r.dailyRate > 0 && r.until >= today)
    .filter((r) => {
      const text = squash([r.name, r.description, r.tags.join(' ')].join(' '));
      return query.attributes.every((a) => text.includes(a));
    })
    .map((row) => ({ row, score: relevance(row, query.terms) }))
    .filter((s) => s.score > 0)
    .sort((a, b) => b.score - a.score || a.row.dailyRate - b.row.dailyRate)
    .slice(0, MAX_RENTALS)
    .map((s) => s.row);
}

const rupees = (n: number) => '₹' + n.toLocaleString('en-IN');
const IST = (now: Date) => new Date(now.getTime() + 330 * 60000).toISOString().slice(0, 16).replace('T', ' ') + ' IST';
export const indiaToday = (now = new Date()) => new Date(now.getTime() + 330 * 60000).toISOString().slice(0, 10);

/** Asked when neither the question nor the profile gives a place (AC-45). Free: no model call. */
export function askPlace(lang: Language): Reply {
  return {
    matched: false,
    label: translator(lang)('Equipment rentals', 'मशीन किराया', 'ਮਸ਼ੀਨ ਕਿਰਾਇਆ'),
    href: '/rentals',
    text: translator(lang)(
      'Which district or town do you need the machine in? Ask again with the place, for example “tractor on rent in Ludhiana”.',
      'मशीन किस ज़िले या शहर में चाहिए? जगह के साथ फिर पूछें, जैसे “लुधियाना में किराये पर ट्रैक्टर”।',
      'ਮਸ਼ੀਨ ਕਿਸ ਜ਼ਿਲ੍ਹੇ ਜਾਂ ਸ਼ਹਿਰ ਵਿੱਚ ਚਾਹੀਦੀ ਹੈ? ਥਾਂ ਨਾਲ ਦੁਬਾਰਾ ਪੁੱਛੋ, ਜਿਵੇਂ “ਲੁਧਿਆਣਾ ਵਿੱਚ ਕਿਰਾਏ ਉੱਤੇ ਟਰੈਕਟਰ”।',
    ),
  };
}

export function rentalReply(rows: RentalRow[], query: RentalQuery, lang: Language, now = new Date()): Reply {
  const t = translator(lang);
  const label = t('Equipment rentals', 'मशीन किराया', 'ਮਸ਼ੀਨ ਕਿਰਾਇਆ');
  if (!rows.length)
    return {
      matched: false,
      label,
      href: '/rentals',
      text: t(
        `No machine on KisaanMela is offered for rent that matches this${query.location ? ` in ${query.location}` : ''} right now. Search other places or dates on the rentals page.`,
        `अभी KisaanMela पर${query.location ? ` ${query.location} में` : ''} इससे मिलती कोई मशीन किराये पर नहीं है। किराया पेज पर दूसरी जगह या तारीख खोजें।`,
        `ਹੁਣ KisaanMela ਉੱਤੇ${query.location ? ` ${query.location} ਵਿੱਚ` : ''} ਇਸ ਨਾਲ ਮਿਲਦੀ ਕੋਈ ਮਸ਼ੀਨ ਕਿਰਾਏ ਉੱਤੇ ਨਹੀਂ ਹੈ। ਕਿਰਾਇਆ ਪੰਨੇ ਉੱਤੇ ਹੋਰ ਥਾਂ ਜਾਂ ਤਾਰੀਖ ਖੋਜੋ।`,
        `ప్రస్తుతం KisaanMelaలో${query.location ? ` ${query.location}లో` : ''} దీనికి సరిపోయే అద్దె యంత్రం లేదు. అద్దె పేజీలో వేరే ప్రదేశాలు లేదా తేదీలు వెతకండి.`,
      ),
    };
  const yes = (v: string) => (v === 'Included' ? t('included', 'शामिल', 'ਸ਼ਾਮਲ') : t('not included', 'शामिल नहीं', 'ਸ਼ਾਮਲ ਨਹੀਂ'));
  const lines = rows.map((r) => {
    const deposit = /deposit|advance|security|जमा|एडवांस|ਜਮ੍ਹਾਂ|ਐਡਵਾਂਸ/i.test(r.terms)
      ? ''
      : t(' Deposit: not stated in the listing.', ' जमा राशि: लिस्टिंग में नहीं दी गई।', ' ਜਮ੍ਹਾਂ ਰਕਮ: ਲਿਸਟਿੰਗ ਵਿੱਚ ਨਹੀਂ ਦਿੱਤੀ।');
    return (
      t(
        `${r.name}: ${rupees(r.dailyRate)} per day, ${r.location}, operator ${yes(r.operator)}, fuel ${yes(r.fuel)}, serves up to ${r.radius} km, offered ${r.from} to ${r.until}.`,
        `${r.name}: ${rupees(r.dailyRate)} प्रति दिन, ${r.location}, ऑपरेटर ${yes(r.operator)}, ईंधन ${yes(r.fuel)}, ${r.radius} किमी तक, ${r.from} से ${r.until} तक उपलब्ध बताया गया।`,
        `${r.name}: ${rupees(r.dailyRate)} ਪ੍ਰਤੀ ਦਿਨ, ${r.location}, ਆਪਰੇਟਰ ${yes(r.operator)}, ਤੇਲ ${yes(r.fuel)}, ${r.radius} ਕਿਲੋਮੀਟਰ ਤੱਕ, ${r.from} ਤੋਂ ${r.until} ਤੱਕ ਦੱਸਿਆ ਗਿਆ।`,
        `${r.name}: రోజుకు ${rupees(r.dailyRate)}, ${r.location}, ఆపరేటర్ ${yes(r.operator)}, ఇంధనం ${yes(r.fuel)}, ${r.radius} కి.మీ. వరకు, ${r.from} నుండి ${r.until} వరకు అందుబాటులో ఉన్నట్లు పేర్కొన్నారు.`,
      ) +
      t(' Owner’s terms: ', ' मालिक की शर्तें: ', ' ਮਾਲਕ ਦੀਆਂ ਸ਼ਰਤਾਂ: ') +
      '“' + r.terms.slice(0, 200) + '”.' +
      deposit +
      ` ${SITE}/marketplace/equipment/${r.id}`
    );
  });
  return {
    matched: true,
    label,
    href: '/rentals',
    source: t('KisaanMela rental listings', 'KisaanMela किराया लिस्टिंग', 'KisaanMela ਕਿਰਾਇਆ ਲਿਸਟਿੰਗ'),
    checked: IST(now),
    text: [
      ...lines,
      t(
        `Availability for your dates is not confirmed: other farmers may have booked these days. Request your dates and get the total quote on ${SITE}/rentals. KisaanMela AI cannot book or pay.`,
        `आपकी तारीखों पर मशीन मिलने की पुष्टि नहीं है: दूसरे किसान ये दिन बुक कर चुके हो सकते हैं। ${SITE}/rentals पर तारीख भेजें और कुल किराया पूछें। KisaanMela AI बुकिंग या भुगतान नहीं कर सकता।`,
        `ਤੁਹਾਡੀਆਂ ਤਾਰੀਖਾਂ ਉੱਤੇ ਮਸ਼ੀਨ ਮਿਲਣ ਦੀ ਪੁਸ਼ਟੀ ਨਹੀਂ ਹੈ: ਹੋਰ ਕਿਸਾਨ ਇਹ ਦਿਨ ਬੁੱਕ ਕਰ ਚੁੱਕੇ ਹੋ ਸਕਦੇ ਹਨ। ${SITE}/rentals ਉੱਤੇ ਤਾਰੀਖਾਂ ਭੇਜੋ ਅਤੇ ਕੁੱਲ ਕਿਰਾਇਆ ਪੁੱਛੋ। KisaanMela AI ਬੁਕਿੰਗ ਜਾਂ ਭੁਗਤਾਨ ਨਹੀਂ ਕਰ ਸਕਦਾ।`,
        `మీ తేదీలకు యంత్రం అందుబాటులో ఉందని నిర్ధారణ కాలేదు: ఇతర రైతులు ఈ రోజులు బుక్ చేసి ఉండవచ్చు. ${SITE}/rentals లో మీ తేదీలు పంపి మొత్తం అద్దె అడగండి. KisaanMela AI బుక్ చేయలేదు, చెల్లించలేదు.`,
      ),
    ].join('\n'),
  };
}

/** Asks for a place when none is known; a failed source says rentals are unavailable. */
export async function findRentals(source: RentalSource, query: RentalQuery, lang: Language, now = new Date()): Promise<Reply> {
  if (!query.location) return askPlace(lang);
  try {
    return rentalReply(await searchRentals(source, query, indiaToday(now)), query, lang, now);
  } catch {
    return {
      matched: false,
      label: translator(lang)('Equipment rentals', 'मशीन किराया', 'ਮਸ਼ੀਨ ਕਿਰਾਇਆ'),
      href: '/rentals',
      text: translator(lang)(
        'Rentals could not be loaded right now. Open the rentals page to search.',
        'अभी किराया लिस्टिंग लोड नहीं हो सकीं। खोजने के लिए किराया पेज खोलें।',
        'ਹੁਣ ਕਿਰਾਇਆ ਲਿਸਟਿੰਗ ਲੋਡ ਨਹੀਂ ਹੋ ਸਕੀਆਂ। ਖੋਜਣ ਲਈ ਕਿਰਾਇਆ ਪੰਨਾ ਖੋਲ੍ਹੋ।',
      ),
    };
  }
}
