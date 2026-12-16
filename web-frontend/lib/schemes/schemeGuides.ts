import { additional } from './additional';
/**
 * Scheme guides: one page per government scheme at /schemes/<slug>.
 *
 * Rules (website improvement plan: "every time-sensitive record has a source,
 * verification date and expiry policy"):
 * - Only write what an official or government page says, and list that page in `sources`.
 * - `checkedOn` is the date someone last read those sources. Change it only after re-reading them.
 * - Leave a field out rather than guess. The page then sends people to the official site.
 * - We never take applications or fees. "Apply" always links to the official portal.
 */

export interface SchemeLink {
  label: string;
  url: string;
}

export interface SchemeGuide {
  /** URL slug. Matches the card id on /schemes. */
  slug: string;
  name: string;
  shortName: string;
  /** Ministry or department that runs it. */
  authority: string;
  purpose: string;
  benefits: string[];
  eligibility: string[];
  exclusions?: string[];
  documents?: string[];
  howToApply: string[];
  /** Where to apply (official portal). */
  applyAt: SchemeLink;
  /** Official page for checking application, payment or claim status. */
  statusCheck?: SchemeLink;
  helpline?: { label: string; number: string };
  /** Things a farmer should watch out for, e.g. fake websites. */
  warnings?: string[];
  sources: SchemeLink[];
  /** ISO date (YYYY-MM-DD) the sources were last read. */
  checkedOn: string;
}

/** After this many days a guide is shown as possibly out of date until someone re-checks it. */
export const SCHEME_REVIEW_DAYS = 180;

const CHECKED = '2026-12-16';

