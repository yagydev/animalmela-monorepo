const handbook =
  'https://www.nddb.coop/sites/default/files/handbook_of_good_dairy_husbandry_practices_low.pdf#page=2';
export const breedGuides = [
  {
    id: 'murrah',
    filter: 'Murrah',
    animal: 'buffalo',
    name: ['Murrah', 'मुर्रा', 'ਮੁਰਾਹ'],
    traits: [
      'Dark coat and tightly curled horns.',
      'गहरा रंग और कसकर मुड़े हुए सींग।',
      'ਗੂੜ੍ਹਾ ਰੰਗ ਅਤੇ ਕੱਸ ਕੇ ਮੁੜੇ ਸਿੰਗ।',
    ],
    question: [
      'Can I see recent milk collection slips with fat readings for this buffalo?',
      'क्या इस भैंस के दूध की हाल की पर्चियाँ वसा प्रतिशत सहित देख सकता हूँ?',
      'ਕੀ ਮੈਂ ਇਸ ਮੱਝ ਦੀਆਂ ਫੈਟ ਸਮੇਤ ਦੁੱਧ ਦੀਆਂ ਤਾਜ਼ਾ ਪਰਚੀਆਂ ਵੇਖ ਸਕਦਾ ਹਾਂ?',
    ],
    source: 'https://nddb.coop/sites/default/files/pdfs/NDDB-WB_05-05-17.pdf#page=49',
  },
  {
    id: 'gir',
    filter: 'Gir',
    animal: 'cow',
    name: ['Gir', 'गिर', 'ਗਿਰ'],
    traits: [
      'Gujarat cattle with long, hanging ears and often a reddish coat.',
      'गुजरात की नस्ल। लंबे लटकते कान और अक्सर लालिमा लिए रंग।',
      'ਗੁਜਰਾਤ ਦੀ ਨਸਲ। ਲੰਮੇ ਲਟਕਦੇ ਕੰਨ ਅਤੇ ਅਕਸਰ ਲਾਲੀ ਵਾਲਾ ਰੰਗ।',
    ],
    question: [
      'Which parentage records support the Gir claim? Do the ear tag numbers match?',
      'गिर नस्ल के दावे के लिए माता-पिता के कौन से रिकॉर्ड हैं? क्या कान के टैग का नंबर मिलता है?',
      'ਗਿਰ ਨਸਲ ਲਈ ਮਾਪਿਆਂ ਦੇ ਕੀ ਰਿਕਾਰਡ ਹਨ? ਕੀ ਕੰਨ ਦੇ ਟੈਗ ਦਾ ਨੰਬਰ ਮਿਲਦਾ ਹੈ?',
    ],
    source: handbook,
  },
  {
    id: 'sahiwal',
    filter: 'Sahiwal',
    animal: 'cow',
    name: ['Sahiwal', 'साहीवाल', 'ਸਾਹੀਵਾਲ'],
    traits: [
      'Found in Punjab and Rajasthan. Look for a reddish tan coat and loose skin.',
      'पंजाब और राजस्थान में पाई जाती है। लाल-भूरा रंग और ढीली त्वचा।',
      'ਪੰਜਾਬ ਅਤੇ ਰਾਜਸਥਾਨ ਵਿੱਚ ਮਿਲਦੀ ਹੈ। ਲਾਲ ਭੂਰਾ ਰੰਗ ਅਤੇ ਢਿੱਲੀ ਚਮੜੀ।',
    ],
    question: [
      'When did she last calve? How does current milk output compare with the previous lactation?',
      'पिछली बार बच्चा कब हुआ? पिछले ब्यांत के मुकाबले अभी कितना दूध है?',
      'ਪਿਛਲੀ ਵਾਰ ਸੂਈ ਕਦੋਂ ਸੀ? ਪਿਛਲੇ ਸੂਏ ਦੇ ਮੁਕਾਬਲੇ ਹੁਣ ਕਿੰਨਾ ਦੁੱਧ ਹੈ?',
    ],
    source: handbook,
  },
  {
    id: 'hf',
    filter: 'HF',
    animal: 'cow',
    name: ['Holstein Friesian (HF)', 'होल्स्टीन फ्रीज़ियन (HF)', 'ਹੋਲਸਟੀਨ ਫ੍ਰੀਜ਼ੀਅਨ (HF)'],
    traits: [
      'Large cattle of Dutch origin with black or red patches on white.',
      'नीदरलैंड की बड़े आकार की नस्ल। सफेद रंग पर काले या लाल धब्बे।',
      'ਨੀਦਰਲੈਂਡ ਦੀ ਵੱਡੇ ਆਕਾਰ ਦੀ ਨਸਲ। ਚਿੱਟੇ ਰੰਗ ਉੱਤੇ ਕਾਲੇ ਜਾਂ ਲਾਲ ਧੱਬੇ।',
    ],
    question: [
      'Is she an HF cross? What did feed and cooling cost during the hottest month?',
      'क्या यह HF संकर है? सबसे गर्म महीने में चारे और ठंडक पर कितना खर्च आया?',
      'ਕੀ ਇਹ HF ਕਰਾਸ ਹੈ? ਸਭ ਤੋਂ ਗਰਮ ਮਹੀਨੇ ਵਿੱਚ ਚਾਰੇ ਅਤੇ ਠੰਢਕ ਦਾ ਕਿੰਨਾ ਖਰਚਾ ਆਇਆ?',
    ],
    source: 'https://breeds.okstate.edu/cattle/holstein-cattle',
  },
  {
    id: 'jersey',
    filter: 'Jersey',
    animal: 'cow',
    name: ['Jersey', 'जर्सी', 'ਜਰਸੀ'],
    traits: [
      'From the island of Jersey. Coat shades range from pale grey to deep brown.',
      'जर्सी द्वीप की नस्ल। हल्के धूसर से गहरे भूरे रंग तक।',
      'ਜਰਸੀ ਟਾਪੂ ਦੀ ਨਸਲ। ਹਲਕੇ ਸਲੇਟੀ ਤੋਂ ਗੂੜ੍ਹੇ ਭੂਰੇ ਰੰਗ ਤੱਕ।',
    ],
    question: [
      'Is she a Jersey cross? Can I compare milk volume and fat tests from the same dates?',
      'क्या यह जर्सी संकर है? क्या एक ही तारीख की दूध मात्रा और वसा जाँच देख सकता हूँ?',
      'ਕੀ ਇਹ ਜਰਸੀ ਕਰਾਸ ਹੈ? ਕੀ ਇੱਕੋ ਤਾਰੀਖ ਦੀ ਦੁੱਧ ਦੀ ਮਾਤਰਾ ਅਤੇ ਫੈਟ ਜਾਂਚ ਵੇਖ ਸਕਦਾ ਹਾਂ?',
    ],
    source: 'https://breeds.okstate.edu/cattle/jersey-cattle',
  },
] as const;
export type Breed = (typeof breedGuides)[number];
export function listingsFor(b: Breed) {
  return '/marketplace/livestock?' + new URLSearchParams({ animalType: b.animal, breed: b.filter });
}
