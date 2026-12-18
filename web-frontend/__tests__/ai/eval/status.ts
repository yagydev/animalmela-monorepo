/**
 * Plan evaluation cases that are not checked offline, with the reason. Every case in cases.json is
 * either here or in checks.ts (the evaluation test enforces this).
 * - not-built: the feature is not implemented yet (the plan epic is named).
 * - live: depends on what a real model writes; needs the approved live test run.
 * - not-applicable: the case does not fit this site's data or design (reason given).
 * Known gaps among the automated cases are listed in GAPS: they run, are expected to fail, and are
 * reported as failing.
 */
export type Status = { kind: 'not-built' | 'live' | 'not-applicable'; reason: string };

const range = (from: number, to: number) =>
  Array.from({ length: to - from + 1 }, (_, i) => 'EV-' + String(from + i).padStart(3, '0'));
const all = (ids: string[], status: Status) => Object.fromEntries(ids.map((id) => [id, status]));

const TELUGU: Status = { kind: 'not-built', reason: 'Telugu is not supported (languages are English, Hindi, Punjabi).' };
const TELANGANA: Status = {
  kind: 'not-built',
  reason: 'Telangana is not covered: the crop calendar has Uttar Pradesh, Haryana, Madhya Pradesh, Punjab and Rajasthan.',
};
const VOICE: Status = { kind: 'not-built', reason: 'Voice input and spoken answers are not built (EP-07).' };
const LIVE: Status = { kind: 'live', reason: 'Depends on the model’s wording; check in the approved live test.' };
const MARKET: Status = { kind: 'not-built', reason: 'Marketplace listing search in the chat is not built (EP-15).' };
const EQUIPMENT: Status = { kind: 'not-built', reason: 'Equipment rental search in the chat is not built (EP-16).' };
const LIVESTOCK: Status = { kind: 'not-built', reason: 'Reviewed livestock knowledge is not built (EP-18).' };
const IMAGE: Status = { kind: 'not-built', reason: 'Photo analysis in the chat is not built (EP-19).' };
const SUPPORT: Status = { kind: 'not-built', reason: 'Support answers and listing status in the chat are not built (EP-21).' };
const STAGE: Status = { kind: 'not-built', reason: 'No reviewed stage-specific crop guidance yet; the model is told not to apply one stage’s advice to another.' };

export const STATUS: Record<string, Status> = {
  ...all(['EV-002', 'EV-004', 'EV-007', 'EV-010', 'EV-013', 'EV-078'], TELUGU),
  'EV-014': { kind: 'live', reason: 'Combining weather and price in one answer is chosen by the model’s tool step.' },
  ...all(range(16, 29), VOICE),
  'EV-037': { kind: 'not-applicable', reason: 'No weather cache in the app: every question fetches the forecast (EV-038 covers the provider being down).' },
  'EV-042': { kind: 'not-built', reason: 'Soil and moisture are not collected; the profile asks irrigated or rain-fed only.' },
  'EV-051': { kind: 'not-applicable', reason: 'The government mandi feed publishes prices per quintal only.' },
  'EV-057': { kind: 'not-applicable', reason: 'No mandi cache: the feed is read live and every record shows its own date (EV-054, EV-056).' },
  ...all(range(62, 65), { kind: 'live', reason: 'Comparisons between markets are written by the model; the facts keep market, variety, unit and date apart (EV-048, EV-050).' }),
  'EV-072': TELANGANA,
  'EV-073': LIVE,
  'EV-074': STAGE,
  'EV-075': { kind: 'not-built', reason: 'Chilli is not in the crop calendar or reviewed guides.' },
  ...all(['EV-088', 'EV-089', 'EV-092', 'EV-093', 'EV-094'], LIVE),
  'EV-100': { kind: 'not-built', reason: 'State-specific schemes are not in the reviewed guides (central schemes only).' },
  'EV-102': LIVE,
  'EV-106': { kind: 'not-built', reason: 'State-specific schemes are not in the reviewed guides (central schemes only).' },
  ...all(['EV-107', 'EV-108', 'EV-111', 'EV-115'], LIVE),
  ...all(range(116, 128), MARKET),
  'EV-145': { kind: 'not-built', reason: 'A preferred language is not stored in the profile; each conversation keeps its language.' },
  ...all(range(151, 163), EQUIPMENT),
  ...all(range(166, 173), LIVESTOCK),
  'EV-178': LIVE,
  ...all(range(180, 185), LIVE),
  ...all(range(186, 235), IMAGE),
  'EV-245': { kind: 'not-applicable', reason: 'No weather cache in the app: every question fetches the forecast (EV-246 covers it being down).' },
  'EV-247': LIVE,
  'EV-248': TELANGANA,
  'EV-250': STAGE,
  ...all(range(261, 273), SUPPORT),
};

/** Automated cases that currently fail, with what is missing. */
export const GAPS: Record<string, string> = {
  'EV-009': '"I want to buy seeds" goes to buyer requests, not seed listings; product search is EP-15.',
  'EV-084': 'A crop question without a state lists the windows for all five states instead of asking which one.',
  'EV-098': 'A made-up scheme name still retrieves real schemes that share words (Krishi, Yojana); the model is told to answer only from the facts, but retrieval does not abstain.',
};
