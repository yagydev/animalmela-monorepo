import { POLICY_LAST_UPDATED, SUPPORT } from '../../src/components/legal/PolicyPage';
import type { Reply } from '../kisaan/respond';
import { type Language, translator } from '../kisaan/language';

/**
 * Customer support in the chat (plan EP-21). Answers come only from the help and policy pages the
 * site already publishes (verified platform content, AC-70), each with its own page link (AC-71) and
 * the date the policies were last updated. The farmer's own listing status is read for the signed-in
 * owner only (AC-72). Every answer offers the human support line (AC-73). Nothing is invented when no
 * page covers the question (AC-74), and the assistant never changes an account or listing (AC-75).
 */

export type Faq = {
  id: string;
  /** Words that point to this answer, in English, Hindi, Punjabi and romanized Hindi. */
  words: RegExp;
  /** Text from the published page, in English; the model writes the reply in the farmer's language. */
  text: string;
  label: string;
  href: string;
  /** Date of the published version this text was copied from. */
  updated: string;
  /** Words too common in farming questions: match only when the question is about the site. */
  platformOnly?: boolean;
};

const SITE = 'https://www.kisaanmela.com';
export const CONTACT = `Kisaan Mela support: call or WhatsApp ${SUPPORT.phone}, or email ${SUPPORT.email}. Hours: ${SUPPORT.hours}.`;

/**
 * Copied from the published pages (src/app/help, refund-policy, grievance, seller-verification,
 * buyer-safety, settings). When a page's substance changes, update the entry here and
 * POLICY_LAST_UPDATED; support.test.ts checks every link is a real page.
 */
