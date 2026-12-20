import { calendarSource, cropKeys, crops, describe, regions, seasons, states } from './crops';
import { isGuideStale, SCHEME_GUIDES } from './schemes/schemeGuides';
import { benchmark, mspSource } from './mandi';
import { isShopping } from './shopping';

const pages = {
  weather: [
    'Farm weather',
    'Choose your town to view expected rain, heat and wind for the next five days.',
    'पाँच दिन के मौसम के लिए अपना शहर चुनें।',
    '/weather',
  ],
  schemes: [
    'Scheme finder',
    'Choose a role and goal to compare official eligibility requirements.',
    'भूमिका और ज़रूरत चुनकर योजना की पात्रता देखें।',
    '/schemes/finder',
  ],
  rentals: [
    'Equipment rentals',
    'Search by machine, location and dates. Request a total quote before confirming.',
    'मशीन, स्थान और तारीख चुनें। बुकिंग से पहले कुल किराया पूछें।',
    '/rentals',
  ],
  buy: [
    'Marketplace',
    'Browse approved listings of seeds, inputs, equipment and livestock. Check the item and the seller before paying.',
    'बीज, खाद, मशीन और पशुओं की स्वीकृत लिस्टिंग देखें। पैसे देने से पहले सामान और विक्रेता की जाँच करें।',
    '/marketplace',
  ],
  buyers: [
    'Buyer requests',
    'Search for buyer requests by crop and location, or sign in to post a requirement.',
    'फसल और स्थान से खरीदार खोजें या अपनी ज़रूरत दर्ज करें।',
    '/marketplace/requests',
  ],
  events: [
    'Agricultural melas',
    'Check event dates and organiser verification before travelling.',
    'यात्रा से पहले तारीख और आयोजक की पुष्टि करें।',
    '/events',
  ],
  livestock: [
    'Livestock guide',
    'Review the inspection checklist and verify seller details before purchase.',
    'खरीदने से पहले पशु की जाँच करें और विक्रेता की जानकारी की पुष्टि करें।',
    '/marketplace/livestock/guide',
  ],
  mandi: [
    'Mandi prices',
    'Select a commodity, market and date to compare reported prices.',
    'फसल और मंडी चुनकर भाव तथा रिपोर्ट की तारीख देखें।',
    '/mandi-prices',
  ],
  calendar: [
    'Seasonal calendar',
    'Select a state, crop and month to see reported farming windows.',
    'राज्य, फसल और महीना चुनें।',
    '/crops',
  ],
  support: [
    'Help centre',
    'Answers about signing in, listings, payments and refunds, and complaints, with Kisaan Mela’s support contact.',
    'साइन इन, लिस्टिंग, भुगतान, रिफंड और शिकायत के जवाब, और Kisaan Mela सहायता का संपर्क।',
    '/help',
  ],
  expert: [
    'Expert support',
    'I cannot confirm a diagnosis or recommend a chemical dose. Consult a local agricultural extension officer or veterinarian.',
    'रोग या दवा की पुष्टि के लिए स्थानीय कृषि विशेषज्ञ या पशु चिकित्सक से संपर्क करें।',
    '/contact',
  ],
} as const;
export const intents = [...Object.keys(pages), ...cropKeys, ...SCHEME_GUIDES.map((g) => g.slug)];
const rules: [RegExp, keyof typeof pages][] = [
  [/weather|\brain\b|forecast|temperature|मौसम|बारिश|mausam/, 'weather'],
  [/\brent(?:al)?\b|hire|किराय|ट्रैक्टर/, 'rentals'],
  [/buyer|sell|खरीद|बेच/, 'buyers'],
  [/mela|fair|event|मेला|मेले/, 'events'],
  [/buffalo|cow|goat|livestock|पशु|गाय|भैंस/, 'livestock'],
  // Also common misspellings of "scheme" (sceme, skeem, scheem). Romanised "yojana" is left to the
  // scheme-name matching, so a made-up "… Yojana" still gets "Scheme not found".
  [/\bs[ck]h?e+m(?:es?|s)?\b|scheme|subsid|योजना|सब्सिडी|ਯੋਜਨਾ|ਸਬਸਿਡੀ/, 'schemes'],
  [/price|मंडी|भाव|mandi|msp|ధర|మండి/, 'mandi'],
  [/sowing|harvest|calendar|बुवाई|कटाई|విత్త|కోత/, 'calendar'],
];
export function localIntent(question: string) {
  const q = question.toLowerCase().replace(/[-_]/g, ' ');
  if (/pesticid|dose|medicine|diagnos|insecticid|poison|disease|बीमारी|दवा|कीटनाशक|खुराक/.test(q))
    return 'expert';
  const scheme = SCHEME_GUIDES.find((g) =>
    [g.slug, g.shortName, g.name].some((n) => q.includes(n.toLowerCase().replace(/-/g, ' '))),
  );
  if (scheme) return scheme.slug;
  if (/किसान सम्मान/.test(q)) return 'pm-kisan';
  if (/फसल बीमा/.test(q)) return 'pmfby';
  if (/क्रेडिट कार्ड/.test(q)) return 'kcc';
  if (/weather|\brain\b|मौसम|बारिश/.test(q)) return 'weather';
  if (/\brent(?:al)?\b|hire|किराय/.test(q)) return 'rentals';
  if (isShopping(q)) return 'buy';
  if (/\b(otp|log ?in|sign ?in|refund|complain|complaint|grievance|customer care|helpline|help cent(re|er)|my listing|my account)\b|रिफंड|शिकायत|ओटीपी|लॉग ?इन|ਰਿਫੰਡ|ਸ਼ਿਕਾਇਤ|లాగిన్|లాగ్ ఇన్|ఓటీపీ|రీఫండ్|ఫిర్యాదు|నా ఖాతా|నా జాబితా|సహాయ కేంద్రం/.test(q)) return 'support';
  if (/buyers?|sell|खरीदार|बेच/.test(q)) return 'buyers';
  return (
    cropKeys.find((k) => new RegExp('\\b' + k + '\\b').test(q) || q.includes(crops[k][1])) ||
    rules.find(([r]) => r.test(q))?.[1]
  );
}
export type Answer = {
  text: string;
  label: string;
  href: string;
  source?: string;
  checked?: string;
  matched: boolean;
};
export function answer(
  intent: string | undefined,
  question: string,
  state: string,
  hindi: boolean,
): Answer {
  const g = SCHEME_GUIDES.find((s) => s.slug === intent);
  if (g && !isGuideStale(g))
    return {
      text: [
        hindi ? 'आधिकारिक पात्रता का अंग्रेज़ी सारांश।' : '',
        g.purpose,
        g.eligibility[0],
        g.exclusions?.length ? 'Exclusions apply. Read the guide before applying.' : '',
        g.howToApply[0],
      ]
        .filter(Boolean)
        .join(' '),
      label: g.shortName,
      href: '/schemes/' + g.slug,
      source: g.sources[0].url,
      checked: g.checkedOn,
      matched: true,
    };
  const crop = cropKeys.find((k) => k === intent);
  if (crop) {
    const [name, hi, commodity] = crops[crop];
    const region = regions.find(
      (r) => r === state || question.toLowerCase().includes(states[r].toLowerCase()),
    );
    if (/price|mandi|msp|भाव|मंडी|rate/i.test(question)) {
      const rate = benchmark(commodity);
      const params = new URLSearchParams({ commodity, ...(region ? { state: states[region] } : {}) });
      return {
        text:
          (rate ? `2026–27 MSP · ₹${rate}/quintal. ` : '') +
          (hindi
            ? 'मंडी भाव और रिपोर्ट की तारीख नीचे देखें।'
            : 'Check the dated market report below. The support price is a separate reference.'),
        label: name + ' · Mandi',
        href: '/mandi-prices?' + params,
        source: rate ? mspSource : undefined,
        matched: true,
      };
    }
    const rows = seasons.filter((r) => r.crop === crop && (!region || r.state === region));
    const text = rows
      .map(
        (r) =>
          states[r.state] +
          ' · ' +
          r.season +
          ' · ' +
          (r.sow ? (hindi ? 'बुवाई ' : 'Sow ') + describe(r.sow) + ' · ' : '') +
          (hindi ? 'कटाई ' : 'Harvest ') +
          describe(r.harvest),
      )
      .join('\n');
    return {
      text:
        (hindi ? hi : name) +
        ' · 2024–25\n' +
        (text || (hindi ? 'इस राज्य की जानकारी उपलब्ध नहीं है।' : 'No calendar entry for that state.')),
      label: name + ' calendar',
      href: '/crops/' + crop,
      source: calendarSource + '#page=' + (rows[0]?.page || 443),
      matched: !!rows.length,
    };
  }
  if (intent && Object.prototype.hasOwnProperty.call(pages, intent)) {
    const [label, en, hi, href] = pages[intent as keyof typeof pages];
    return { text: hindi ? hi : en, label, href, matched: intent !== 'expert' };
  }
  return {
    text: hindi
      ? 'पुष्ट जानकारी नहीं मिली। फसल, योजना या सेवा का नाम लिखें।'
      : 'I could not match that to a current guide. Try a crop, scheme name or service.',
    label: 'Contact support',
    href: '/contact',
    matched: false,
  };
}
