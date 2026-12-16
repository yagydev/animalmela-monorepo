'use client';

import React, { useState, useMemo } from 'react';
import Link from 'next/link';
import { useTranslation } from '@/lib/useTranslation';
import { getSchemeGuide, hostOf, isGuideStale } from '@/lib/schemes/schemeGuides';

interface Scheme {
  id: string;
  name: string;
  nameHi: string;
  category: string;
  status: 'active' | 'upcoming' | 'expanded';
  description: string;
  descriptionHi: string;
  benefits: string[];
  benefitsHi: string[];
  eligibility: string;
  eligibilityHi: string;
  amount?: string;
  amountHi?: string;
  deadline?: string;
  /** Official page for the scheme. "Apply" sends people here; we never take applications. */
  website: string;
  /**
   * ISO date (YYYY-MM-DD) an editor last checked this entry against `website`.
   * Leave unset until someone has actually checked it; the page then says so.
   */
  lastVerified?: string;
  states: 'all' | string[];
  icon: string;
}

const SCHEMES: Scheme[] = [
  {
    id: 'pm-kisan',
    name: 'PM-KISAN (Pradhan Mantri Kisan Samman Nidhi)',
    nameHi: 'पीएम-किसान (प्रधानमंत्री किसान सम्मान निधि)',
    category: 'subsidy',
    status: 'active',
    description: 'Income support of ₹6,000 a year, in three instalments of ₹2,000, for landholding farmer families, paid straight into the bank account.',
    descriptionHi: 'भू-धारक किसान परिवारों को ₹2,000 की तीन किस्तों में प्रति वर्ष ₹6,000 की आय सहायता, सीधे बैंक खाते में।',
    benefits: ['₹2,000 every 4 months (3 instalments/year)', 'Direct Bank Transfer (DBT)', 'No intermediaries'],
    benefitsHi: ['हर 4 माह में ₹2,000 (3 किस्त/वर्ष)', 'सीधे बैंक खाते में', 'कोई बिचौलिया नहीं'],
    eligibility: 'Landholding farmer families, except institutional landholders and families with a member who paid income tax last year, holds or held a constitutional or elected post, is a government employee or a pensioner on ₹10,000+/month (Group D excepted), or is a practising professional',
    eligibilityHi: 'भू-धारक किसान परिवार; संस्थागत भू-धारक और वे परिवार शामिल नहीं जिनका कोई सदस्य पिछले वर्ष आयकरदाता, संवैधानिक/निर्वाचित पद पर, सरकारी कर्मचारी या ₹10,000+ मासिक पेंशनभोगी (ग्रुप D छोड़कर), या प्रैक्टिस करने वाला पेशेवर है',
    amount: '₹6,000/year',
    amountHi: '₹6,000/वर्ष',
    website: 'https://pmkisan.gov.in',
    lastVerified: '2026-12-16',
    states: 'all',
    icon: '💰',
  },
  {
    id: 'pmfby',
    name: 'PM Fasal Bima Yojana (PMFBY)',
    nameHi: 'प्रधानमंत्री फसल बीमा योजना (पीएमएफबीवाई)',
    category: 'insurance',
    status: 'active',
    description: 'Crop insurance against natural calamities, pests and diseases. For food and oilseed crops the farmer pays at most 2% premium in kharif and 1.5% in rabi.',
    descriptionHi: 'प्राकृतिक आपदा, कीट और बीमारियों से फसल नुकसान पर बीमा। खाद्य और तिलहन फसलों पर किसान का प्रीमियम खरीफ में अधिकतम 2% और रबी में 1.5%।',
    benefits: ['Kharif premium: up to 2%', 'Rabi premium: up to 1.5%', 'Commercial / horticultural crops: up to 5%', 'Covers prevented sowing, post-harvest losses (14 days) and localised calamities'],
    benefitsHi: ['खरीफ प्रीमियम: अधिकतम 2%', 'रबी प्रीमियम: अधिकतम 1.5%', 'वाणिज्यिक/बागवानी फसलें: अधिकतम 5%', 'बुवाई न हो पाना, कटाई के बाद (14 दिन) और स्थानीय आपदा से नुकसान शामिल'],
    eligibility: 'All farmers including sharecroppers and tenant farmers growing notified crops',
    eligibilityHi: 'सभी किसान जिनमें बटाईदार और काश्तकार शामिल हैं जो अधिसूचित फसल उगाते हैं',
    website: 'https://pmfby.gov.in',
    lastVerified: '2026-12-16',
    states: 'all',
    icon: '🛡️',
  },
  {
    id: 'kcc',
    name: 'Kisan Credit Card (KCC)',
    nameHi: 'किसान क्रेडिट कार्ड (केसीसी)',
    category: 'loan',
    status: 'active',
    description: 'Bank credit for crops, farm needs and allied activities on one card. Short-term crop loans cost an effective 4% a year when repaid on time.',
    descriptionHi: 'फसल, खेती की ज़रूरतों और संबद्ध गतिविधियों के लिए एक कार्ड पर बैंक ऋण। समय पर चुकाने पर अल्पकालिक फसल ऋण पर प्रभावी ब्याज 4% प्रति वर्ष।',
    benefits: ['2% interest subvention + 3% prompt repayment incentive', 'Card works at ATMs, micro-ATMs and PoS', 'Short-term crop loans and investment credit', 'Tenant farmers and sharecroppers eligible'],
    benefitsHi: ['2% ब्याज अनुदान + समय पर चुकाने पर 3% प्रोत्साहन', 'ATM, माइक्रो-ATM और PoS पर कार्ड', 'अल्पकालिक फसल ऋण और निवेश ऋण', 'काश्तकार और बटाईदार भी पात्र'],
    eligibility: 'Owner cultivators, tenant farmers, oral lessees, sharecroppers, and SHGs or JLGs of farmers',
    eligibilityHi: 'स्वयं खेती करने वाले भू-स्वामी, काश्तकार, मौखिक पट्टेदार, बटाईदार, और किसानों के SHG या JLG',
    amount: 'Effective 4% a year',
    amountHi: 'प्रभावी 4% प्रति वर्ष',
    website: 'https://www.myscheme.gov.in/schemes/kcc',
    lastVerified: '2026-12-16',
    states: 'all',
    icon: '🏦',
  },
  {
    id: 'pmksy',
    name: 'PM Krishi Sinchai Yojana (PMKSY)',
    nameHi: 'प्रधानमंत्री कृषि सिंचाई योजना (पीएमकेएसवाई)',
    category: 'irrigation',
    status: 'active',
    description: '"Har Khet Ko Pani, More Crop Per Drop" — expanding irrigation coverage and improving water use efficiency.',
    descriptionHi: '"हर खेत को पानी, हर बूंद से अधिक फसल" — सिंचाई क्षेत्र का विस्तार और जल उपयोग दक्षता।',
    benefits: ['Subsidy on drip/sprinkler irrigation', 'Watershed development support', 'Water source creation & distribution', 'Up to 55% subsidy for small farmers'],
    benefitsHi: ['ड्रिप/स्प्रिंकलर सिंचाई पर सब्सिडी', 'जलागम विकास सहायता', 'जल स्रोत निर्माण', 'छोटे किसानों को 55% तक अनुदान'],
    eligibility: 'All farmers with or without land record (varies by state)',
    eligibilityHi: 'सभी किसान (राज्य अनुसार शर्तें)',
    website: 'https://pmksy.gov.in',
    states: 'all',
    icon: '💧',
  },
  {
    id: 'soil-health-card',
    name: 'Soil Health Card Scheme',
    nameHi: 'मृदा स्वास्थ्य कार्ड योजना',
    category: 'agriculture',
    status: 'active',
    description: 'Free soil testing and health cards with crop-wise fertiliser recommendations to reduce input costs and improve yield.',
    descriptionHi: 'मुफ्त मिट्टी जांच और फसलवार उर्वरक सिफारिशों सहित स्वास्थ्य कार्ड — लागत घटाएं, उत्पादन बढ़ाएं।',
    benefits: ['Free soil health card every 2 years', 'Nutrient status of soil', 'Fertiliser recommendations', 'Reduces overuse of chemicals'],
    benefitsHi: ['हर 2 वर्ष में मुफ्त कार्ड', 'मिट्टी में पोषक तत्वों की जानकारी', 'उर्वरक सिफारिश', 'रसायनों के अत्यधिक उपयोग में कमी'],
    eligibility: 'All farmers across India',
    eligibilityHi: 'भारत के सभी किसान',
    website: 'https://soilhealth.dac.gov.in',
    states: 'all',
    icon: '🌱',
  },
  {
    id: 'pm-mandhan',
    name: 'PM Kisan Maandhan Yojana',
    nameHi: 'प्रधानमंत्री किसान मानधन योजना',
    category: 'subsidy',
    status: 'active',
    description: 'Pension scheme for small and marginal farmers — ₹3,000/month after age 60. Government contributes equal amount.',
    descriptionHi: 'छोटे और सीमांत किसानों के लिए पेंशन — 60 वर्ष के बाद ₹3,000/माह। सरकार बराबर अंशदान देती है।',
    benefits: ['₹3,000/month pension after 60', 'Matching contribution by Government of India', 'Entry age: 18–40 years', 'Monthly premium: ₹55–₹200 depending on age'],
    benefitsHi: ['60 के बाद ₹3,000/माह पेंशन', 'केंद्र सरकार का बराबर अंशदान', 'आयु सीमा: 18–40 वर्ष', 'मासिक प्रीमियम: ₹55–₹200'],
    eligibility: 'Small and marginal farmers (up to 2 hectares) aged 18–40 not covered by ESIC/EPFO/NPS',
    eligibilityHi: 'छोटे और सीमांत किसान (2 हेक्टेयर तक), 18–40 वर्ष, ESIC/EPFO/NPS में नहीं',
    amount: '₹3,000/month pension',
    amountHi: '₹3,000/माह पेंशन',
    website: 'https://maandhan.in',
    states: 'all',
    icon: '👴',
  },
  {
    id: 'e-nam',
    name: 'e-NAM (National Agriculture Market)',
    nameHi: 'ई-नाम (राष्ट्रीय कृषि बाज़ार)',
    category: 'agriculture',
    status: 'active',
    description: 'Online trading platform connecting farmers directly to mandis across India for better price discovery.',
    descriptionHi: 'किसानों को सीधे मंडियों से जोड़ने वाला ऑनलाइन प्लेटफॉर्म — बेहतर मूल्य की जानकारी।',
    benefits: ['Transparent price discovery', 'More markets and buyers', 'Payment by RTGS, NEFT or UPI', 'No registration fee'],
    benefitsHi: ['पारदर्शी मूल्य', 'अधिक बाज़ार और खरीदार', 'RTGS, NEFT या UPI से भुगतान', 'पंजीकरण निःशुल्क'],
    eligibility: 'Farmers selling at an e-NAM mandi; register with the APMC you choose',
    eligibilityHi: 'ई-नाम मंडी में उपज बेचने वाले किसान; अपनी चुनी APMC के साथ पंजीकरण',
    website: 'https://enam.gov.in',
    lastVerified: '2026-12-16',
    states: 'all',
    icon: '🏪',
  },
  {
    id: 'pkvy',
    name: 'Paramparagat Krishi Vikas Yojana (PKVY)',
    nameHi: 'परम्परागत कृषि विकास योजना (पीकेवीवाई)',
    category: 'agriculture',
    status: 'active',
    description: 'Financial support for organic farming clusters. Farmers get ₹50,000/hectare over 3 years for conversion to organic.',
    descriptionHi: 'जैविक खेती समूहों के लिए वित्तीय सहायता। 3 वर्षों में ₹50,000/हेक्टेयर का अनुदान।',
    benefits: ['₹50,000/hectare over 3 years', 'Training on organic farming', 'Certification support', 'Market linkage for organic produce'],
    benefitsHi: ['3 वर्षों में ₹50,000/हेक्टेयर', 'जैविक खेती प्रशिक्षण', 'प्रमाणन सहायता', 'जैविक उपज के लिए बाज़ार'],
    eligibility: 'Farmers forming clusters of 50 acres (20 hectares), preferably in organic farming villages',
    eligibilityHi: '50 एकड़ (20 हेक्टेयर) के किसान समूह, अधिमानतः जैविक गांवों में',
    amount: '₹50,000/hectare (3 yrs)',
    amountHi: '₹50,000/हेक्टेयर (3 वर्ष)',
    website: 'https://pgsindia-ncof.gov.in',
    states: 'all',
    icon: '🌿',
  },
  {
    id: 'rkvy',
    name: 'Rashtriya Krishi Vikas Yojana (RKVY)',
    nameHi: 'राष्ट्रीय कृषि विकास योजना (आरकेवीवाई)',
    category: 'agriculture',
    status: 'active',
    description: 'Flexible fund for state-specific agricultural development — infrastructure, agri-business, start-ups.',
    descriptionHi: 'राज्य-विशिष्ट कृषि विकास के लिए लचीला अनुदान — बुनियादी ढांचा, कृषि व्यापार, स्टार्टअप।',
    benefits: ['Infrastructure grants', 'Agribusiness incubation centres', 'Post-harvest management', 'Support to farmer cooperatives'],
    benefitsHi: ['बुनियादी ढांचे के लिए अनुदान', 'कृषि व्यापार इनक्यूबेशन', 'कटाई बाद प्रबंधन', 'किसान सहकारिताओं को सहयोग'],
    eligibility: 'State governments and implementing agencies; end beneficiaries are farmers',
    eligibilityHi: 'राज्य सरकारें और क्रियान्वयन एजेंसियां; लाभार्थी किसान',
    website: 'https://rkvy.nic.in',
    states: 'all',
    icon: '🚜',
  },
  {
    id: 'atma',
    name: 'Agricultural Technology Management Agency (ATMA)',
    nameHi: 'कृषि प्रौद्योगिकी प्रबंधन एजेंसी (आत्मा)',
    category: 'seeds',
    status: 'active',
    description: 'District-level extension activities, farmer training, field demonstrations and exposure visits.',
    descriptionHi: 'जिला स्तर पर विस्तार गतिविधियां, किसान प्रशिक्षण, प्रदर्शन और भ्रमण।',
    benefits: ['Free farmer training programmes', 'Field demonstrations on new technology', 'Farmer Interest Groups (FIGs)', 'Exposure visits to progressive farms'],
    benefitsHi: ['मुफ्त किसान प्रशिक्षण', 'नई तकनीक के प्रदर्शन', 'किसान रुचि समूह', 'प्रगतिशील फार्मों के भ्रमण'],
    eligibility: 'All farmers; priority to small, marginal farmers and women',
    eligibilityHi: 'सभी किसान; छोटे, सीमांत और महिला किसानों को प्राथमिकता',
    website: 'https://agricoop.gov.in',
    states: 'all',
    icon: '📚',
  },
  {
    id: 'nfsm',
    name: 'National Food Security Mission (NFSM)',
    nameHi: 'राष्ट्रीय खाद्य सुरक्षा मिशन (एनएफएसएम)',
    category: 'seeds',
    status: 'active',
    description: 'Subsidised HYV seeds, demonstrations, and incentives to increase production of rice, wheat, pulses and coarse cereals.',
    descriptionHi: 'उन्नत किस्म के बीज अनुदान, प्रदर्शन और प्रोत्साहन — चावल, गेहूं, दलहन और मोटे अनाज।',
    benefits: ['Subsidised certified seeds', 'Free distribution of micronutrients', 'Demonstration on improved varieties', 'Resource conservation technologies'],
    benefitsHi: ['प्रमाणित बीज अनुदान', 'सूक्ष्म पोषक तत्वों का मुफ्त वितरण', 'उन्नत किस्मों पर प्रदर्शन', 'संसाधन संरक्षण तकनीक'],
    eligibility: 'Farmers in NFSM districts (25 states, low productivity areas)',
    eligibilityHi: 'एनएफएसएम जिलों के किसान (25 राज्य, कम उत्पादकता क्षेत्र)',
    website: 'https://nfsm.gov.in',
    states: 'all',
    icon: '🌾',
  },
  {
    id: 'mksp',
    name: 'Mahila Kisan Sashaktikaran Pariyojana (MKSP)',
    nameHi: 'महिला किसान सशक्तिकरण परियोजना (एमकेएसपी)',
    category: 'subsidy',
    status: 'active',
    description: 'Empowering women farmers through training, capacity building and technology access under DAY-NRLM.',
    descriptionHi: 'DAY-NRLM के तहत महिला किसानों को प्रशिक्षण, क्षमता निर्माण और तकनीकी पहुंच।',
    benefits: ['Training on sustainable agriculture', 'Seed banks for women SHGs', 'Natural farming support', 'Market linkages for women farmers'],
    benefitsHi: ['टिकाऊ खेती प्रशिक्षण', 'महिला स्वयं सहायता समूहों के लिए बीज बैंक', 'प्राकृतिक खेती सहायता', 'महिला किसानों के लिए बाज़ार'],
    eligibility: 'Women farmers, especially those in SHGs and from SC/ST communities',
    eligibilityHi: 'महिला किसान, विशेषकर स्वयं सहायता समूहों और SC/ST समुदाय की',
    website: 'https://aajeevika.gov.in',
    states: 'all',
    icon: '👩‍🌾',
  },
  {
    id: 'pm-kusum',
    name: 'PM-KUSUM (solar pumps for farmers)',
    nameHi: 'पीएम-कुसुम (किसानों के लिए सोलर पंप)',
    category: 'irrigation',
    status: 'active',
    description: 'Central subsidy of up to 30% or 50% of the cost of solar pumps, and solar plants of up to 2 MW on fallow land that sell power to the DISCOM.',
    descriptionHi: 'सोलर पंप की लागत पर 30% या 50% तक केंद्रीय सब्सिडी, और बंजर/परती ज़मीन पर 2 MW तक के सोलर प्लांट जिनकी बिजली DISCOM खरीदती है।',
    benefits: ['Standalone solar pumps', 'Solarising grid-connected pumps', 'Sell solar power to the DISCOM', 'Apply only via your state agency'],
    benefitsHi: ['स्टैंडअलोन सोलर पंप', 'ग्रिड से जुड़े पंपों का सोलरीकरण', 'सौर बिजली DISCOM को बेचें', 'केवल राज्य एजेंसी से आवेदन करें'],
    eligibility: 'Individual farmers, farmer groups, FPOs, panchayats, cooperatives and water user associations (varies by state and component)',
    eligibilityHi: 'व्यक्तिगत किसान, किसान समूह, FPO, पंचायत, सहकारी समितियाँ और जल उपयोगकर्ता संघ (राज्य और घटक के अनुसार)',
    website: 'https://pmkusum.mnre.gov.in',
    lastVerified: '2026-12-16',
    states: 'all',
    icon: '☀️',
  },
  {
    id: 'aif',
    name: 'Agriculture Infrastructure Fund (AIF)',
    nameHi: 'कृषि अवसंरचना कोष (AIF)',
    category: 'loan',
    status: 'active',
    description: 'Bank loans for storage, processing and other farm infrastructure, with 3% interest subvention and a credit guarantee on loans up to ₹2 crore.',
    descriptionHi: 'भंडारण, प्रसंस्करण और अन्य कृषि अवसंरचना के लिए बैंक ऋण; ₹2 करोड़ तक के ऋण पर 3% ब्याज छूट और क्रेडिट गारंटी।',
    benefits: ['3% a year interest subvention (up to ₹2 crore)', 'Credit guarantee up to ₹2 crore', 'Capped lending rate'],
    benefitsHi: ['3% प्रति वर्ष ब्याज छूट (₹2 करोड़ तक)', '₹2 करोड़ तक क्रेडिट गारंटी', 'ब्याज दर की सीमा तय'],
    eligibility: 'Farmers, FPOs, SHGs, JLGs, agri-entrepreneurs, start-ups, PACS, cooperatives, APMCs and others',
    eligibilityHi: 'किसान, FPO, स्वयं सहायता समूह, JLG, कृषि उद्यमी, स्टार्ट-अप, PACS, सहकारी समितियाँ, APMC आदि',
    website: 'https://agriinfra.dac.gov.in',
    lastVerified: '2026-12-16',
    states: 'all',
    icon: '🏗️',
  },
];

