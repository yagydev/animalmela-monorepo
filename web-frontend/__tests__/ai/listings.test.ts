import { budgetIn, isShopping, listingQuery, listingReply, searchListings, type ListingRow } from '../../lib/ai/listings';

test('shopping questions in English, Hindi, Punjabi and romanized Hindi; selling and buyers are not shopping', () => {
  for (const q of ['I want to buy wheat seed', 'बीज खरीदना है', 'ਮੈਂ ਬੀਜ ਖਰੀਦਣਾ ਹੈ', 'gehu ka beej kharidna hai', 'tractor for sale near Karnal'])
    expect(isShopping(q)).toBe(true);
  for (const q of ['I want to sell wheat', 'मुझे खाद बेचना है', 'Find buyers for my mustard', 'खरीदार कहाँ मिलेंगे', 'When to sow wheat?'])
    expect(isShopping(q)).toBe(false);
});

test('budget, category, place and terms come from the question, not the model', () => {
  expect(budgetIn('buy seed under ₹1,500')).toBe(1500);
  expect(budgetIn('500 रुपये तक का बीज')).toBe(500);
  expect(budgetIn('seed 500 tak')).toBe(500);
  expect(budgetIn('buy HD-2967 seed')).toBeUndefined();
  expect(listingQuery('buy wheat seed in Patiala')).toMatchObject({ category: 'product', location: 'Patiala' });
  expect(listingQuery('गेहूं का बीज खरीदना है').terms).toEqual(expect.arrayContaining(['seed', 'wheat']));
  expect(listingQuery('buy a used tractor').category).toBe('equipment');
  expect(listingQuery('भैंस खरीदनी है')).toMatchObject({ category: 'livestock', terms: expect.arrayContaining(['buffalo']) });
});

test('ranking ignores sponsorship; the answer marks it and links each listing', async () => {
  const row = (id: string, over: Partial<ListingRow>): ListingRow => ({
    id, name: 'x', description: '', category: 'product', price: 100, location: 'Ludhiana', tags: [], sponsored: false, ...over,
  });
  const rows = [
    row('a', { name: 'Paid seed', sponsored: true, price: 90, tags: [] }),
    row('b', { name: 'Wheat seed', tags: ['wheat', 'seed'], price: 120, unit: 'kg', quantity: 10 }),
  ];
  const q = listingQuery('buy wheat seed');
  const found = await searchListings(async () => rows, q);
  expect(found.map((r) => r.id)).toEqual(['b', 'a']);
  const reply = listingReply(found, q, 'en', new Date('2026-12-17T06:00:00Z'));
  expect(reply.text).toMatch(/Wheat seed: ₹120 per kg, Ludhiana, 10 kg listed by the seller\. https:\/\/www\.kisaanmela\.com\/marketplace\/product\/b/);
  expect(reply.text).toMatch(/Paid seed \(Sponsored\)/);
  expect(reply.checked).toBe('2026-12-17 11:30 IST');
  expect(listingReply([], q, 'hi').matched).toBe(false);
});