export const FAQS: Faq[] = [
  {
    id: 'sign-in',
    words: /\b(sign ?in|log ?in|login|otp|one.time code|password)\b|लॉग ?इन|ओटीपी|\botp\b|ਲੌਗ ?ਇਨ|ਓਟੀਪੀ|లాగిన్|లాగ్ ఇన్|ఓటీపీ|సైన్ ఇన్/i,
    text:
      'Sign in with your mobile number or email. Kisaan Mela sends a one-time code (OTP); there is no password to remember. Never share your OTP with anyone, including someone who says they are from Kisaan Mela. Didn’t get the code? Wait 30 seconds and tap resend; codes are limited per hour to stop misuse.',
    label: 'Help centre: signing in',
    href: '/help',
    updated: POLICY_LAST_UPDATED,
  },
  {
    id: 'refund',
    words: /\b(refunds?|money back|charged|payment failed|order failed|razorpay|escrow)\b|रिफंड|पैसे\s*वापस|ਰਿਫੰਡ|ਪੈਸੇ\s*ਵਾਪਸ|రీఫండ్|డబ్బు\s*తిరిగి/i,
    text:
      'Livestock buyers pay sellers directly. Kisaan Mela is not a party to the sale: it does not collect the payment, hold it in escrow or offer a purchase guarantee, so it cannot refund it. Where a product is ordered and paid for online on Kisaan Mela, payment is processed by Razorpay: if you were charged but your order failed or was not fulfilled, contact support with your order ID; where a refund is due it goes back to the original payment method, and your bank decides how long it takes.',
    label: 'Payments and refunds',
    href: '/refund-policy',
    updated: POLICY_LAST_UPDATED,
  },
  {
    id: 'fees',
    platformOnly: true,
    words: /\b(fees?|charges?|cost to (list|post|sell)|pricing|price plan|plans?|subscription|membership|premium|boost(ing)?|featured)\b|शुल्क|फीस|सदस्यता|ਫੀਸ|ਸ਼ੁਲਕ|ਮੈਂਬਰਸ਼ਿਪ/i,
    text:
      'Posting a livestock listing is free. Boosting a listing (showing it as Featured for a few days) is currently free while online payment for boosts is being set up; before charging starts, the price and refund terms will be shown before you pay. A stall booking made on Kisaan Mela is a request: stall fees, if any, are paid to the mela organiser. No other plans or subscriptions are published.',
    label: 'Payments and refunds: fees',
    href: '/refund-policy',
    updated: POLICY_LAST_UPDATED,
  },
  {
    id: 'sell',
    words:
      /\b(sell|list|post|add|create|put up)\b.*\b(animal|cow|buffalo|goat|sheep|cattle|listing|ad|advert)|\b(new listing|create a listing|post an ad)\b|(पशु|गाय|भैंस|बकरी|लिस्टिंग).*(बेच|लिस्ट\s*कर|डाल)|लिस्टिंग\s*(कैसे\s*)?(बना|डाल)|विज्ञापन\s*(डाल|लगा)|(ਪਸ਼ੂ|ਗਾਂ|ਮੱਝ|ਬੱਕਰੀ|ਲਿਸਟਿੰਗ).*(ਵੇਚ|ਲਿਸਟ\s*ਕਰ|ਪਾ)/i,
    text:
      'List your animal for free from the sell page. Kisaan Mela reviews listings before they go live: a new listing starts as pending and is approved or rejected by the team. Ask for the Verified badge from your dashboard. Mark the animal as sold when it is, so buyers stop calling.',
    label: 'Help centre: selling livestock',
    href: '/marketplace/livestock/sell',
    updated: POLICY_LAST_UPDATED,
  },
  {
    id: 'verified',
    platformOnly: true,
    words: /\bverif(y|ied|ication)\b.*\b(badge|seller|listing)|\bbadge\b|सत्यापित|वेरिफाइड|ਵੈਰੀਫਾਈਡ|ਤਸਦੀਕ/i,
    text:
      'Every livestock listing is reviewed before it goes live. A seller signed in with a confirmed mobile number or email can ask for the “Verified by KisaanMela” badge from their dashboard; the team reviews the listing details and photos against its quality criteria. The badge is not a health certificate or a guarantee.',
    label: 'Seller verification',
    href: '/seller-verification',
    updated: POLICY_LAST_UPDATED,
  },
  {
    id: 'buyer-safety',
    platformOnly: true,
    words: /\b(safe(ly|ty)?|scam|fraud|cheat(ed)?|advance payment|pay(ing)? the seller)\b|धोखा|ठगी|सुरक्षित|ਧੋਖਾ|ਠੱਗੀ|ਸੁਰੱਖਿਅਤ/i,
    text:
      'On Kisaan Mela, buyers contact sellers directly and pay them directly. Never pay the full amount before you have seen the animal, and be very careful with advance booking, transport or insurance fees asked for over the phone. Pay only the person you met and get a written receipt. Kisaan Mela will never call you to ask for a payment, an OTP or a bank detail. For cyber fraud, call 1930 or use cybercrime.gov.in; in an emergency, call 112.',
    label: 'Buyer safety',
    href: '/buyer-safety',
    updated: POLICY_LAST_UPDATED,
  },
  {
    id: 'complaint',
    words: /\b(complain(t)?|grievance|report (a |the |this )?(listing|seller|user|fake)|fake listing|harass)/i,
    text:
      'For a livestock listing, use “Report” on the listing page while signed in; this is the fastest route. For anything else, email support with the subject “Grievance”, or call or WhatsApp. Include the page link or listing, what happened and when, and how to reach you. Kisaan Mela acknowledges a complaint within 24 hours (business days), gives a reference, and aims to resolve it within 15 days.',
    label: 'Complaints and grievances',
    href: '/grievance',
    updated: POLICY_LAST_UPDATED,
  },
  {
    id: 'contact',
    platformOnly: true,
    words:
      /\b(contact|customer care|helpline|support team|talk to (a |someone|person|human)|human|not (solved|resolved)|still (a )?problem|escalat)/i,
    text: CONTACT + ' For a complaint, see the grievance page.',
    label: 'Contact Kisaan Mela',
    href: '/contact',
    updated: POLICY_LAST_UPDATED,
  },
];

/** Platform words: a question about the site itself rather than farming. */
const PLATFORM = /\b(kisaan ?mela|website|this site|the site|app|account|listings?|boost|subscription|membership|seller|feature|customer (care|support)|support|help ?(centre|center|desk))\b|वेबसाइट|ऐप|खाता|अकाउंट|ਵੈੱਬਸਾਈਟ|ਐਪ|ਖਾਤਾ|వెబ్‌సైట్|యాప్|ఖాతా|అకౌంట్/i;
const SUPPORT_WORDS = /\b(help|support|problem|issue|how (do|can) i|kaise)\b|मदद|समस्या|ਮਦਦ|ਸਮੱਸਿਆ|సహాయం|సమస్య/i;