export const SCHEME_GUIDES: SchemeGuide[] = [
  ...additional,
  {
    slug: 'pm-kisan',
    name: 'Pradhan Mantri Kisan Samman Nidhi (PM-KISAN)',
    shortName: 'PM-KISAN',
    authority: 'Ministry of Agriculture and Farmers Welfare, Government of India',
    purpose:
      'Income support for landholding farmer families, paid by the Central Government directly into their bank accounts (Direct Benefit Transfer).',
    benefits: ['₹6,000 a year per family, paid in three equal instalments of ₹2,000, one every four months.'],
    eligibility: ["All landholding farmer families that have cultivable land in their names, subject to the exclusions below."],
    exclusions: [
      'All institutional landholders.',
      'Families where one or more members:',
      '— hold or held a constitutional post;',
      '— are or were a Minister, MP, MLA or MLC, a Mayor of a Municipal Corporation, or Chairperson of a District Panchayat;',
      '— are serving or retired officers or employees of Central or State Government, PSEs, government autonomous bodies, or regular employees of local bodies (Multi Tasking Staff, Class IV and Group D employees are not excluded);',
      '— are retired pensioners with a monthly pension of ₹10,000 or more (again excluding MTS, Class IV and Group D);',
      '— paid income tax in the last assessment year;',
      '— are doctors, engineers, lawyers, chartered accountants or architects registered with a professional body and practising.',
    ],
    documents: ['Aadhaar card', 'Landholding papers', 'Savings bank account'],
    howToApply: [
      'Register on the PM-KISAN portal ("New Farmer Registration"), or at a Common Service Centre (CSC), where the operator fills in your details.',
      'Give your state, district, block and village, Aadhaar number, bank details and land details (survey / khasra number and area) as in your land papers.',
      'Upload your land papers, Aadhaar and bank passbook, accept the self-declaration and submit.',
      'Complete e-KYC as explained on the portal.',
      'Check your status with "Know Your Status" on the portal.',
    ],
    applyAt: { label: 'pmkisan.gov.in: New Farmer Registration', url: 'https://pmkisan.gov.in/RegistrationFormupdated.aspx' },
    statusCheck: { label: 'Know Your Status (pmkisan.gov.in)', url: 'https://pmkisan.gov.in/BeneficiaryStatus_New.aspx' },
    sources: [
      { label: 'myScheme (Government of India): PM-KISAN', url: 'https://www.myscheme.gov.in/schemes/pm-kisan' },
      { label: 'PM-KISAN operational guidelines', url: 'https://pmkisan.gov.in/Documents/RevisedPM-KISANOperationalGuidelines(English).pdf' },
      { label: 'PM-KISAN portal', url: 'https://pmkisan.gov.in/' },
    ],
    checkedOn: CHECKED,
  },
  {
    slug: 'pmfby',
    name: 'Pradhan Mantri Fasal Bima Yojana (PMFBY)',
    shortName: 'PMFBY',
    authority: 'Department of Agriculture and Farmers Welfare, Ministry of Agriculture and Farmers Welfare',
    purpose:
      'Crop insurance against crop loss from natural calamities, pests and diseases, at a low premium. The rest of the premium is paid by the government.',
    benefits: [
      'Most a farmer pays as premium: 2% for kharif food and oilseed crops, 1.5% for rabi food and oilseed crops, 5% for annual commercial or horticultural crops.',
      'In the North-Eastern states, Jammu & Kashmir and Himachal Pradesh, the government pays the entire premium.',
      'Covers yield loss of standing crops from non-preventable risks such as fire and lightning, storm and hailstorm, flood and landslide, pests and diseases, and drought.',
      'Prevented sowing: if bad weather stops most insured farmers in a notified area from sowing, claims of up to 25% of the sum insured.',
      'Post-harvest losses: crops left to dry in the field ("cut and spread") are covered for up to 14 days after harvest against cyclone and cyclonic or unseasonal rain.',
      'Localised calamities such as hailstorm, landslide and inundation are assessed farm by farm.',
    ],
    eligibility: [
      'All farmers, including tenant farmers and sharecroppers, growing notified crops in notified areas.',
      'You need an insurable interest in the crop and a valid land record or land tenure agreement.',
      'Apply within the deadline for the season (usually within about two weeks of the start of sowing). Check the exact date for your state and crop on the portal.',
    ],
    exclusions: [
      'Crops or areas that are not notified for the season.',
      'Losses outside the crop season, or from negligence or not following recommended practices.',
      'Not paying your share of the premium.',
      'Losses already compensated from another source.',
    ],
    documents: [
      'Passport-size photograph',
      'Bank passbook',
      'Identity proof (Aadhaar, PAN, voter ID, photo bank passbook, Kisan photo book or NREGA job card)',
      'Address proof',
      'Land record (Record of Rights / Land Possession Certificate) or a tenancy agreement the state allows',
      'Declaration of the crop sown or to be sown',
    ],
    howToApply: [
      'Apply yourself on pmfby.gov.in ("Farmer Corner"), or through a Common Service Centre (CSC). If you have a crop loan, ask your bank whether you are already enrolled.',
      'On the portal: register as a guest farmer, log in with your mobile number and OTP, fill in the application, upload documents and pay your share of the premium.',
      'Keep the receipt. Track the application with "Application Status" on the portal.',
      'Report crop loss quickly: call 14447 or use the portal or app.',
    ],
    applyAt: { label: 'pmfby.gov.in: Farmer Corner', url: 'https://pmfby.gov.in/' },
    statusCheck: { label: 'Application Status on pmfby.gov.in', url: 'https://pmfby.gov.in/' },
    helpline: { label: 'Krishi Rakshak Portal & Helpline (queries, grievances, reporting crop loss)', number: '14447' },
    sources: [
      { label: 'myScheme (Government of India): PMFBY', url: 'https://www.myscheme.gov.in/schemes/pmfby' },
      { label: 'PMFBY revamped operational guidelines (2020)', url: 'https://pmfby.gov.in/pdf/Revamped%20Operational%20Guidelines_17th%20August%202020.pdf' },
      { label: 'PMFBY portal', url: 'https://pmfby.gov.in/' },
    ],
    checkedOn: CHECKED,
  },
  {
    slug: 'kcc',
    name: 'Kisan Credit Card (KCC)',
    shortName: 'KCC',
    authority: 'Ministry of Agriculture and Farmers Welfare, with banks under Reserve Bank of India rules',
    purpose:
      'Timely bank credit for farmers through a single card account: crop cultivation, post-harvest expenses, household needs, upkeep of farm assets, allied activities and investment credit.',
    benefits: [
      'Short-term crop loans at an effective 4% a year: the Government of India gives 2% interest subvention plus a 3% prompt repayment incentive when you repay on time.',
      'One card limit for up to five years, set from the scale of finance for your crops and area, plus amounts for post-harvest and household needs and farm asset repairs.',
      'Withdraw through ATMs, micro-ATMs, bank correspondents, PoS machines at input dealers and mobile banking.',
      'Banks may ask for collateral above certain limits, as per their policy.',
    ],
    eligibility: [
      'Individual or joint borrowers who are owner cultivators.',
      'Tenant farmers, oral lessees and sharecroppers.',
      'Self Help Groups or Joint Liability Groups of farmers, including tenant farmers and sharecroppers.',
    ],
    documents: [
      'Application form',
      'Two passport-size photographs',
      'Identity proof (driving licence, Aadhaar, voter ID or passport)',
      'Address proof',
      'Proof of landholding certified by the revenue authorities',
      'Crops grown, with area',
      'Security documents for higher limits, as the bank asks',
    ],
    howToApply: [
      'Apply at your bank branch, or on your bank’s website under "Kisan Credit Card".',
      'Fill in the form and submit. Online, you get an application reference number.',
      'If you are eligible, the bank contacts you to complete the process.',
    ],
    applyAt: { label: 'Your bank (branch or website)', url: 'https://www.myscheme.gov.in/schemes/kcc' },
    sources: [
      { label: 'myScheme (Government of India): Kisan Credit Card', url: 'https://www.myscheme.gov.in/schemes/kcc' },
      { label: 'PIB factsheet on KCC', url: 'https://pib.gov.in/FactsheetDetails.aspx?Id=148600' },
      { label: 'RBI master circular on KCC', url: 'https://rbidocs.rbi.org.in/rdocs/notification/PDFs/04MCKCC030720171E79A08735884C429CF26F5414AB36D9.PDF' },
    ],
    checkedOn: CHECKED,
  },
  {
    slug: 'pm-kusum',
    name: 'Pradhan Mantri Kisan Urja Suraksha evam Utthaan Mahabhiyan (PM-KUSUM)',
    shortName: 'PM-KUSUM',
    authority: 'Ministry of New and Renewable Energy (MNRE); implemented by designated State Government departments',
    purpose: 'Solar power for farms: replace diesel pumps with solar and let farmers earn from solar power.',
    benefits: [
      'Central government subsidy of up to 30% or 50% of the total cost for standalone (off-grid) solar pumps and for solarising existing grid-connected farm pumps. The state’s share and your own share vary by state.',
      'Farmers can set up grid-connected solar power plants of up to 2 MW on barren or fallow land and sell the electricity to the local DISCOM at a tariff set by the state regulator.',
    ],
    eligibility: [
      'Individual farmers, groups of farmers, FPOs, panchayats, cooperatives and water user associations (eligibility differs by component and state).',
    ],
    documents: ['Aadhaar card', 'Land record (e.g. khasra / khatauni)', 'Bank passbook', 'Declaration form', 'Mobile number', 'Passport-size photo'],
    howToApply: [
      'Apply only through your state’s implementing agency or portal. The national portal lists the agency for each state and component.',
      'Never pay a "registration fee" to a website or caller. Check the agency on the national portal first.',
    ],
    applyAt: { label: 'State implementing agencies (pmkusum.mnre.gov.in)', url: 'https://pmkusum.mnre.gov.in/State_Implementing_Agencies.html' },
    helpline: { label: 'MNRE toll-free', number: '1800-180-3333' },
    warnings: [
      'The ministry warns of fake PM-KUSUM websites that take money from farmers, for example kusumyojanaonline.in.net, pmkisankusumyojana.co.in, onlinekusamyojana.org.in and pmkisankusumyojana.com. Use only mnre.gov.in, pmkusum.mnre.gov.in and your state agency.',
    ],
    sources: [
      { label: 'PM-KUSUM national portal', url: 'https://pmkusum.mnre.gov.in/' },
      { label: 'PM-KUSUM state implementing agencies', url: 'https://pmkusum.mnre.gov.in/State_Implementing_Agencies.html' },
      { label: 'myScheme (Government of India): PM-KUSUM', url: 'https://www.myscheme.gov.in/schemes/pm-kusum' },
    ],
    checkedOn: CHECKED,
  },
  {
    slug: 'aif',
    name: 'Agriculture Infrastructure Fund (AIF)',
    shortName: 'AIF',
    authority: 'Department of Agriculture and Farmers Welfare, Ministry of Agriculture and Farmers Welfare',
    purpose: 'Bank loans with interest relief and a credit guarantee for farm and post-harvest infrastructure, such as storage and processing.',
    benefits: [
      'Interest subvention of 3% a year on loans of up to ₹2 crore per project in one location (the loan itself can be larger).',
      'Credit guarantee cover for loans of up to ₹2 crore.',
      'A cap on the lending rate, so the interest relief reaches the borrower.',
    ],
    eligibility: [
      'Farmers, FPOs, Self Help Groups, Joint Liability Groups, agri-entrepreneurs, start-ups, Primary Agricultural Credit Societies, marketing and multipurpose cooperatives, federations of FPOs and SHGs, APMCs, state agencies and some PPP projects.',
      'A private entity (such as a farmer, agri-entrepreneur or start-up) can get support for at most 25 projects.',
    ],
    howToApply: [
      'Register on the AIF portal (Aadhaar e-KYC) and apply online. The loan is given by a participating bank or lending institution.',
      'See the portal’s document checklist and list of eligible lenders before you apply.',
    ],
    applyAt: { label: 'agriinfra.dac.gov.in', url: 'https://agriinfra.dac.gov.in/' },
    sources: [
      { label: 'AIF portal: key features', url: 'https://agriinfra.dac.gov.in/' },
      { label: 'AIF portal: who can apply', url: 'https://agriinfra.dac.gov.in/Home/WhoCanApply' },
    ],
    checkedOn: CHECKED,
  },
  {
    slug: 'e-nam',
    name: 'e-NAM (National Agriculture Market)',
    shortName: 'e-NAM',
    authority:
      'Ministry of Agriculture and Farmers Welfare; Small Farmers Agribusiness Consortium (SFAC) is the lead implementing agency',
    purpose: 'An online trading portal that links APMC mandis, so farmers can sell to more buyers with transparent price discovery.',
    benefits: [
      'Transparent price discovery and access to more markets and buyers.',
      'Real-time price and arrival information.',
      'Payments by RTGS, NEFT or BHIM UPI.',
      'No fee to register on e-NAM.',
    ],
    eligibility: ['Farmers selling at an e-NAM mandi. You register with the APMC you choose.'],
    documents: ['Name, address, date of birth and mobile number', 'Bank details (passbook or cheque leaf)', 'Any government identity proof'],
    howToApply: [
      'Register on the e-NAM portal or mobile app as "Farmer" and choose your APMC, or register at the gate of the nearest e-NAM mandi.',
      'Log in with the temporary ID sent to your email and complete APMC registration and KYC.',
      'The APMC approves your registration. You then get a permanent e-NAM farmer login.',
    ],
    applyAt: { label: 'enam.gov.in', url: 'https://enam.gov.in/' },
    statusCheck: { label: 'Log in to your e-NAM dashboard', url: 'https://enam.gov.in/login' },
    helpline: { label: 'e-NAM toll-free', number: '1800 270 0224' },
    sources: [
      { label: 'e-NAM portal', url: 'https://enam.gov.in/' },
      { label: 'e-NAM registration guideline', url: 'https://enam.gov.in/resources/registration-guideline' },
      { label: 'e-NAM for farmers', url: 'https://enam.gov.in/stakeholders-Involved/farmers' },
    ],
    checkedOn: CHECKED,
  },
];

export function getSchemeGuide(slug: string): SchemeGuide | undefined {
  return SCHEME_GUIDES.find((g) => g.slug === slug);
}

/** True when the guide was last checked more than SCHEME_REVIEW_DAYS ago. */
export function isGuideStale(guide: Pick<SchemeGuide, 'checkedOn'>, now: Date = new Date()): boolean {
  const checked = Date.parse(guide.checkedOn);
  if (Number.isNaN(checked)) return true;
  return now.getTime() - checked > SCHEME_REVIEW_DAYS * 864e5;
}

export function hostOf(url: string): string {
  try {
    return new URL(url).hostname.replace(/^www\./, '');
  } catch {
    return url;
  }
}
