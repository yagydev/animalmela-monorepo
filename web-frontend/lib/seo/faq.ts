import type { Faq } from './site';

/**
 * Short, factual answers about Kisaan Mela, written so search engines and AI assistants
 * can quote them directly. Rendered as visible text on /how-it-works and as FAQPage JSON-LD.
 * Keep every answer true to how the product works today.
 */
export const SITE_FAQS: Faq[] = [
  {
    question: 'What is Kisaan Mela?',
    answer:
      'Kisaan Mela (kisaanmela.com) is an Indian online marketplace for farmers. Farmers and dairy owners list cows, buffaloes, goats, sheep and poultry for sale, and buyers contact them directly. The site also lists kisan melas (agricultural fairs) across India and has guides on livestock prices, feeding and government schemes.',
  },
  {
    question: 'How do I buy a cow or buffalo on Kisaan Mela?',
    answer:
      'Open the livestock marketplace at kisaanmela.com/marketplace/livestock, filter by animal type, state, breed, milk yield and price, then contact the seller through the enquiry form or WhatsApp. Always visit the animal in person, milk it yourself to check the yield, and never pay the full amount in advance.',
  },
  {
    question: 'How do I sell my animal on Kisaan Mela?',
    answer:
      'Create an account, choose "List your animal" and fill in the animal type, breed, age, lactation, milk yield, price and location, with clear photos. Listings are reviewed before they go live, and buyers then contact you through the site.',
  },
  {
    question: 'Is it free to list livestock on Kisaan Mela?',
    answer:
      'Yes. Livestock listings are free. Sellers can also boost a listing as Featured for more visibility; boosting is currently free too, and any future price will be shown before anyone is charged.',
  },
  {
    question: 'Which animals can be bought and sold?',
    answer: 'Cows, buffaloes, goats, sheep and poultry.',
  },
  {
    question: 'Does Kisaan Mela verify sellers?',
    answer:
      'Sellers can request verification from their dashboard. The Kisaan Mela team reviews the seller and listing and adds a "Verified by KisaanMela" badge when it meets the quality criteria.',
  },
  {
    question: 'What is a kisan mela?',
    answer:
      'A kisan mela is an agricultural fair in India where farmers see new seeds, machinery and techniques, meet agricultural universities and companies, and often trade livestock. Kisaan Mela lists upcoming and past melas with dates and locations at kisaanmela.com/events.',
  },
  {
    question: 'Which languages does Kisaan Mela support?',
    answer: 'English and Hindi.',
  },
  {
    question: 'How do I contact Kisaan Mela?',
    answer: 'Call or WhatsApp +91-9999778321, or use the contact page at kisaanmela.com/contact.',
  },
];