/** Asking to change, delete or deactivate an account or listing through the assistant (AC-75). */
const CHANGE =
  /\b(delete|remove|deactivate|close|cancel|change|update|edit|reset|unlock|approve|block)\b.*\b(account|listing|listings|ad|ads|password|email|(phone|mobile) number|my (number|name|profile))\b|(खाता|अकाउंट|लिस्टिंग|नंबर|ईमेल).*(हटा|बदल|डिलीट|बंद)|(ਖਾਤਾ|ਲਿਸਟਿੰਗ|ਨੰਬਰ|ਈਮੇਲ).*(ਹਟਾ|ਬਦਲ|ਡਿਲੀਟ|ਬੰਦ)|(ఖాతా|జాబితా|నంబర్|ఈమెయిల్).*(తొలగించ|మార్చ|డిలీట్|మూసివే)/i;
/** Changes the chat itself makes (farm profile, saved chats) are handled on /kisaan-ai, not here. */
const OWN_CHAT = /farm profile|saved chat|chat history|फार्म प्रोफ़ाइल|ਫਾਰਮ ਪ੍ਰੋਫਾਈਲ/i;
/** Asking whether a listing is live, pending, approved or rejected (AC-72). */
const STATUS =
  /\b(status|approved|pending|rejected|live yet|not (showing|visible|live)|why.*(reject|not approved))\b.*\b(listing|listings|ad|ads|animal|post)|\b(listing|listings|ad|ads|post)\b.*\b(status|approved|pending|rejected|live|showing|visible)\b|(लिस्टिंग|विज्ञापन).*(स्थिति|मंज़ूर|मंजूर|रिजेक्ट|लाइव)|(ਲਿਸਟਿੰਗ|ਇਸ਼ਤਿਹਾਰ).*(ਸਥਿਤੀ|ਮਨਜ਼ੂਰ|ਰੱਦ|ਲਾਈਵ)|(జాబితా|ప్రకటన).*(స్థితి|ఆమోద|తిరస్కర|లైవ్)/i;
/** A listing id: 24 hex characters (MongoDB ObjectId). */
const LISTING_ID = /\b[0-9a-f]{24}\b/gi;

export const isAccountChange = (q: string) => CHANGE.test(q) && !OWN_CHAT.test(q);
export const isStatusQuestion = (q: string) => STATUS.test(q);
export const isPlatformQuestion = (q: string) => PLATFORM.test(q) || (SUPPORT_WORDS.test(q) && /\b(listing|account|otp|refund)\b/i.test(q));

/** Any question the support branch answers; personalized farm advice skips these. */
export const isSupportQuestion = (q: string) =>
  isAccountChange(q) || isStatusQuestion(q) || !!supportMatch(q) || isPlatformQuestion(q);

/** The site's own name is not a mela (fair): "Kisaan Mela app" must not match the events page. */
export const withoutSiteName = (q: string) => q.replace(/\bkisaan ?mela(\.com)?\b/gi, 'the site');

/** The best FAQ for a question: the first whose words match, preferring specific answers over contact. */
export function supportMatch(q: string, faqs: Faq[] = FAQS): Faq | undefined {
  const fits = (f: Faq) => f.words.test(q) && (!f.platformOnly || isPlatformQuestion(q) || f.id === 'contact');
  return faqs.find((f) => f.id !== 'contact' && fits(f)) ?? faqs.find((f) => f.id === 'contact' && fits(f));
}

const linkOf = (href: string) => SITE + href;

/** A published answer as a fact: the page's text, its link, and the version it was copied from (AC-71, AC-74). */
export function faqReply(f: Faq): Reply {
  const version =
    f.updated === POLICY_LAST_UPDATED
      ? `As published on ${f.updated}.`
      : `This text is from the version published on ${f.updated}, which may be out of date; the page shows the current version.`;
  return {
    text: [f.text, version, 'Page: ' + linkOf(f.href), f.id === 'contact' ? '' : CONTACT].filter(Boolean).join('\n'),
    label: f.label,
    href: f.href,
    source: 'Kisaan Mela ' + f.label.split(':')[0].toLowerCase(),
    checked: f.updated,
    matched: true,
  };
}

