import { SCHEME_GUIDES, isGuideStale, type SchemeGuide } from '../schemes/schemeGuides';
import { translator, type Language } from './language';

const summaries: Record<string, [string, string]> = {
  'pm-kisan': [
    'खेती योग्य भूमि अपने नाम वाले किसान परिवारों के लिए आय सहायता। अपवाद लागू हैं। पोर्टल या सेवा केंद्र पर आवेदन करें।',
    'ਆਪਣੇ ਨਾਮ ਖੇਤੀਯੋਗ ਜ਼ਮੀਨ ਵਾਲੇ ਕਿਸਾਨ ਪਰਿਵਾਰਾਂ ਲਈ ਆਮਦਨ ਸਹਾਇਤਾ। ਅਪਵਾਦ ਲਾਗੂ ਹਨ। ਪੋਰਟਲ ਜਾਂ ਸੇਵਾ ਕੇਂਦਰ ਵਿੱਚ ਅਰਜ਼ੀ ਦਿਓ।',
  ],
  pmfby: [
    'अधिसूचित क्षेत्र और फसल के लिए फसल बीमा। पात्र बटाईदार और किरायेदार भी आवेदन कर सकते हैं। पोर्टल या सेवा केंद्र पर अंतिम तिथि जाँचें।',
    'ਅਧਿਸੂਚਿਤ ਖੇਤਰ ਤੇ ਫ਼ਸਲ ਲਈ ਬੀਮਾ। ਯੋਗ ਹਿੱਸੇਦਾਰ ਅਤੇ ਠੇਕੇਦਾਰ ਕਿਸਾਨ ਵੀ ਅਰਜ਼ੀ ਦੇ ਸਕਦੇ ਹਨ। ਪੋਰਟਲ ਜਾਂ ਸੇਵਾ ਕੇਂਦਰ ਤੋਂ ਆਖਰੀ ਮਿਤੀ ਪੁੱਛੋ।',
  ],
  kcc: [
    'किसान क्रेडिट कार्ड से खेती के लिए ऋण मिल सकता है। बैंक से पात्रता और सीमा जाँचें।',
    'ਕਿਸਾਨ ਕ੍ਰੈਡਿਟ ਕਾਰਡ ਰਾਹੀਂ ਖੇਤੀ ਲਈ ਕਰਜ਼ਾ ਮਿਲ ਸਕਦਾ ਹੈ। ਬੈਂਕ ਤੋਂ ਯੋਗਤਾ ਅਤੇ ਹੱਦ ਪੁੱਛੋ।',
  ],
  'pm-kusum': [
    'सौर पंप और कृषि ऊर्जा सहायता के लिए राज्य की एजेंसी से आवेदन की जानकारी लें।',
    'ਸੂਰਜੀ ਪੰਪ ਅਤੇ ਖੇਤੀ ਊਰਜਾ ਸਹਾਇਤਾ ਲਈ ਸੂਬੇ ਦੀ ਏਜੰਸੀ ਤੋਂ ਅਰਜ਼ੀ ਦੀ ਜਾਣਕਾਰੀ ਲਵੋ।',
  ],
  aif: [
    'भंडारण और प्रसंस्करण जैसी कृषि सुविधाओं के लिए ऋण सहायता। बैंक से शर्तें पूछें।',
    'ਭੰਡਾਰਨ ਅਤੇ ਪ੍ਰੋਸੈਸਿੰਗ ਵਰਗੀਆਂ ਖੇਤੀ ਸਹੂਲਤਾਂ ਲਈ ਕਰਜ਼ਾ ਸਹਾਇਤਾ। ਬੈਂਕ ਤੋਂ ਸ਼ਰਤਾਂ ਪੁੱਛੋ।',
  ],
  'e-nam': [
    'मंडी में ऑनलाइन व्यापार के लिए ई-नाम पर किसान पंजीकरण देखें।',
    'ਮੰਡੀ ਵਿੱਚ ਆਨਲਾਈਨ ਵਪਾਰ ਲਈ ਈ-ਨਾਮ ਉੱਤੇ ਕਿਸਾਨ ਰਜਿਸਟ੍ਰੇਸ਼ਨ ਵੇਖੋ।',
  ],
  nlm: [
    'पशुपालन और चारा उद्यमों के लिए राष्ट्रीय पशुधन मिशन की पात्रता जाँचें।',
    'ਪਸ਼ੂ ਪਾਲਣ ਅਤੇ ਚਾਰਾ ਉੱਦਮਾਂ ਲਈ ਰਾਸ਼ਟਰੀ ਪਸ਼ੂਧਨ ਮਿਸ਼ਨ ਦੀ ਯੋਗਤਾ ਵੇਖੋ।',
  ],
  pmfme: [
    'सूक्ष्म खाद्य प्रसंस्करण इकाइयों की सहायता के लिए राज्य की शर्तें जाँचें।',
    'ਛੋਟੀਆਂ ਫੂਡ ਪ੍ਰੋਸੈਸਿੰਗ ਇਕਾਈਆਂ ਲਈ ਸੂਬੇ ਦੀਆਂ ਸ਼ਰਤਾਂ ਵੇਖੋ।',
  ],
  mechanisation: [
    'मशीन और किराया केंद्र सहायता के लिए राज्य कृषि विभाग से पूछें।',
    'ਮਸ਼ੀਨਾਂ ਅਤੇ ਕਿਰਾਇਆ ਕੇਂਦਰਾਂ ਦੀ ਸਹਾਇਤਾ ਲਈ ਸੂਬੇ ਦੇ ਖੇਤੀ ਵਿਭਾਗ ਤੋਂ ਪੁੱਛੋ।',
  ],
  'soil-health-card': [
    'मिट्टी जाँच और फसल के अनुसार सुझाव के लिए स्थानीय कृषि कार्यालय से संपर्क करें।',
    'ਮਿੱਟੀ ਜਾਂਚ ਅਤੇ ਫ਼ਸਲ ਅਨੁਸਾਰ ਸੁਝਾਅ ਲਈ ਸਥਾਨਕ ਖੇਤੀ ਦਫ਼ਤਰ ਨਾਲ ਸੰਪਰਕ ਕਰੋ।',
  ],
  pmksy: [
    'सिंचाई सहायता की उपलब्धता और राज्य के नियम कृषि विभाग से पूछें।',
    'ਸਿੰਚਾਈ ਸਹਾਇਤਾ ਅਤੇ ਸੂਬੇ ਦੇ ਨਿਯਮ ਖੇਤੀ ਵਿਭਾਗ ਤੋਂ ਪੁੱਛੋ।',
  ],
  pkvy: [
    'जैविक खेती समूहों के लिए सहायता की शर्तें स्थानीय कृषि कार्यालय से पूछें।',
    'ਜੈਵਿਕ ਖੇਤੀ ਸਮੂਹਾਂ ਦੀ ਸਹਾਇਤਾ ਦੀਆਂ ਸ਼ਰਤਾਂ ਸਥਾਨਕ ਖੇਤੀ ਦਫ਼ਤਰ ਤੋਂ ਪੁੱਛੋ।',
  ],
};
const papers: Record<string, [string, string]> = {
  'pm-kisan': ['आधार, भूमि के कागज़ और बचत बैंक खाता।', 'ਆਧਾਰ, ਜ਼ਮੀਨ ਦੇ ਕਾਗਜ਼ ਅਤੇ ਬੱਚਤ ਬੈਂਕ ਖਾਤਾ।'],
  pmfby: [
    'फोटो, बैंक पासबुक, पहचान और पता प्रमाण, मान्य भूमि या किराया दस्तावेज और फसल घोषणा।',
    'ਫੋਟੋ, ਬੈਂਕ ਪਾਸਬੁੱਕ, ਪਛਾਣ ਤੇ ਪਤੇ ਦਾ ਸਬੂਤ, ਜ਼ਮੀਨ ਜਾਂ ਠੇਕੇ ਦੇ ਮੰਨੇ ਦਸਤਾਵੇਜ਼ ਅਤੇ ਫ਼ਸਲ ਘੋਸ਼ਣਾ।',
  ],
  kcc: [
    'आवेदन, फोटो, पहचान और पता प्रमाण, भूमि और फसल विवरण। बैंक से पूरी सूची लें।',
    'ਅਰਜ਼ੀ, ਫੋਟੋ, ਪਛਾਣ ਤੇ ਪਤਾ, ਜ਼ਮੀਨ ਅਤੇ ਫ਼ਸਲ ਵੇਰਵਾ। ਬੈਂਕ ਤੋਂ ਪੂਰੀ ਸੂਚੀ ਲਵੋ।',
  ],
};
export function guideFor(q: string) {
  const terms = Array.from(new Set(q.toLowerCase().match(/[a-z]{4,}/g) || [])).filter(
    (t) =>
      ![
        'what',
        'which',
        'have',
        'when',
        'about',
        'with',
        'from',
        'that',
        'this',
        'does',
        'scheme',
        'apply',
        'farmer',
        'farmers',
      ].includes(t),
  );
  const ranked = SCHEME_GUIDES.filter((g) => !isGuideStale(g))
    .map((g) => {
      const corpus = [g.name, g.purpose, ...g.benefits, ...g.eligibility].join(' ').toLowerCase();
      const score = terms.filter((t) => corpus.includes(t)).length;
      return { score, slug: g.slug };
    })
    .sort((a, b) => b.score - a.score);
  return ranked[0]?.score >= 2 && ranked[0].score > ranked[1]?.score ? ranked[0].slug : undefined;
}
export function passages(g: SchemeGuide, q: string, lang: Language): string[] {
  const docs = /document|papers|proof|दस्तावेज|कागज|कागज़|ਦਸਤਾਵੇਜ਼|ਕਾਗਜ਼/i.test(q);
  if (lang === 'te')
    // No reviewed Telugu scheme summaries yet: give the English facts, labelled as such.
    return ['అధికారిక వివరాల ఆంగ్ల సారాంశం:', ...passages(g, q, 'en')];
  if (lang !== 'en') {
    const t = translator(lang);
    const lines = docs ? papers[g.slug] : summaries[g.slug];
    return [
      lines?.[lang === 'hi' ? 0 : 1],
      t(
        '',
        'पूरी शर्तें और दस्तावेज आधिकारिक स्रोत पर जाँचें।',
        'ਪੂਰੀਆਂ ਸ਼ਰਤਾਂ ਅਤੇ ਦਸਤਾਵੇਜ਼ ਅਧਿਕਾਰਤ ਸਰੋਤ ਉੱਤੇ ਵੇਖੋ।',
      ),
    ].filter((x): x is string => !!x);
  }
  if (docs)
    return g.documents?.length
      ? g.documents
      : ['Check the current document list with the official provider.'];
  if (/apply|application|register/i.test(q)) return g.howToApply;
  if (/benefits?|amount/i.test(q)) return g.benefits;
  if (/eligib|qualify|who can|tenant/i.test(q))
    return [...g.eligibility, ...(g.exclusions || []).map((x) => 'Exclusion · ' + x)];
  return [g.purpose, g.eligibility[0], g.howToApply[0]].filter(Boolean);
}

// The generator can only compose a cited answer from retrieved excerpts.
// Keep complete lists for procedures, exclusions and required documents.
export function evidence(g: SchemeGuide, lang: Language) {
  if (lang === 'te') return evidence(g, 'en');
  if (lang !== 'en')
    return Array.from(new Set([...passages(g, '', lang), ...passages(g, 'documents', lang)]));
  return Array.from(
    new Set([
      g.purpose,
      ...g.benefits,
      ...g.eligibility,
      ...(g.exclusions || []).map((x) => 'Exclusion · ' + x),
      ...(g.documents || []).map((x) => 'Document · ' + x),
      ...g.howToApply,
    ]),
  );
}
