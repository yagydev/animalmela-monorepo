import { isShopping } from '../../lib/shopping';
import { isRentalQuestion, rentalQuery, rentalReply, searchRentals, type RentalRow } from '../../lib/ai/rentals';

test('rental questions in English, Hindi, Punjabi and romanized Hindi', () => {
  for (const q of ['tractor on rent in Ludhiana', 'harvester hire Karnal', 'ट्रैक्टर किराये पर चाहिए', 'ਕਿਰਾਏ ਉੱਤੇ ਟਰੈਕਟਰ', 'tractor kiraye par', 'book tractor now'])
    expect(isRentalQuestion(q)).toBe(true);
  for (const q of ['buy a used tractor', 'When to sow wheat?', 'book a stall at the mela']) expect(isRentalQuestion(q)).toBe(false);
  expect(isShopping('buy a used tractor')).toBe(true);
});

test('machine, size and place come from the question; the confirmed profile fills a missing place', () => {
  expect(rentalQuery('need 50 HP tractor on rent in Patiala')).toEqual({ location: 'Patiala', terms: ['tractor'], attributes: ['50 hp'] });
  expect(rentalQuery('9 row seed drill on hire', { district: 'Moga' })).toMatchObject({ location: 'Moga', terms: ['drill'], attributes: ['9 row'] });
  expect(rentalQuery('tractor on rent', { state: 'HR' }).location).toBe('Haryana');
  expect(rentalQuery('tractor on rent').location).toBeUndefined();
});

test('size must match; the reply keeps the daily rate and says what is unconfirmed', async () => {
  const row = (id: string, name: string, over: Partial<RentalRow> = {}): RentalRow => ({
    id, name, description: '', location: 'Patiala, Punjab', tags: [], dailyRate: 2500, radius: 20,
    operator: 'Included', fuel: 'Not included', from: '2026-12-01', until: '2027-01-31', terms: 'Minimum two days.', ...over,
  });
  const q = rentalQuery('50 horsepower tractor on rent in Patiala');
  const found = await searchRentals(async () => [row('a', 'Tractor 45hp'), row('b', 'Tractor 50hp')], q, '2026-12-18');
  expect(found.map((r) => r.id)).toEqual(['b']);
  const reply = rentalReply(found, q, 'en', new Date('2026-12-18T06:00:00Z'));
  expect(reply.text).toMatch(/Tractor 50hp: ₹2,500 per day, Patiala, Punjab, operator included, fuel not included, serves up to 20 km, offered 2026-12-01 to 2027-01-31\./);
  expect(reply.text).toMatch(/Deposit: not stated in the listing\. https:\/\/www\.kisaanmela\.com\/marketplace\/equipment\/b/);
  expect(reply.text).toMatch(/Availability for your dates is not confirmed/);
});