const CATEGORIES = [
  { id: '', label: 'All Categories', labelHi: 'सभी श्रेणियां', icon: '🗂️' },
  { id: 'subsidy', label: 'Subsidy & Income', labelHi: 'सब्सिडी और आय', icon: '💰' },
  { id: 'insurance', label: 'Insurance', labelHi: 'बीमा', icon: '🛡️' },
  { id: 'loan', label: 'Loans & Credit', labelHi: 'ऋण और साख', icon: '🏦' },
  { id: 'irrigation', label: 'Irrigation', labelHi: 'सिंचाई', icon: '💧' },
  { id: 'agriculture', label: 'Agriculture', labelHi: 'कृषि', icon: '🌾' },
  { id: 'seeds', label: 'Seeds & Tech', labelHi: 'बीज और तकनीक', icon: '🌱' },
];

const STATUS_LABEL: Record<string, { label: string; labelHi: string; color: string }> = {
  active: { label: 'Active', labelHi: 'सक्रिय', color: 'bg-green-100 text-green-800' },
  upcoming: { label: 'Upcoming', labelHi: 'आगामी', color: 'bg-blue-100 text-blue-800' },
  expanded: { label: 'Expanded', labelHi: 'विस्तारित', color: 'bg-purple-100 text-purple-800' },
};

