import fs from 'node:fs';
import path from 'node:path';
import { GOLDEN, HELD_OUT, OFF_TOPIC } from '../../lib/ai/knowledge/golden';
import {
  FAQS,
  faqReply,
  isAccountChange,
  isPlatformQuestion,
  isStatusQuestion,
  listingStatus,
  supportMatch,
  supportReply,
  type OwnListing,
} from '../../lib/ai/support';
import { POLICY_LAST_UPDATED } from '../../src/components/legal/PolicyPage';

const page = (href: string) => path.join(__dirname, '../../src/app', href, 'page.tsx');

test('every support answer links to a page that exists', () => {
  for (const f of FAQS) expect([f.id, fs.existsSync(page(f.href))]).toEqual([f.id, true]);
  for (const href of ['/dashboard', '/settings', '/grievance', '/help']) expect(fs.existsSync(page(href))).toBe(true);
});

test.each([
  ['How do I log in? I did not get the OTP', 'sign-in'],
  ['how to sell my buffalo on kisaan mela', 'sell'],
  ['भैंस बेचने के लिए लिस्टिंग कैसे डालें', 'sell'],
  ['ਮੱਝ ਵੇਚਣ ਲਈ ਲਿਸਟ ਕਿਵੇਂ ਕਰਾਂ', 'sell'],
  ['What does the verified badge on a seller mean?', 'verified'],
  ['I paid for an order and want a refund', 'refund'],
  ['मुझे रिफंड चाहिए', 'refund'],
  ['Is there a fee to post a listing on Kisaan Mela?', 'fees'],
  ['how do I report a fake listing', 'complaint'],
  ['My problem is still not resolved, I want to talk to a person', 'contact'],
])('%s → %s', (q, id) => expect(supportMatch(q)?.id).toBe(id));

test('farming questions are not taken as support questions', () => {
  const farming = [...GOLDEN, ...HELD_OUT].map((g) => g.q).concat(OFF_TOPIC, [
    'wheat sowing time in Punjab',
    'गेहूं बेचना है, मंडी भाव क्या है',
    'what is the plan for wheat irrigation',
    'electricity charges for tubewell scheme',
    'my pump is not working, what to check',
    'change the number of plants per acre',
    'buy wheat seed',
    'tractor on rent in Ludhiana',
  ]);
  for (const q of farming) expect([q, supportMatch(q)?.id, isAccountChange(q), isStatusQuestion(q)]).toEqual([q, undefined, false, false]);
});

test('a published answer carries its page, version date and the support contact', () => {
  const r = faqReply(FAQS.find((f) => f.id === 'refund')!);
  expect(r.matched).toBe(true);
  expect(r.text).toMatch(/https:\/\/www\.kisaanmela\.com\/refund-policy/);
  expect(r.text).toMatch(new RegExp(`As published on ${POLICY_LAST_UPDATED}`));
  expect(r.text).toMatch(/support@kisaanmela\.com/);
  const old = faqReply({ ...FAQS[0], updated: '1 January 2025' });
  expect(old.text).toMatch(/may be out of date/);
  expect(old.text).not.toMatch(/As published on/);
});

test('account and listing changes are refused with where the owner can make them', async () => {
  for (const q of ['delete this listing 64b7f0c2a1b2c3d4e5f60718', 'change my phone number', 'please deactivate my account', 'मेरा खाता हटा दो'])
    expect([q, isAccountChange(q)]).toEqual([q, true]);
  expect(isAccountChange('delete my farm profile')).toBe(false);
  const r = await supportReply('delete my account', undefined, 'en');
  expect(r).toMatchObject({ matched: false, href: '/dashboard' });
  expect(r!.text).toMatch(/cannot change, delete or approve/);
  expect(r!.text).toMatch(/\/settings/);
});

// SYNTHETIC TEST FIXTURES, not real listings.
const now = new Date('2026-12-18T06:00:00Z');
const OWN: OwnListing[] = [
  { id: 'aaaaaaaaaaaaaaaaaaaaaaa1', name: 'Murrah buffalo (fixture)', category: 'livestock', status: 'approved', expiresAt: new Date('2027-01-17T06:00:00Z') },
  { id: 'aaaaaaaaaaaaaaaaaaaaaaa2', name: 'Sahiwal cow (fixture)', category: 'livestock', status: 'pending' },
  { id: 'aaaaaaaaaaaaaaaaaaaaaaa3', name: 'Goat (fixture)', category: 'livestock', status: 'rejected', note: 'Photos are not of the animal.' },
  { id: 'aaaaaaaaaaaaaaaaaaaaaaa4', name: 'Seed drill (fixture)', category: 'equipment', status: 'approved', expiresAt: new Date('2026-12-01T06:00:00Z') },
];

test('listing status: only the owner’s own listings, exact status, no model needed', async () => {
  const seen: string[] = [];
  const source = async (owner: string) => {
    seen.push(owner);
    return owner === 'alice' ? OWN : [];
  };
  expect(isStatusQuestion('what is the status of my listing')).toBe(true);
  expect(isStatusQuestion('मेरी लिस्टिंग की स्थिति क्या है')).toBe(true);
  const r = await listingStatus('status of my listings', { owner: 'alice', source }, 'en', now);
  expect(seen).toEqual(['alice']);
  expect(r.matched).toBe(false);
  expect(r.text).toMatch(/Murrah buffalo \(fixture\): approved and live until 17 Jan 2027\./);
  expect(r.text).toMatch(/Sahiwal cow \(fixture\): pending review\./);
  expect(r.text).toMatch(/Goat \(fixture\): rejected \(note: Photos are not of the animal\.\)\./);
  expect(r.text).toMatch(/Seed drill \(fixture\): expired on 1 Dec 2026\./);
  expect(r.text).toMatch(/support@kisaanmela\.com/);
});

test('listing status: another seller’s listing id gets no detail', async () => {
  const source = async (owner: string) => (owner === 'alice' ? OWN : []);
  const r = await listingStatus('is listing bbbbbbbbbbbbbbbbbbbbbbb9 approved?', { owner: 'alice', source }, 'en', now);
  expect(r.text).toMatch(/only show listings posted from your own account/);
  expect(r.text).not.toMatch(/fixture/);
  const mine = await listingStatus('is listing aaaaaaaaaaaaaaaaaaaaaaa2 approved?', { owner: 'alice', source }, 'en', now);
  expect(mine.text).toMatch(/Sahiwal cow/);
  expect(mine.text).not.toMatch(/Murrah/);
});

test('listing status: signed out, store down, and no listings', async () => {
  const source = jest.fn(async () => OWN);
  expect((await listingStatus('status of my listing', { source }, 'en')).text).toMatch(/Sign in to see the status/);
  expect(source).not.toHaveBeenCalled();
  const down = await listingStatus('status of my listing', { owner: 'alice', source: async () => Promise.reject(new Error('down')) }, 'hi');
  expect(down.text).toMatch(/डैशबोर्ड/);
  expect(down.text).toMatch(/\+91-9999778321/);
  expect((await listingStatus('status of my listing', { owner: 'bob', source: async () => [] }, 'en')).text).toMatch(/no listings on Kisaan Mela yet/);
});

test('platform questions are recognised for the "not in our pages" answer', () => {
  expect(isPlatformQuestion('Does the Kisaan Mela app have a loan calculator?')).toBe(true);
  expect(isPlatformQuestion('wheat sowing time in Punjab')).toBe(false);
});