const contactText = (t: ReturnType<typeof translator>) =>
  t(
    CONTACT,
    `Kisaan Mela सहायता: ${SUPPORT.phone} पर कॉल या WhatsApp करें, या ${SUPPORT.email} पर ईमेल करें। समय: ${SUPPORT.hours}।`,
    `Kisaan Mela ਸਹਾਇਤਾ: ${SUPPORT.phone} ’ਤੇ ਕਾਲ ਜਾਂ WhatsApp ਕਰੋ, ਜਾਂ ${SUPPORT.email} ’ਤੇ ਈਮੇਲ ਕਰੋ। ਸਮਾਂ: ${SUPPORT.hours}।`,
    `Kisaan Mela సహాయం: ${SUPPORT.phone}కు కాల్ లేదా WhatsApp చేయండి, లేదా ${SUPPORT.email}కు ఈమెయిల్ చేయండి. సమయం: ${SUPPORT.hours}.`,
  );

/** No published page covers it: say so, give the help centre and human support, invent nothing (AC-74, EV-263). */
export function unknownSupport(language: Language): Reply {
  const t = translator(language);
  return {
    text: [
      t(
        'I could not find this in Kisaan Mela’s help and policy pages, so I will not guess.',
        'यह बात Kisaan Mela के सहायता और नीति पेजों में नहीं मिली, इसलिए मैं अंदाज़ा नहीं लगाऊँगा।',
        'ਇਹ ਗੱਲ Kisaan Mela ਦੇ ਸਹਾਇਤਾ ਅਤੇ ਨੀਤੀ ਪੰਨਿਆਂ ਵਿੱਚ ਨਹੀਂ ਮਿਲੀ, ਇਸ ਲਈ ਮੈਂ ਅੰਦਾਜ਼ਾ ਨਹੀਂ ਲਾਵਾਂਗਾ।',
      ),
      t('Help centre: ', 'सहायता केंद्र: ', 'ਸਹਾਇਤਾ ਕੇਂਦਰ: ') + linkOf('/help'),
      contactText(t),
    ].join('\n'),
    label: t('Help centre', 'सहायता केंद्र', 'ਸਹਾਇਤਾ ਕੇਂਦਰ'),
    href: '/help',
    matched: false,
  };
}

/** The assistant never changes an account or listing; it says where the owner can (AC-75). */
export function accountChangeReply(language: Language): Reply {
  const t = translator(language);
  return {
    text: [
      t(
        'Kisaan AI cannot change, delete or approve accounts or listings, and cannot show anyone else’s account.',
        'Kisaan AI किसी खाते या लिस्टिंग को बदल, हटा या मंज़ूर नहीं कर सकता, और किसी दूसरे का खाता नहीं दिखा सकता।',
        'Kisaan AI ਕਿਸੇ ਖਾਤੇ ਜਾਂ ਲਿਸਟਿੰਗ ਨੂੰ ਬਦਲ, ਹਟਾ ਜਾਂ ਮਨਜ਼ੂਰ ਨਹੀਂ ਕਰ ਸਕਦਾ, ਅਤੇ ਕਿਸੇ ਹੋਰ ਦਾ ਖਾਤਾ ਨਹੀਂ ਦਿਖਾ ਸਕਦਾ।',
      ),
      t(
        'Signed in, you can edit or delete your own listings from your dashboard: ',
        'साइन इन करके आप अपनी लिस्टिंग डैशबोर्ड से बदल या हटा सकते हैं: ',
        'ਸਾਈਨ ਇਨ ਕਰਕੇ ਤੁਸੀਂ ਆਪਣੀ ਲਿਸਟਿੰਗ ਡੈਸ਼ਬੋਰਡ ਤੋਂ ਬਦਲ ਜਾਂ ਹਟਾ ਸਕਦੇ ਹੋ: ',
      ) + linkOf('/dashboard'),
      t('Account details and deleting your account: ', 'खाते की जानकारी और खाता हटाना: ', 'ਖਾਤੇ ਦੀ ਜਾਣਕਾਰੀ ਅਤੇ ਖਾਤਾ ਹਟਾਉਣਾ: ') + linkOf('/settings'),
      t(
        'A problem with someone else’s listing: use Report on that listing or ',
        'किसी दूसरे की लिस्टिंग में समस्या: उस लिस्टिंग पर Report करें या ',
        'ਕਿਸੇ ਹੋਰ ਦੀ ਲਿਸਟਿੰਗ ਵਿੱਚ ਸਮੱਸਿਆ: ਉਸ ਲਿਸਟਿੰਗ ’ਤੇ Report ਕਰੋ ਜਾਂ ',
      ) + linkOf('/grievance'),
      contactText(t),
    ].join('\n'),
    label: t('Account and listings', 'खाता और लिस्टिंग', 'ਖਾਤਾ ਅਤੇ ਲਿਸਟਿੰਗ'),
    href: '/dashboard',
    matched: false,
  };
}

