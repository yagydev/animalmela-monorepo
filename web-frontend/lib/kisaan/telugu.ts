/**
 * Telugu text for Kisaan AI, keyed by the English text passed to `translator(...)(en, hi, pa)`.
 * Text built from values (towns, prices, dates) passes its Telugu as a fourth argument instead.
 *
 * Machine-written: a native Telugu speaker should review it before release (see
 * docs/KISAANMELA-AI-RELEASE.md). __tests__/kisaan/telugu.test.ts fails if a string has no entry.
 * Scheme, crop and livestock guide content stays in English for Telugu: it needs a reviewed translation.
 */
export const TELUGU: Record<string, string> = {
  // Farm profile
  'Saved. Your next answers use it.': 'సేవ్ అయింది. మీ తదుపరి జవాబులు దీన్ని ఉపయోగిస్తాయి.',
  'Not sown yet': 'ఇంకా విత్తలేదు',
  'Recently sown': 'ఇటీవలే విత్తాను',
  Growing: 'పెరుగుతోంది',
  'Ready for harvest': 'కోతకు సిద్ధంగా ఉంది',
  'My farm profile and saved chats': 'నా వ్యవసాయ వివరాలు మరియు సేవ్ చేసిన చాట్‌లు',
  'Only you can see this. AI answers use it when your question leaves out your state or crop.':
    'ఇది మీకు మాత్రమే కనిపిస్తుంది. మీ ప్రశ్నలో రాష్ట్రం లేదా పంట లేనప్పుడు AI జవాబులు దీన్ని ఉపయోగిస్తాయి.',
  State: 'రాష్ట్రం',
  'District or town': 'జిల్లా లేదా పట్టణం',
  'Land (acres)': 'భూమి (ఎకరాలు)',
  'Crops (up to 5)': 'పంటలు (5 వరకు)',
  Stage: 'దశ',
  Water: 'నీరు',
  Irrigated: 'నీటిపారుదల ఉంది',
  'Rain-fed': 'వర్షాధారం',
  'Preferred language': 'ఇష్టమైన భాష',
  'Use my profile in answers': 'జవాబులలో నా వివరాలు ఉపయోగించండి',
  'Save profile': 'వివరాలు సేవ్ చేయండి',
  'Profile deleted.': 'వివరాలు తొలగించబడ్డాయి.',
  'Delete profile': 'వివరాలు తొలగించండి',
  'Saved chats deleted.': 'సేవ్ చేసిన చాట్‌లు తొలగించబడ్డాయి.',
  'Delete all saved chats': 'సేవ్ చేసిన అన్ని చాట్‌లు తొలగించండి',
  'Could not save. Try again.': 'సేవ్ కాలేదు. మళ్ళీ ప్రయత్నించండి.',
  'Added to your farm profile.': 'మీ వ్యవసాయ వివరాలకు జోడించబడింది.',

  // Page
  'Microphone unavailable. Type your question.': 'మైక్రోఫోన్ అందుబాటులో లేదు. మీ ప్రశ్నను టైప్ చేయండి.',
  'Please try again.': 'దయచేసి మళ్ళీ ప్రయత్నించండి.',
  'Voice unavailable. Check microphone access or type instead.':
    'వాయిస్ అందుబాటులో లేదు. మైక్రోఫోన్ అనుమతిని చూడండి లేదా టైప్ చేయండి.',
  'Spoken answer is not available right now. The written answer is unchanged.':
    'ప్రస్తుతం మాటల జవాబు అందుబాటులో లేదు. రాసిన జవాబు మారలేదు.',
  'Speech unavailable.': 'మాట అందుబాటులో లేదు.',
  'Photo check': 'ఫోటో పరిశీలన',
  'Choose a smaller image.': 'చిన్న చిత్రాన్ని ఎంచుకోండి.',
  'Crop photo': 'పంట ఫోటో',
  'Enter a question.': 'ఒక ప్రశ్నను రాయండి.',
  'Your chats are saved for 30 days so follow-up questions work. Delete them any time below.':
    'తదుపరి ప్రశ్నలు పని చేయడానికి మీ చాట్‌లు 30 రోజులు సేవ్ అవుతాయి. ఎప్పుడైనా వాటిని తొలగించవచ్చు.',
  'Last 10 exchanges on this page. Reload to forget.':
    'ఈ పేజీలో చివరి 10 ప్రశ్నలు. మరచిపోవడానికి పేజీని రీలోడ్ చేయండి.',
  'Avoid personal details. Dictation may use browser services. Weather and prices use location filters.':
    'వ్యక్తిగత వివరాలు ఇవ్వకండి. మాటను రాతగా మార్చడానికి బ్రౌజర్ సేవలు ఉపయోగపడవచ్చు. వాతావరణం మరియు ధరలకు ప్రదేశం ఉపయోగిస్తాం.',
  'AI limits': 'AI పరిమితులు',
  'Clear chat': 'చాట్ క్లియర్ చేయండి',
  'Ask about crops, schemes, weather and mandi prices.': 'పంటలు, పథకాలు, వాతావరణం మరియు మండి ధరల గురించి అడగండి.',
  'Try one of these, or type your own question below.': 'వీటిలో ఒకటి ప్రయత్నించండి, లేదా కింద మీ ప్రశ్న రాయండి.',
  'Guide search': 'గైడ్ శోధన',
  'Market report': 'మార్కెట్ నివేదిక',
  'Photo observation': 'ఫోటో పరిశీలన',
  'AI photo check · not a diagnosis': 'AI ఫోటో పరిశీలన · నిర్ధారణ కాదు',
  'AI answer from checked guides': 'పరిశీలించిన గైడ్‌ల నుండి AI జవాబు',
  'AI-assisted search': 'AI సహాయంతో శోధన',
  'Personalized for': 'మీ పొలానికి',
  'Update farm profile': 'వ్యవసాయ వివరాలు నవీకరించండి',
  'Add to your farm profile?': 'మీ వ్యవసాయ వివరాలకు జోడించాలా?',
  'Yes, add': 'అవును, జోడించండి',
  No: 'వద్దు',
  'AI unavailable. Showing local results.': 'AI అందుబాటులో లేదు. స్థానిక ఫలితాలు చూపిస్తున్నాం.',
  Source: 'మూలం',
  'Read aloud': 'చదివి వినిపించు',
  'Also checked': 'ఇవి కూడా చూశాం',
  'All calendar states': 'అన్ని రాష్ట్రాలు',
  'Town for weather / district for prices': 'వాతావరణానికి పట్టణం / ధరలకు జిల్లా',
  'Ask a question or follow up…': 'ప్రశ్న లేదా తదుపరి ప్రశ్న అడగండి…',
  'Stop recording': 'రికార్డింగ్ ఆపండి',
  'Dictate question': 'మాట్లాడి అడగండి',
  Ask: 'అడగండి',
  'Allow OpenAI to process this chat’s questions, voice recordings or crop photos. Recordings and photos are not stored. Leave off for guide search only.':
    'ఈ చాట్ ప్రశ్నలు, వాయిస్ రికార్డింగ్‌లు లేదా పంట ఫోటోలను OpenAI ప్రాసెస్ చేయడానికి అనుమతించండి. రికార్డింగ్‌లు మరియు ఫోటోలు నిల్వ చేయబడవు. గైడ్ శోధన మాత్రమే కావాలంటే దీన్ని వదిలేయండి.',
  'Allow OpenAI to process this chat’s questions or crop photos. Leave off for guide search only.':
    'ఈ చాట్ ప్రశ్నలు లేదా పంట ఫోటోలను OpenAI ప్రాసెస్ చేయడానికి అనుమతించండి. గైడ్ శోధన మాత్రమే కావాలంటే దీన్ని వదిలేయండి.',
  'Guide search available. AI and photo processing are offline.':
    'గైడ్ శోధన అందుబాటులో ఉంది. AI మరియు ఫోటో ప్రాసెసింగ్ ప్రస్తుతం ఆఫ్‌లో ఉన్నాయి.',
  'Crop photo · visible signs only, no diagnosis · 6 MB': 'పంట ఫోటో · కనిపించే సంకేతాలు మాత్రమే, నిర్ధారణ కాదు · 6 MB',

  // Weather
  today: 'ఈ రోజు',
  tomorrow: 'రేపు',
  'This forecast covers only part of the day.': 'ఈ అంచనా రోజులో కొంత భాగానికి మాత్రమే.',
  'Keep harvested crops covered if you leave them outside.': 'కోసిన పంటను బయట ఉంచితే కప్పి ఉంచండి.',
  '': '',
  Weather: 'వాతావరణం',
  'Enter your town in the location field and ask again.': 'ప్రదేశం గడిలో మీ పట్టణం రాసి మళ్ళీ అడగండి.',
  'No reliable forecast for that town. Try a nearby city or check IMD.':
    'ఆ పట్టణానికి నమ్మదగిన అంచనా లేదు. దగ్గరలోని నగరం ప్రయత్నించండి లేదా IMD చూడండి.',

  // Livestock (safety wording: keep the meaning exact when reviewing)
  'Veterinary help': 'పశువైద్య సహాయం',
  'These signs need a veterinarian to examine the animal. Contact a local veterinarian or the nearest government veterinary hospital now. Do not give medicines without a veterinarian’s advice.':
    'ఈ లక్షణాలకు పశువైద్యుడు పశువును పరీక్షించాలి. ఇప్పుడే స్థానిక పశువైద్యుడిని లేదా దగ్గరలోని ప్రభుత్వ పశువైద్యశాలను సంప్రదించండి. పశువైద్యుడి సలహా లేకుండా మందులు ఇవ్వకండి.',
  'Find veterinary services and insurance checklists.': 'పశువైద్య సేవలు మరియు బీమా జాబితాలు చూడండి.',
  "Kisaan Mela’s reviewed care guides cover cows, buffaloes, goats, sheep and poultry only, so I cannot advise on this animal.":
    'Kisaan Mela పరిశీలించిన సంరక్షణ గైడ్‌లు ఆవులు, గేదెలు, మేకలు, గొర్రెలు మరియు కోళ్ల గురించి మాత్రమే, కాబట్టి ఈ జంతువు గురించి సలహా ఇవ్వలేను.',
  'Which animal is this about: cow, buffalo, goat, sheep or poultry?':
    'ఇది ఏ జంతువు గురించి: ఆవు, గేదె, మేక, గొర్రె లేదా కోళ్లు?',
  'If the animal is ill or injured, contact a veterinarian or the nearest government veterinary hospital.':
    'పశువు అనారోగ్యంగా ఉన్నా లేదా గాయపడినా, పశువైద్యుడిని లేదా దగ్గరలోని ప్రభుత్వ పశువైద్యశాలను సంప్రదించండి.',
  'Livestock care': 'పశు సంరక్షణ',
  'Ask a local veterinarian, the nearest government veterinary hospital or the Krishi Vigyan Kendra.':
    'స్థానిక పశువైద్యుడిని, దగ్గరలోని ప్రభుత్వ పశువైద్యశాలను లేదా కృషి విజ్ఞాన కేంద్రాన్ని అడగండి.',
  'Veterinary services': 'పశువైద్య సేవలు',

  // Mandi
  Mandi: 'మండి',
  'Which crop and state?': 'ఏ పంట, ఏ రాష్ట్రం?',
  quintal: 'క్వింటాల్',
  Today: 'ఈ రోజు',
  Historical: 'పాతది',
  Min: 'కనిష్ఠం',
  Max: 'గరిష్ఠం',
  Modal: 'సాధారణ ధర',
  'Live market feed unavailable.': 'ప్రత్యక్ష మార్కెట్ సమాచారం అందుబాటులో లేదు.',
  'No matching market report available. Try another market or district, or see all mandi prices.':
    'సరిపోయే మార్కెట్ నివేదిక లేదు. మరో మార్కెట్ లేదా జిల్లా ప్రయత్నించండి, లేదా అన్ని మండి ధరలు చూడండి.',
  'Separate support price': 'వేరే మద్దతు ధర',
  'No calendar entry for this state.': 'ఈ రాష్ట్రానికి క్యాలెండర్ వివరాలు లేవు.',
  'Contact support': 'సహాయాన్ని సంప్రదించండి',

  // Schemes and crops
  'Scheme not found': 'పథకం కనబడలేదు',
  'I could not find a verified scheme with that name. Check the name, or see the schemes on the site and the official government portal. Do not pay anyone to apply.':
    'ఆ పేరుతో ధృవీకరించిన పథకం కనబడలేదు. పేరు సరిచూసుకోండి, లేదా సైట్‌లోని పథకాలు మరియు అధికారిక ప్రభుత్వ పోర్టల్ చూడండి. దరఖాస్తు కోసం ఎవరికీ డబ్బు చెల్లించకండి.',
  'Which state?': 'ఏ రాష్ట్రం?',
  'Sowing and harvest times depend on the state. Which state is your farm in: Uttar Pradesh, Haryana, Madhya Pradesh, Punjab or Rajasthan?':
    'విత్తే మరియు కోసే సమయాలు రాష్ట్రాన్ని బట్టి మారుతాయి. మీ పొలం ఏ రాష్ట్రంలో ఉంది: ఉత్తర ప్రదేశ్, హర్యానా, మధ్యప్రదేశ్, పంజాబ్ లేదా రాజస్థాన్?',
  'The AI answer could not be checked, so here is the guide text instead.':
    'AI జవాబును సరిచూడలేకపోయాం, కాబట్టి గైడ్‌లోని వివరాలు ఇస్తున్నాం.',
  'The AI answer is unavailable right now, so here is the guide text.':
    'ప్రస్తుతం AI జవాబు అందుబాటులో లేదు, కాబట్టి గైడ్‌లోని వివరాలు ఇస్తున్నాం.',

  // Marketplace
  'KisaanMela listings': 'KisaanMela జాబితాలు',
  'quantity not confirmed by the seller': 'పరిమాణాన్ని అమ్మకందారు నిర్ధారించలేదు',
  ' (Sponsored)': ' (ప్రాయోజిత)',
  'Approved KisaanMela listings': 'ఆమోదించిన KisaanMela జాబితాలు',
  'Prices and quantities are what sellers listed. Check the animal or item and the seller before paying; KisaanMela AI cannot buy, pay or book.':
    'ధరలు మరియు పరిమాణాలు అమ్మకందారులు ఇచ్చినవి. డబ్బు చెల్లించే ముందు జంతువును లేదా వస్తువును మరియు అమ్మకందారుని సరిచూసుకోండి; KisaanMela AI కొనలేదు, చెల్లించలేదు, బుక్ చేయలేదు.',
  'Listings could not be loaded right now. Open the marketplace to search them.':
    'ప్రస్తుతం జాబితాలు లోడ్ కాలేదు. వెతకడానికి మార్కెట్‌ప్లేస్ తెరవండి.',

  // Personalized advice
  'Which crop is this about?': 'ఇది ఏ పంట గురించి?',
  'Which state is your farm in?': 'మీ పొలం ఏ రాష్ట్రంలో ఉంది?',
  'Is your field irrigated or rain-fed?': 'మీ పొలానికి నీటిపారుదల ఉందా, లేక వర్షాధారమా?',
  'Add your district to get your local forecast.': 'మీ ప్రాంత వాతావరణ అంచనా కోసం మీ జిల్లాను జోడించండి.',
  'How many acres is that? Bigha and kanal sizes differ between states.':
    'అది ఎన్ని ఎకరాలు? బిఘా మరియు కనాల్ కొలతలు రాష్ట్రాన్ని బట్టి మారుతాయి.',
  'You can save these in “My farm profile” below.': 'వీటిని కింద “నా వ్యవసాయ వివరాలు”లో సేవ్ చేయవచ్చు.',

  // Photo check
  'What the photo shows: ': 'ఫోటోలో కనిపిస్తున్నది: ',
  'No clear sign of a problem is visible in this photo.': 'ఈ ఫోటోలో సమస్య యొక్క స్పష్టమైన సంకేతం కనిపించడం లేదు.',
  'Possible causes, not a diagnosis: ': 'సాధ్యమైన కారణాలు, నిర్ధారణ కాదు: ',
  'Which crop is this, and how old is it?': 'ఇది ఏ పంట, ఎన్ని రోజుల పంట?',
  'From the reviewed guide': 'పరిశీలించిన గైడ్ నుండి',
  'Kisaan Mela has no reviewed treatment guidance for this crop, so do not apply any chemical without expert advice.':
    'ఈ పంటకు Kisaan Melaలో పరిశీలించిన చికిత్స సూచనలు లేవు, కాబట్టి నిపుణుల సలహా లేకుండా ఏ రసాయనాన్నీ వాడకండి.',

  // Rentals
  'Equipment rentals': 'యంత్రాల అద్దె',
  included: 'చేర్చబడింది',
  'not included': 'చేర్చబడలేదు',
  ' Deposit: not stated in the listing.': ' డిపాజిట్: జాబితాలో చెప్పలేదు.',
  ' Owner’s terms: ': ' యజమాని షరతులు: ',
  'KisaanMela rental listings': 'KisaanMela అద్దె జాబితాలు',

  // Support
  'I could not find this in Kisaan Mela’s help and policy pages, so I will not guess.':
    'Kisaan Mela సహాయ మరియు విధాన పేజీలలో ఇది కనబడలేదు, కాబట్టి ఊహించి చెప్పను.',
  'Help centre: ': 'సహాయ కేంద్రం: ',
  'Help centre': 'సహాయ కేంద్రం',
  'Kisaan AI cannot change, delete or approve accounts or listings, and cannot show anyone else’s account.':
    'Kisaan AI ఖాతాలను లేదా జాబితాలను మార్చలేదు, తొలగించలేదు, ఆమోదించలేదు, మరియు ఇతరుల ఖాతాను చూపించలేదు.',
  'Signed in, you can edit or delete your own listings from your dashboard: ':
    'సైన్ ఇన్ అయ్యాక, మీ డాష్‌బోర్డ్ నుండి మీ జాబితాలను మార్చవచ్చు లేదా తొలగించవచ్చు: ',
  'Account details and deleting your account: ': 'ఖాతా వివరాలు మరియు ఖాతా తొలగింపు: ',
  'A problem with someone else’s listing: use Report on that listing or ':
    'ఇతరుల జాబితాతో సమస్య ఉంటే: ఆ జాబితాలో Report ఉపయోగించండి లేదా ',
  'Account and listings': 'ఖాతా మరియు జాబితాలు',
  'approved and live': 'ఆమోదించబడింది, ప్రత్యక్షంగా ఉంది',
  'pending review': 'పరిశీలనలో ఉంది',
  rejected: 'తిరస్కరించబడింది',
  note: 'గమనిక',
  'marked sold': 'అమ్మబడినట్లు గుర్తించబడింది',
  'My listings': 'నా జాబితాలు',
  'Sign in to see the status of your listings. Kisaan Mela shows listing status only to the seller who posted it.':
    'మీ జాబితాల స్థితి చూడటానికి సైన్ ఇన్ చేయండి. జాబితా పెట్టిన అమ్మకందారునికి మాత్రమే Kisaan Mela స్థితిని చూపిస్తుంది.',
  'I could not check your listings right now. Your dashboard shows each listing’s status: ':
    'ప్రస్తుతం మీ జాబితాలను చూడలేకపోయాను. మీ డాష్‌బోర్డ్ ప్రతి జాబితా స్థితిని చూపిస్తుంది: ',
  'I can only show listings posted from your own account.': 'మీ స్వంత ఖాతా నుండి పెట్టిన జాబితాలను మాత్రమే చూపించగలను.',
  'You have no listings on Kisaan Mela yet.': 'Kisaan Melaలో మీకు ఇంకా జాబితాలు లేవు.',
  'Your listings:': 'మీ జాబితాలు:',
  'New listings are reviewed before they go live. Manage them on your dashboard: ':
    'కొత్త జాబితాలు ప్రత్యక్షంగా రాకముందు పరిశీలించబడతాయి. వాటిని మీ డాష్‌బోర్డ్‌లో నిర్వహించండి: ',

  // Service and limit messages
  'AI service unavailable.': 'AI సేవ అందుబాటులో లేదు.',
  'You have used today’s AI answers. Guide answers still work, and AI answers return tomorrow.':
    'ఈ రోజు AI జవాబులు అయిపోయాయి. గైడ్ జవాబులు పని చేస్తాయి, AI జవాబులు రేపు మళ్ళీ వస్తాయి.',
  'AI answers are busy today. Guide answers still work.': 'ఈ రోజు AI జవాబులు రద్దీగా ఉన్నాయి. గైడ్ జవాబులు పని చేస్తాయి.',
  'Allow photo processing to check a photo.': 'ఫోటోను పరిశీలించడానికి ఫోటో ప్రాసెసింగ్‌ను అనుమతించండి.',
  'Photo too large. Choose one photo under 1 MB.': 'ఫోటో చాలా పెద్దది. 1 MB కంటే చిన్న ఫోటోను ఎంచుకోండి.',
  'Use a JPEG or PNG photo.': 'JPEG లేదా PNG ఫోటో ఉపయోగించండి.',
  'This photo could not be read. Take a new photo.': 'ఈ ఫోటో చదవలేకపోయాం. కొత్త ఫోటో తీయండి.',
  'You have used today’s AI answers. Photo checks return tomorrow.':
    'ఈ రోజు AI జవాబులు అయిపోయాయి. ఫోటో పరిశీలన రేపు మళ్ళీ వస్తుంది.',
  'Allow voice processing to use the microphone.': 'మైక్రోఫోన్ ఉపయోగించడానికి వాయిస్ ప్రాసెసింగ్‌ను అనుమతించండి.',
  'Keep the recording under 30 seconds.': 'రికార్డింగ్ 30 సెకన్ల లోపు ఉంచండి.',
  'Recording too large. Keep it under 30 seconds.': 'రికార్డింగ్ చాలా పెద్దది. 30 సెకన్ల లోపు ఉంచండి.',
  'This recording could not be used. Record again.': 'ఈ రికార్డింగ్ ఉపయోగించలేకపోయాం. మళ్ళీ రికార్డ్ చేయండి.',
  'I could not hear a question. Speak close to the phone, or type your question.':
    'ప్రశ్న వినిపించలేదు. ఫోన్‌కు దగ్గరగా మాట్లాడండి, లేదా మీ ప్రశ్నను టైప్ చేయండి.',
  'Voice input is not available. Type your question.': 'వాయిస్ ఇన్‌పుట్ అందుబాటులో లేదు. మీ ప్రశ్నను టైప్ చేయండి.',
  'You have used today’s AI answers. Type your question instead.':
    'ఈ రోజు AI జవాబులు అయిపోయాయి. బదులుగా మీ ప్రశ్నను టైప్ చేయండి.',
  'Check the words, especially place and crop names, then send.':
    'మాటలను, ముఖ్యంగా ప్రదేశం మరియు పంట పేర్లను సరిచూసి, ఆపై పంపండి.',
  'Voice input is not available right now. Type your question.':
    'ప్రస్తుతం వాయిస్ ఇన్‌పుట్ అందుబాటులో లేదు. మీ ప్రశ్నను టైప్ చేయండి.',
  'Consent required for photos.': 'ఫోటోలకు అనుమతి అవసరం.',
  'Photo service unavailable.': 'ఫోటో సేవ అందుబాటులో లేదు.',
  'Unclear image. Try a sharp daylight photo of the whole plant and a close-up.':
    'చిత్రం స్పష్టంగా లేదు. పగటి వెలుతురులో మొక్క మొత్తం మరియు దగ్గరగా తీసిన స్పష్టమైన ఫోటో ప్రయత్నించండి.',
  'Photo analysis failed. Try again later.': 'ఫోటో విశ్లేషణ విఫలమైంది. తర్వాత మళ్ళీ ప్రయత్నించండి.',

  // Guide search page answers and labels (lib/assistant.ts)
  'Farm weather': 'పొలం వాతావరణం',
  'Choose your town to view expected rain, heat and wind for the next five days.':
    'రాబోయే ఐదు రోజుల వర్షం, వేడి మరియు గాలి అంచనా కోసం మీ పట్టణాన్ని ఎంచుకోండి.',
  'Scheme finder': 'పథకాల శోధన',
  'Choose a role and goal to compare official eligibility requirements.':
    'అధికారిక అర్హతలను పోల్చడానికి మీ పాత్ర మరియు అవసరాన్ని ఎంచుకోండి.',
  'Search by machine, location and dates. Request a total quote before confirming.':
    'యంత్రం, ప్రదేశం మరియు తేదీలతో వెతకండి. నిర్ధారించే ముందు మొత్తం అద్దె అడగండి.',
  Marketplace: 'మార్కెట్‌ప్లేస్',
  'Browse approved listings of seeds, inputs, equipment and livestock. Check the item and the seller before paying.':
    'విత్తనాలు, ఎరువులు, యంత్రాలు మరియు పశువుల ఆమోదించిన జాబితాలు చూడండి. డబ్బు చెల్లించే ముందు వస్తువును మరియు అమ్మకందారుని సరిచూసుకోండి.',
  'Buyer requests': 'కొనుగోలుదారుల అభ్యర్థనలు',
  'Search for buyer requests by crop and location, or sign in to post a requirement.':
    'పంట మరియు ప్రదేశంతో కొనుగోలుదారుల అభ్యర్థనలు వెతకండి, లేదా మీ అవసరం పెట్టడానికి సైన్ ఇన్ చేయండి.',
  'Agricultural melas': 'వ్యవసాయ మేళాలు',
  'Check event dates and organiser verification before travelling.':
    'ప్రయాణానికి ముందు కార్యక్రమం తేదీలు మరియు నిర్వాహకుల ధృవీకరణ చూడండి.',
  'Livestock guide': 'పశువుల గైడ్',
  'Review the inspection checklist and verify seller details before purchase.':
    'కొనే ముందు పరిశీలన జాబితా చూడండి మరియు అమ్మకందారు వివరాలు ధృవీకరించండి.',
  'Mandi prices': 'మండి ధరలు',
  'Select a commodity, market and date to compare reported prices.':
    'నమోదైన ధరలను పోల్చడానికి సరుకు, మార్కెట్ మరియు తేదీ ఎంచుకోండి.',
  'Seasonal calendar': 'పంట కాలపట్టిక',
  'Select a state, crop and month to see reported farming windows.':
    'నమోదైన సాగు సమయాలు చూడటానికి రాష్ట్రం, పంట మరియు నెల ఎంచుకోండి.',
  'Answers about signing in, listings, payments and refunds, and complaints, with Kisaan Mela’s support contact.':
    'సైన్ ఇన్, జాబితాలు, చెల్లింపులు, రీఫండ్‌లు మరియు ఫిర్యాదుల గురించి జవాబులు, Kisaan Mela సహాయ సంప్రదింపు వివరాలతో.',
  'Expert support': 'నిపుణుల సహాయం',
  'I cannot confirm a diagnosis or recommend a chemical dose. Consult a local agricultural extension officer or veterinarian.':
    'నేను వ్యాధిని నిర్ధారించలేను లేదా రసాయన మోతాదు సూచించలేను. స్థానిక వ్యవసాయ విస్తరణ అధికారిని లేదా పశువైద్యుడిని సంప్రదించండి.',
  'I could not match that to a current guide. Try a crop, scheme name or service.':
    'దానికి సరిపోయే గైడ్ కనబడలేదు. పంట, పథకం పేరు లేదా సేవ పేరు రాయండి.',
  'Check the dated market report below. The support price is a separate reference.':
    'కింద తేదీ ఉన్న మార్కెట్ నివేదిక చూడండి. మద్దతు ధర వేరే సూచన మాత్రమే.',
  'No calendar entry for that state.': 'ఆ రాష్ట్రానికి క్యాలెండర్ వివరాలు లేవు.',
  'Exclusions apply. Read the guide before applying.': 'మినహాయింపులు ఉన్నాయి. దరఖాస్తు చేసే ముందు గైడ్ చదవండి.',

  // Example questions and photo signs
  'Wheat in Punjab': 'పంజాబ్‌లో గోధుమ',
  'Rain in Ludhiana tomorrow?': 'రేపు లూధియానాలో వర్షం?',
  'Wheat price in Haryana': 'హర్యానాలో గోధుమ ధర',
  'Possible yellowing': 'పసుపు రంగు కనిపించవచ్చు',
  'Possible spots': 'మచ్చలు కనిపించవచ్చు',
  'Possible wilting': 'వాడిపోయే సంకేతాలు',
  'Possible physical damage': 'దెబ్బతిన్నట్లు కనిపించవచ్చు',
};

/** Telugu for a string, or the English when there is none yet. */
export const telugu = (en: string) => TELUGU[en] ?? en;
