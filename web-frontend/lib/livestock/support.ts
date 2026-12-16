export function hospitalSearch(place: string) {
  const area = place.trim().replace(/\s+/g, ' ');
  if (area.length < 2 || area.length > 80 || !/[\p{L}\d]/u.test(area)) return null;
  const params = new URLSearchParams({
    api: '1',
    query: 'Government veterinary hospital, ' + area + ', India',
  });
  return 'https://www.google.com/maps/search/?' + params;
}
export const tasks = {
  buy: [
    [
      'Ask which animals qualify and what identification or veterinary examination is required.',
      'पात्रता, पहचान और पशु चिकित्सक की जाँच की शर्तें पूछें।',
      'ਯੋਗਤਾ, ਪਛਾਣ ਅਤੇ ਵੈਟਰਨਰੀ ਜਾਂਚ ਦੀਆਂ ਸ਼ਰਤਾਂ ਪੁੱਛੋ।',
    ],
    [
      'Compare premiums, insured value, exclusions and waiting periods in writing.',
      'प्रीमियम, बीमित राशि, अपवाद और प्रतीक्षा अवधि लिखित में मिलाएँ।',
      'ਪ੍ਰੀਮੀਅਮ, ਬੀਮਾ ਰਕਮ, ਛੋਟਾਂ ਅਤੇ ਉਡੀਕ ਸਮੇਂ ਦੀ ਲਿਖਤੀ ਤੁਲਨਾ ਕਰੋ।',
    ],
    [
      'Check the owner, animal tag and cover dates on the policy. Ask about transfers after a sale.',
      'पॉलिसी में मालिक, टैग और तारीखें जाँचें। बिक्री के बाद बीमा हस्तांतरण पूछें।',
      'ਪਾਲਿਸੀ ਵਿੱਚ ਮਾਲਕ, ਟੈਗ ਅਤੇ ਤਾਰੀਖਾਂ ਵੇਖੋ। ਵਿਕਰੀ ਮਗਰੋਂ ਬੀਮਾ ਤਬਦੀਲੀ ਬਾਰੇ ਪੁੱਛੋ।',
    ],
  ],
  claim: [
    [
      'Notify your insurer immediately using the policy contact. Save the reference number and time.',
      'पॉलिसी में दिए संपर्क पर बीमा कंपनी को तुरंत सूचित करें। संदर्भ नंबर और समय लिखें।',
      'ਪਾਲਿਸੀ ਦੇ ਸੰਪਰਕ ਉੱਤੇ ਬੀਮਾ ਕੰਪਨੀ ਨੂੰ ਤੁਰੰਤ ਸੂਚਿਤ ਕਰੋ। ਹਵਾਲਾ ਨੰਬਰ ਅਤੇ ਸਮਾਂ ਲਿਖੋ।',
    ],
    [
      'Ask about inspection, tag evidence, veterinary certificates and submission deadlines.',
      'निरीक्षण, टैग के प्रमाण, पशु चिकित्सा प्रमाणपत्र और अंतिम तारीख पूछें।',
      'ਜਾਂਚ, ਟੈਗ ਦੇ ਸਬੂਤ, ਵੈਟਰਨਰੀ ਸਰਟੀਫਿਕੇਟ ਅਤੇ ਆਖਰੀ ਮਿਤੀ ਪੁੱਛੋ।',
    ],
    [
      'Submit required records directly to the insurer and keep copies and receipts.',
      'ज़रूरी रिकॉर्ड सीधे बीमा कंपनी को दें और प्रतियाँ व रसीदें रखें।',
      'ਲੋੜੀਂਦੇ ਰਿਕਾਰਡ ਸਿੱਧੇ ਬੀਮਾ ਕੰਪਨੀ ਨੂੰ ਦਿਓ ਅਤੇ ਕਾਪੀਆਂ ਤੇ ਰਸੀਦਾਂ ਰੱਖੋ।',
    ],
  ],
} as const;