// ---------- The owner's listing status (AC-72) ----------

export type OwnListing = {
  id: string;
  name: string;
  category: string;
  status: 'pending' | 'approved' | 'rejected' | 'sold';
  expiresAt?: Date | null;
  /** Admin note shown to the seller when a listing is rejected. */
  note?: string;
};
/** Reads listings whose seller is `owner`, and only those. */
export type OwnListingSource = (owner: string) => Promise<OwnListing[]>;
export type SupportContext = { owner?: string; source: OwnListingSource };

const MAX_STATUS = 10;
const day = (d: Date) => d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'Asia/Kolkata' });

function statusLine(l: OwnListing, t: ReturnType<typeof translator>, now: Date) {
  const expired = l.expiresAt && l.expiresAt <= now;
  const s = expired
    ? t(`expired on ${day(l.expiresAt!)}`, `${day(l.expiresAt!)} को समाप्त`, `${day(l.expiresAt!)} ਨੂੰ ਖ਼ਤਮ`, `${day(l.expiresAt!)}న గడువు ముగిసింది`)
    : l.status === 'approved'
      ? t('approved and live', 'मंज़ूर और लाइव', 'ਮਨਜ਼ੂਰ ਅਤੇ ਲਾਈਵ') +
        (l.expiresAt ? t(` until ${day(l.expiresAt)}`, ` ${day(l.expiresAt)} तक`, ` ${day(l.expiresAt)} ਤੱਕ`, ` ${day(l.expiresAt)} వరకు`) : '')
      : l.status === 'pending'
        ? t('pending review', 'समीक्षा बाकी', 'ਸਮੀਖਿਆ ਬਾਕੀ')
        : l.status === 'rejected'
          ? t('rejected', 'अस्वीकार', 'ਰੱਦ') + (l.note ? ` (${t('note', 'टिप्पणी', 'ਟਿੱਪਣੀ')}: ${l.note.slice(0, 200)})` : '')
          : t('marked sold', 'बिका हुआ', 'ਵਿਕਿਆ ਹੋਇਆ');
  return `${l.name}: ${s}.`;
}

/**
 * Status of the caller's own listings, read for the signed-in owner only. Free and exact: the text is
 * built here, not by the model. A listing id that is not the caller's gets no detail (EV-267).
 */