export default function GovernmentSchemesPage() {
  const { i18n } = useTranslation();
  const isHindi = i18n.language?.startsWith('hi');

  const [selectedCategory, setSelectedCategory] = useState('');
  const [searchQuery, setSearchQuery] = useState('');

  const filtered = useMemo(() => {
    return SCHEMES.filter((s) => {
      const matchCat = !selectedCategory || s.category === selectedCategory;
      const q = searchQuery.toLowerCase();
      const matchSearch =
        !q ||
        s.name.toLowerCase().includes(q) ||
        s.nameHi.includes(q) ||
        s.description.toLowerCase().includes(q) ||
        s.descriptionHi.includes(q);
      return matchCat && matchSearch;
    });
  }, [selectedCategory, searchQuery]);

  const bi = (en: string, hi: string) => (isHindi ? hi : en);

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Hero */}
      <div className="bg-gradient-to-br from-green-800 via-green-700 to-green-900 text-white">
        <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 sm:py-14 lg:px-8">
          <p className="text-sm font-medium uppercase tracking-wide text-green-100">
            {bi('Scheme guide · independent, not a government site', 'योजना गाइड · स्वतंत्र, सरकारी साइट नहीं')}
          </p>
          <h1 className="mt-2 text-3xl font-extrabold leading-tight sm:text-4xl lg:text-5xl">
            {bi('Government Schemes for Farmers', 'किसानों के लिए सरकारी योजनाएँ')}
          </h1>
          <p className="mt-4 max-w-2xl text-base text-green-100 sm:text-lg">
            {bi('Find subsidies, insurance, loans and support programmes you are entitled to.', 'वे सब्सिडी, बीमा, ऋण और सहायता कार्यक्रम खोजें जिनके आप हकदार हैं।')}
          </p>

          {/* Stats */}
          <dl className="mt-8 grid grid-cols-3 gap-4 border-t border-white/20 pt-6">
            <div>
              <dd className="text-2xl font-bold">{SCHEMES.length}</dd>
              <dt className="text-sm text-green-200">{bi('Schemes listed', 'योजनाएँ')}</dt>
            </div>
            <div>
              <dd className="text-2xl font-bold">₹6,000</dd>
              <dt className="text-sm text-green-200">{bi('A year per family (PM-KISAN)', 'प्रति परिवार प्रति वर्ष (पीएम-किसान)')}</dt>
            </div>
            <div>
              <dd className="text-2xl font-bold">{SCHEMES.filter((x) => x.lastVerified).length}</dd>
              <dt className="text-sm text-green-200">{bi('Checked against official sources', 'आधिकारिक स्रोतों से जाँची गईं')}</dt>
            </div>
          </dl>
        </div>
      </div>

      <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
        {/* Search + Filter */}
        <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-center">
          <div className="relative flex-1">
            <input
              type="search"
              placeholder={bi('Search schemes…', 'योजना खोजें…')}
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full rounded-xl border border-gray-200 bg-white px-4 py-3 pl-10 text-sm shadow-sm focus:border-green-500 focus:outline-none focus:ring-1 focus:ring-green-500"
            />
            <span className="absolute left-3 top-3.5 text-gray-400">🔍</span>
          </div>
          <select
            value={selectedCategory}
            onChange={(e) => setSelectedCategory(e.target.value)}
            className="rounded-xl border border-gray-200 bg-white px-4 py-3 text-sm shadow-sm focus:border-green-500 focus:outline-none focus:ring-1 focus:ring-green-500 sm:w-52"
          >
            {CATEGORIES.map((c) => (
              <option key={c.id} value={c.id}>
                {c.icon} {isHindi ? c.labelHi : c.label}
              </option>
            ))}
          </select>
        </div>

        {/* Category chips */}
        <div className="mb-6 flex flex-wrap gap-2">
          {CATEGORIES.map((c) => (
            <button
              key={c.id}
              onClick={() => setSelectedCategory(c.id)}
              className={`rounded-full px-4 py-1.5 text-sm font-medium transition-colors ${
                selectedCategory === c.id
                  ? 'bg-green-700 text-white'
                  : 'bg-white text-gray-700 shadow ring-1 ring-gray-200 hover:bg-gray-50'
              }`}
            >
              {c.icon} {isHindi ? c.labelHi : c.label}
            </button>
          ))}
        </div>

        <p className="mb-5 text-sm text-gray-500">
          {filtered.length} {bi('schemes found', 'योजनाएँ मिलीं')}
        </p>

        {/* Grid */}
        {filtered.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-gray-300 bg-white p-10 text-center">
            <div className="text-5xl">📋</div>
            <p className="mt-3 font-semibold text-gray-900">
              {bi('No schemes match your search', 'कोई योजना नहीं मिली')}
            </p>
            <button
              onClick={() => { setSelectedCategory(''); setSearchQuery(''); }}
              className="mt-3 text-sm text-green-700 underline"
            >
              {bi('Clear filters', 'फ़िल्टर हटाएँ')}
            </button>
          </div>
        ) : (
          <ul className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {filtered.map((scheme) => {
              const status = STATUS_LABEL[scheme.status];
              return (
                <li key={scheme.id}>
                  <article className="flex h-full flex-col rounded-2xl border border-gray-200 bg-white shadow-sm transition-shadow hover:shadow-md">
                    {/* Card header */}
                    <div className="flex items-start gap-3 p-5 pb-3">
                      <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-green-50 text-2xl">
                        {scheme.icon}
                      </span>
                      <div className="min-w-0 flex-1">
                        <div className="mb-1 flex items-center gap-2 flex-wrap">
                          <span className={`rounded-full px-2 py-0.5 text-xs font-medium ${status.color}`}>
                            {isHindi ? status.labelHi : status.label}
                          </span>
                          <span className="rounded-full bg-gray-100 px-2 py-0.5 text-xs text-gray-600 capitalize">
                            {scheme.category}
                          </span>
                        </div>
                        <h2 className="text-base font-bold leading-snug text-gray-900">
                          {isHindi ? scheme.nameHi : scheme.name}
                        </h2>
                      </div>
                    </div>

                    {/* Description */}
                    <p className="flex-1 px-5 pb-3 text-sm text-gray-600 leading-relaxed">
                      {isHindi ? scheme.descriptionHi : scheme.description}
                    </p>

                    {/* Amount badge */}
                    {scheme.amount && (
                      <div className="mx-5 mb-3 rounded-lg bg-green-50 px-3 py-2">
                        <span className="text-sm font-semibold text-green-800">
                          💵 {isHindi ? scheme.amountHi : scheme.amount}
                        </span>
                      </div>
                    )}

                    {/* Benefits */}
                    <div className="px-5 pb-3">
                      <p className="mb-1.5 text-xs font-semibold uppercase tracking-wide text-gray-500">
                        {bi('Benefits', 'लाभ')}
                      </p>
                      <ul className="space-y-1">
                        {(isHindi ? scheme.benefitsHi : scheme.benefits).slice(0, 3).map((b, i) => (
                          <li key={i} className="flex items-start gap-2 text-sm text-gray-700">
                            <span className="mt-0.5 shrink-0 text-green-600">✓</span>
                            {b}
                          </li>
                        ))}
                      </ul>
                    </div>

                    {/* Eligibility */}
                    <div className="border-t border-gray-100 px-5 py-3">
                      <p className="text-xs font-semibold uppercase tracking-wide text-gray-500 mb-1">
                        {bi('Eligibility', 'पात्रता')}
                      </p>
                      <p className="text-sm text-gray-600 leading-snug line-clamp-2">
                        {isHindi ? scheme.eligibilityHi : scheme.eligibility}
                      </p>
                    </div>

                    {/* Source */}
                    <p className="px-5 pt-1 text-xs text-gray-500">
                      {scheme.lastVerified && !isGuideStale({ checkedOn: scheme.lastVerified })
                        ? bi(
                            `Last checked against the official site on ${new Date(scheme.lastVerified).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })}.`,
                            `आधिकारिक साइट से अंतिम जाँच: ${new Date(scheme.lastVerified).toLocaleDateString('hi-IN', { day: 'numeric', month: 'short', year: 'numeric' })}।`,
                          )
                        : bi('Check the latest details on the official site before applying.', 'आवेदन से पहले आधिकारिक साइट पर ताज़ा जानकारी देखें।')}{' '}
                      {bi('Source:', 'स्रोत:')}{' '}
                      <a href={scheme.website} target="_blank" rel="noopener noreferrer" className="underline">
                        {hostOf(scheme.website)}
                      </a>
                    </p>

                    {/* CTA */}
                    <div className="flex gap-2 px-5 pb-5 pt-3">
                      <a
                        href={scheme.website}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="flex-1 rounded-xl bg-green-700 px-4 py-2.5 text-center text-sm font-semibold text-white hover:bg-green-800 transition-colors"
                      >
                        {bi('Apply on official site ↗', 'आधिकारिक साइट पर आवेदन ↗')}
                      </a>
                      {getSchemeGuide(scheme.id) && (
                        <Link
                          href={`/schemes/${scheme.id}`}
                          className="rounded-xl border border-gray-200 px-4 py-2.5 text-sm font-medium text-gray-700 hover:bg-gray-50 transition-colors"
                        >
                          {bi('Full guide', 'पूरी जानकारी')}
                        </Link>
                      )}
                    </div>
                  </article>
                </li>
              );
            })}
          </ul>
        )}

        {/* Disclaimer */}
        <div className="mt-10 rounded-2xl border border-amber-200 bg-amber-50 p-5">
          <p className="text-sm text-amber-800">
            <strong>⚠️ {bi('Disclaimer:', 'अस्वीकरण:')}</strong>{' '}
            {bi('KisaanMela is an independent platform and is not affiliated with any government department. We do not take scheme applications or charge for them. Information is for guidance only; eligibility criteria and benefit amounts may change. Always verify with the official government portal before applying.', 'किसान मेला एक स्वतंत्र मंच है और किसी सरकारी विभाग से जुड़ा नहीं है। हम योजनाओं के आवेदन नहीं लेते और न ही इसके लिए कोई शुल्क लेते हैं। यह जानकारी केवल मार्गदर्शन के लिए है। पात्रता और लाभ राशि बदल सकती है। आवेदन से पहले आधिकारिक सरकारी पोर्टल पर सत्यापित करें।')}
          </p>
          <div className="mt-3 flex flex-wrap gap-3">
            <a href="https://agriwelfare.gov.in" target="_blank" rel="noopener noreferrer" className="text-sm font-medium text-green-700 underline">
              agriwelfare.gov.in
            </a>
            <a href="https://www.myscheme.gov.in" target="_blank" rel="noopener noreferrer" className="text-sm font-medium text-green-700 underline">
              myscheme.gov.in
            </a>
            <a href="https://pmkisan.gov.in" target="_blank" rel="noopener noreferrer" className="text-sm font-medium text-green-700 underline">
              pmkisan.gov.in
            </a>
            <a href="https://india.gov.in" target="_blank" rel="noopener noreferrer" className="text-sm font-medium text-green-700 underline">
              india.gov.in
            </a>
          </div>
        </div>
      </div>
    </div>
  );
}
