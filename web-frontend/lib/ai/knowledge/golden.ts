/**
 * Labelled retrieval questions (plan AC-22, AC-23): each on-topic question names the document that
 * answers it; off-topic questions must return nothing. Used by the tests and by the publish gate,
 * which refuses a corpus whose Recall@5 is below RECALL_TARGET.
 * Written as farmers ask, not copied from the guides. Add cases when new content is published.
 */
export const RECALL_TARGET = 0.85;

export const GOLDEN: { q: string; doc: string }[] = [
  // Schemes, English
  { q: 'How much money does PM-KISAN give every year?', doc: 'scheme:pm-kisan' },
  { q: 'Who is not eligible for the 6000 rupees farmer income support?', doc: 'scheme:pm-kisan' },
  { q: 'how to check my pm kisan instalment status', doc: 'scheme:pm-kisan' },
  { q: 'What premium do I pay for crop insurance in kharif?', doc: 'scheme:pmfby' },
  { q: 'Can a tenant farmer or sharecropper get crop insurance?', doc: 'scheme:pmfby' },
  { q: 'interest rate on kisan credit card loan', doc: 'scheme:kcc' },
  { q: 'Which documents does the bank need for a KCC?', doc: 'scheme:kcc' },
  { q: 'subsidy to replace my diesel pump with a solar pump', doc: 'scheme:pm-kusum' },
  { q: 'are kusum yojana websites asking for money fake?', doc: 'scheme:pm-kusum' },
  { q: 'loan for building a cold storage or warehouse', doc: 'scheme:aif' },
  { q: 'Agriculture Infrastructure Fund interest subvention', doc: 'scheme:aif' },
  { q: 'sell my crop online to buyers in other mandis', doc: 'scheme:e-nam' },
  { q: 'how do farmers register on e-NAM', doc: 'scheme:e-nam' },
  { q: 'support for starting a goat or poultry project', doc: 'scheme:nlm' },
  { q: 'help for my small pickle and food processing unit', doc: 'scheme:pmfme' },
  { q: 'custom hiring centre for farm machinery subsidy', doc: 'scheme:mechanisation' },
  { q: 'where can I get my soil tested and get a card', doc: 'scheme:soil-health-card' },
  { q: 'subsidy for drip or sprinkler irrigation', doc: 'scheme:pmksy' },
  { q: 'joining an organic farming cluster and certification', doc: 'scheme:pkvy' },
  // Schemes, Hindi and Punjabi
  { q: 'पीएम किसान की किस्त कितनी है?', doc: 'scheme:pm-kisan' },
  { q: 'फसल बीमा के लिए कौन से दस्तावेज चाहिए?', doc: 'scheme:pmfby' },
  { q: 'किसान क्रेडिट कार्ड पर ऋण कैसे मिलेगा?', doc: 'scheme:kcc' },
  { q: 'सोलर पंप पर कितनी सब्सिडी है?', doc: 'scheme:pm-kusum' },
  { q: 'ਫ਼ਸਲ ਬੀਮਾ ਲਈ ਅਰਜ਼ੀ ਕਿਵੇਂ ਦੇਣੀ ਹੈ?', doc: 'scheme:pmfby' },
  { q: 'ਸੂਰਜੀ ਪੰਪ ਲਈ ਸਹਾਇਤਾ', doc: 'scheme:pm-kusum' },
  { q: 'ਕਿਸਾਨ ਕ੍ਰੈਡਿਟ ਕਾਰਡ ਲਈ ਦਸਤਾਵੇਜ਼', doc: 'scheme:kcc' },
  // Crop calendars
  { q: 'When should I sow wheat in Punjab?', doc: 'calendar:wheat' },
  { q: 'harvest time for mustard in Rajasthan', doc: 'calendar:mustard' },
  { q: 'paddy transplanting months in Haryana', doc: 'calendar:rice' },
  { q: 'when is chickpea harvested in Madhya Pradesh', doc: 'calendar:gram' },
  { q: 'soybean sowing season', doc: 'calendar:soybean' },
  { q: 'cotton sowing months in Haryana', doc: 'calendar:cotton' },
  { q: 'when to plant potato in Uttar Pradesh', doc: 'calendar:potato' },
  { q: 'sugarcane harvest months in UP', doc: 'calendar:sugarcane' },
  { q: 'maize kharif sowing time', doc: 'calendar:maize' },
  { q: 'lentil masur sowing in rabi', doc: 'calendar:lentil' },
  { q: 'पंजाब में गेहूँ की बुवाई कब करें?', doc: 'calendar:wheat' },
  { q: 'सरसों की कटाई कब होती है?', doc: 'calendar:mustard' },
  { q: 'ਕਣਕ ਦੀ ਬਿਜਾਈ ਕਦੋਂ ਕਰੀਏ?', doc: 'calendar:wheat' },
  { q: 'ਝੋਨੇ ਦੀ ਵਾਢੀ ਕਦੋਂ ਹੁੰਦੀ ਹੈ?', doc: 'calendar:rice' },
];

/** Questions with no answer in the corpus: the search must abstain. */
export const OFF_TOPIC = [
  'Who won the cricket match yesterday?',
  'best smartphone under 10000',
  'how to cook chicken biryani',
  'what is the capital of France',
  'क्रिकेट मैच कौन जीता?',
  'ਅੱਜ ਫ਼ਿਲਮ ਕਿਹੜੀ ਵੇਖੀਏ?',
  // Added from the plan's evaluation (EV-082): a crop the knowledge base does not cover.
  'dragon fruit pruning schedule',
];

/**
 * Written after MIN_SCORE and the word list were calibrated on GOLDEN, and scored once without
 * tuning: 11/12 (the Hindi organic-farming question missed). A later change made for another
 * reason (boosting a scheme named in the question) brought it to 12/12, so treat the first score
 * as the honest estimate. Do not tune against these; write new held-out cases instead.
 */
export const HELD_OUT: { q: string; doc: string }[] = [
  { q: 'Do I have to pay income tax to lose PM KISAN benefit?', doc: 'scheme:pm-kisan' },
  { q: 'claim for crop damage from hailstorm insurance', doc: 'scheme:pmfby' },
  { q: 'credit card for fishery and animal husbandry farmers', doc: 'scheme:kcc' },
  { q: 'grid connected pump solarisation', doc: 'scheme:pm-kusum' },
  { q: 'credit guarantee for FPO processing plant loan', doc: 'scheme:aif' },
  { q: 'payment through UPI after selling in online mandi', doc: 'scheme:e-nam' },
  { q: 'fodder production project support', doc: 'scheme:nlm' },
  { q: 'जैविक खेती के लिए सहायता', doc: 'scheme:pkvy' },
  { q: 'ਮਿੱਟੀ ਦੀ ਜਾਂਚ ਕਿੱਥੇ ਕਰਵਾਈਏ?', doc: 'scheme:soil-health-card' },
  { q: 'rabi wheat harvest Haryana month', doc: 'calendar:wheat' },
  { q: 'आलू की बुवाई कब होती है', doc: 'calendar:potato' },
  { q: 'kapas ki buvai kab hoti hai in Madhya Pradesh cotton', doc: 'calendar:cotton' },
];