export async function listingStatus(q: string, support: SupportContext, language: Language, now = new Date()): Promise<Reply> {
  const t = translator(language);
  const base = { label: t('My listings', 'मेरी लिस्टिंग', 'ਮੇਰੀ ਲਿਸਟਿੰਗ'), href: '/dashboard', matched: false };
  if (!support.owner)
    return {
      ...base,
      text: t(
        'Sign in to see the status of your listings. Kisaan Mela shows listing status only to the seller who posted it.',
        'अपनी लिस्टिंग की स्थिति देखने के लिए साइन इन करें। लिस्टिंग की स्थिति सिर्फ़ उसे डालने वाले विक्रेता को दिखती है।',
        'ਆਪਣੀ ਲਿਸਟਿੰਗ ਦੀ ਸਥਿਤੀ ਵੇਖਣ ਲਈ ਸਾਈਨ ਇਨ ਕਰੋ। ਲਿਸਟਿੰਗ ਦੀ ਸਥਿਤੀ ਸਿਰਫ਼ ਉਸਨੂੰ ਪਾਉਣ ਵਾਲੇ ਵਿਕਰੇਤਾ ਨੂੰ ਦਿਖਦੀ ਹੈ।',
      ),
    };
  let own: OwnListing[];
  try {
    own = await support.source(support.owner);
  } catch {
    // EV-270: explain, and give the dashboard and the human support route.
    return {
      ...base,
      text: [
        t(
          'I could not check your listings right now. Your dashboard shows each listing’s status: ',
          'अभी आपकी लिस्टिंग जाँच नहीं पाया। हर लिस्टिंग की स्थिति आपके डैशबोर्ड पर है: ',
          'ਹੁਣ ਤੁਹਾਡੀ ਲਿਸਟਿੰਗ ਜਾਂਚ ਨਹੀਂ ਸਕਿਆ। ਹਰ ਲਿਸਟਿੰਗ ਦੀ ਸਥਿਤੀ ਤੁਹਾਡੇ ਡੈਸ਼ਬੋਰਡ ’ਤੇ ਹੈ: ',
        ) + linkOf('/dashboard'),
        contactText(t),
      ].join('\n'),
    };
  }
  const asked = Array.from(new Set((q.match(LISTING_ID) ?? []).map((id) => id.toLowerCase())));
  const mine = new Set(own.map((l) => l.id.toLowerCase()));
  const notMine = asked.filter((id) => !mine.has(id));
  const shown = (asked.length ? own.filter((l) => asked.includes(l.id.toLowerCase())) : own).slice(0, MAX_STATUS);
  const lines: string[] = [];
  if (notMine.length)
    lines.push(
      t(
        'I can only show listings posted from your own account.',
        'मैं सिर्फ़ आपके अपने खाते से डाली गई लिस्टिंग दिखा सकता हूँ।',
        'ਮੈਂ ਸਿਰਫ਼ ਤੁਹਾਡੇ ਆਪਣੇ ਖਾਤੇ ਤੋਂ ਪਾਈ ਲਿਸਟਿੰਗ ਦਿਖਾ ਸਕਦਾ ਹਾਂ।',
      ),
    );
  if (!own.length)
    lines.push(
      t('You have no listings on Kisaan Mela yet.', 'Kisaan Mela पर अभी आपकी कोई लिस्टिंग नहीं है।', 'Kisaan Mela ’ਤੇ ਅਜੇ ਤੁਹਾਡੀ ਕੋਈ ਲਿਸਟਿੰਗ ਨਹੀਂ ਹੈ।'),
    );
  else if (shown.length) {
    lines.push(t('Your listings:', 'आपकी लिस्टिंग:', 'ਤੁਹਾਡੀ ਲਿਸਟਿੰਗ:'));
    lines.push(...shown.map((l) => statusLine(l, t, now)));
  }
  lines.push(
    t(
      'New listings are reviewed before they go live. Manage them on your dashboard: ',
      'नई लिस्टिंग लाइव होने से पहले जाँची जाती है। उन्हें डैशबोर्ड पर संभालें: ',
      'ਨਵੀਂ ਲਿਸਟਿੰਗ ਲਾਈਵ ਹੋਣ ਤੋਂ ਪਹਿਲਾਂ ਜਾਂਚੀ ਜਾਂਦੀ ਹੈ। ਉਨ੍ਹਾਂ ਨੂੰ ਡੈਸ਼ਬੋਰਡ ’ਤੇ ਸੰਭਾਲੋ: ',
    ) + linkOf('/dashboard'),
  );
  lines.push(contactText(t));
  return { ...base, text: lines.join('\n') };
}

/**
 * Support grounding, checked before farming topics. Status and account changes are answered here
 * without the model; a published FAQ becomes a fact for the model to rewrite in the farmer's language.
 */
export async function supportReply(q: string, support: SupportContext | undefined, language: Language, faqs: Faq[] = FAQS): Promise<Reply | undefined> {
  if (isAccountChange(q)) return accountChangeReply(language);
  if (support && isStatusQuestion(q)) return listingStatus(q, support, language);
  const faq = supportMatch(q, faqs);
  return faq && faqReply(faq);
}
