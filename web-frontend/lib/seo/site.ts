/**
 * Canonical site identity for metadata, sitemap, robots and JSON-LD.
 *
 * The site is served from www.kisaanmela.com. The bare apex host is not served by the
 * Next.js app, so every absolute URL we hand to crawlers must use the www host.
 */
import type { EventVerification } from '@/lib/cmsEventTypes';
import { getEventTrust, SCHEMA_EVENT_STATUS, shouldEmitEventStructuredData } from '@/lib/events/eventVerification';

export const SITE_URL = 'https://www.kisaanmela.com';
export const SITE_NAME = 'Kisaan Mela';
export const SITE_DESCRIPTION =
  'Kisaan Mela (kisaanmela.com) is an Indian online marketplace where farmers buy and sell livestock such as cows, buffaloes, goats and sheep, find kisan melas (agricultural fairs), and learn about farming and government schemes.';
export const SUPPORT_PHONE = '+91-9999778321';
export const LOGO_URL = `${SITE_URL}/icons/icon-512x512.png`;

/** Absolute URL on the canonical host for a site path such as `/about`. */
export function absoluteUrl(path = '/'): string {
  if (/^https?:\/\//i.test(path)) return path;
  return `${SITE_URL}${path.startsWith('/') ? path : `/${path}`}`;
}

/** Serialize JSON-LD for a <script> tag, escaping `<` so user text cannot close the tag. */
export function jsonLdString(data: unknown): string {
  return JSON.stringify(data).replace(/</g, '\\u003c');
}

export function organizationJsonLd() {
  return {
    '@context': 'https://schema.org',
    '@type': 'Organization',
    '@id': `${SITE_URL}/#organization`,
    name: SITE_NAME,
    alternateName: ['KisaanMela', 'Kisaanmela.com', 'किसान मेला'],
    url: SITE_URL,
    logo: LOGO_URL,
    description: SITE_DESCRIPTION,
    areaServed: { '@type': 'Country', name: 'India' },
    contactPoint: {
      '@type': 'ContactPoint',
      telephone: SUPPORT_PHONE,
      contactType: 'customer support',
      areaServed: 'IN',
      availableLanguage: ['English', 'Hindi'],
    },
  };
}

export function websiteJsonLd() {
  return {
    '@context': 'https://schema.org',
    '@type': 'WebSite',
    '@id': `${SITE_URL}/#website`,
    name: SITE_NAME,
    url: SITE_URL,
    inLanguage: ['en-IN', 'hi-IN'],
    publisher: { '@id': `${SITE_URL}/#organization` },
    potentialAction: {
      '@type': 'SearchAction',
      target: {
        '@type': 'EntryPoint',
        urlTemplate: `${SITE_URL}/marketplace/livestock?q={search_term_string}`,
      },
      'query-input': 'required name=search_term_string',
    },
  };
}

export type Crumb = { name: string; path: string };

export function breadcrumbJsonLd(crumbs: Crumb[]) {
  return {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: crumbs.map((c, i) => ({
      '@type': 'ListItem',
      position: i + 1,
      name: c.name,
      item: absoluteUrl(c.path),
    })),
  };
}

export type Faq = { question: string; answer: string };

export function faqJsonLd(faqs: Faq[]) {
  return {
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    mainEntity: faqs.map((f) => ({
      '@type': 'Question',
      name: f.question,
      acceptedAnswer: { '@type': 'Answer', text: f.answer },
    })),
  };
}

type EventInput = {
  title?: string;
  slug?: string;
  description?: string;
  date?: string;
  endDate?: string;
  location?: { name?: string; address?: string; city?: string; state?: string; pincode?: string };
  image?: { url?: string };
  verification?: EventVerification;
};

/**
 * schema.org Event for a kisan mela, or null when it has no valid start date (required by schema.org)
 * or its dates haven't been confirmed (see shouldEmitEventStructuredData): search engines would
 * otherwise show an invented date as fact.
 */
export function eventJsonLd(e: EventInput) {
  const start = e.date ? new Date(e.date) : null;
  if (!e.title || !e.slug || !start || Number.isNaN(start.getTime())) return null;
  if (!shouldEmitEventStructuredData(e)) return null;
  const trust = getEventTrust(e);
  const end = e.endDate ? new Date(e.endDate) : null;
  const loc = e.location ?? {};
  const url = absoluteUrl(`/events/${encodeURIComponent(e.slug)}`);
  return {
    '@context': 'https://schema.org',
    '@type': 'Event',
    name: e.title,
    ...(e.description ? { description: e.description } : {}),
    url,
    startDate: start.toISOString(),
    ...(end && !Number.isNaN(end.getTime()) ? { endDate: end.toISOString() } : {}),
    eventAttendanceMode: 'https://schema.org/OfflineEventAttendanceMode',
    eventStatus: SCHEMA_EVENT_STATUS[trust.status],
    location: {
      '@type': 'Place',
      name: loc.name || loc.city || 'India',
      address: {
        '@type': 'PostalAddress',
        ...(loc.address ? { streetAddress: loc.address } : {}),
        ...(loc.city ? { addressLocality: loc.city } : {}),
        ...(loc.state ? { addressRegion: loc.state } : {}),
        ...(loc.pincode ? { postalCode: loc.pincode } : {}),
        addressCountry: 'IN',
      },
    },
    ...(e.image?.url ? { image: [absoluteUrl(e.image.url)] } : {}),
    // The organiser is whoever runs the mela; Kisaan Mela only lists it.
    ...(trust.organiserName ? { organizer: { '@type': 'Organization', name: trust.organiserName } } : {}),
    ...(trust.registrationUrl ? { offers: { '@type': 'Offer', url: trust.registrationUrl } } : {}),
  };
}
