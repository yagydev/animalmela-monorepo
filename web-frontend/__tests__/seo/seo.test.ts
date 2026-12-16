import fs from 'fs';
import path from 'path';
import robots from '../../src/app/robots';
import { SITE_FAQS } from '../../lib/seo/faq';
import {
  SITE_URL,
  absoluteUrl,
  breadcrumbJsonLd,
  eventJsonLd,
  faqJsonLd,
  jsonLdString,
  websiteJsonLd,
} from '../../lib/seo/site';

const ROOT = path.join(__dirname, '../..');

describe('robots.txt', () => {
  const r = robots();
  const rules = Array.isArray(r.rules) ? r.rules : [r.rules];
  const agents = rules.flatMap((rule) => [rule.userAgent].flat());

  it.each(['OAI-SearchBot', 'ChatGPT-User', 'GPTBot', 'Bingbot', 'ClaudeBot', 'PerplexityBot', 'Google-Extended', '*'])(
    'allows %s',
    (bot) => {
      expect(agents).toContain(bot);
      const rule = rules.find((x) => [x.userAgent].flat().includes(bot))!;
      expect(rule.allow).toBe('/');
      expect([rule.disallow].flat()).not.toContain('/');
    }
  );

  it('points at the sitemap on the www host', () => {
    expect(r.sitemap).toBe('https://www.kisaanmela.com/sitemap.xml');
  });
});

describe('site URL helpers', () => {
  it('uses the www host, which is the one served by the app', () => {
    expect(SITE_URL).toBe('https://www.kisaanmela.com');
    expect(absoluteUrl('/about')).toBe('https://www.kisaanmela.com/about');
    expect(absoluteUrl('events')).toBe('https://www.kisaanmela.com/events');
    expect(absoluteUrl('https://cdn.example.com/a.jpg')).toBe('https://cdn.example.com/a.jpg');
  });

  it('escapes < so JSON-LD cannot close its script tag', () => {
    const out = jsonLdString({ name: '</script><script>alert(1)</script>' });
    expect(out).not.toContain('</script>');
    expect(JSON.parse(out).name).toBe('</script><script>alert(1)</script>');
  });

  it('declares a SearchAction that the livestock page understands', () => {
    expect(websiteJsonLd().potentialAction.target.urlTemplate).toBe(
      'https://www.kisaanmela.com/marketplace/livestock?q={search_term_string}'
    );
  });

  it('builds breadcrumbs with absolute URLs and positions', () => {
    const b = breadcrumbJsonLd([{ name: 'Home', path: '/' }, { name: 'Events', path: '/events' }]);
    expect(b.itemListElement.map((i) => [i.position, i.item])).toEqual([
      [1, 'https://www.kisaanmela.com/'],
      [2, 'https://www.kisaanmela.com/events'],
    ]);
  });

  it('builds an FAQPage from the site FAQ', () => {
    const f = faqJsonLd(SITE_FAQS);
    expect(f['@type']).toBe('FAQPage');
    expect(f.mainEntity.length).toBe(SITE_FAQS.length);
    expect(f.mainEntity[0].name).toBe('What is Kisaan Mela?');
  });
});

describe('eventJsonLd', () => {
  it('returns an Event with ISO dates and an Indian address', () => {
    const e = eventJsonLd({
      title: 'Pashu Mela',
      slug: 'pashu mela',
      date: '2027-01-10',
      endDate: '2027-01-12',
      location: { name: 'Mandi ground', city: 'Karnal', state: 'Haryana' },
      verification: { eventStatus: 'confirmed', organiserName: 'NDRI Karnal', registrationUrl: 'https://example.org/reg' },
    })!;
    expect(e['@type']).toBe('Event');
    expect(e.eventStatus).toBe('https://schema.org/EventScheduled');
    expect(e.organizer).toEqual({ '@type': 'Organization', name: 'NDRI Karnal' });
    expect(e.offers).toEqual({ '@type': 'Offer', url: 'https://example.org/reg' });
    expect(e.url).toBe('https://www.kisaanmela.com/events/pashu%20mela');
    expect(e.startDate).toBe('2027-01-10T00:00:00.000Z');
    expect(e.endDate).toBe('2027-01-12T00:00:00.000Z');
    expect(e.location.address).toMatchObject({ addressLocality: 'Karnal', addressRegion: 'Haryana', addressCountry: 'IN' });
  });

  it('returns null without a valid start date', () => {
    expect(eventJsonLd({ title: 'X', slug: 'x' })).toBeNull();
    expect(eventJsonLd({ title: 'X', slug: 'x', date: 'sometime in March' })).toBeNull();
  });

  it('returns null until the dates are confirmed, and marks postponed events', () => {
    const base = { title: 'X', slug: 'x', date: '2027-01-10' };
    expect(eventJsonLd(base)).toBeNull();
    expect(eventJsonLd({ ...base, verification: { eventStatus: 'confirmed', datesConfirmed: false } })).toBeNull();
    expect(eventJsonLd({ ...base, verification: { eventStatus: 'cancelled', datesConfirmed: true } })).toBeNull();
    expect(eventJsonLd({ ...base, verification: { eventStatus: 'postponed', datesConfirmed: true } })!.eventStatus).toBe(
      'https://schema.org/EventPostponed'
    );
  });
});

describe('canonical host', () => {
  function files(dir: string): string[] {
    return fs.readdirSync(dir, { withFileTypes: true }).flatMap((d) => {
      const p = path.join(dir, d.name);
      return d.isDirectory() ? files(p) : /\.(tsx?|txt)$/.test(d.name) ? [p] : [];
    });
  }

  it('never points crawlers at the bare apex host, which does not serve the app', () => {
    const offenders = [...files(path.join(ROOT, 'src/app')), ...files(path.join(ROOT, 'lib/seo')), path.join(ROOT, 'public/llms.txt')]
      .filter((f) => /https?:\/\/kisaanmela\.com/.test(fs.readFileSync(f, 'utf8')))
      .map((f) => path.relative(ROOT, f));
    expect(offenders).toEqual([]);
  });

  it('does not set a site-wide canonical in the root layout', () => {
    const layout = fs.readFileSync(path.join(ROOT, 'src/app/layout.tsx'), 'utf8');
    expect(layout).not.toMatch(/canonical/);
  });

  it('serves llms.txt with links on the www host', () => {
    const llms = fs.readFileSync(path.join(ROOT, 'public/llms.txt'), 'utf8');
    expect(llms.startsWith('# Kisaan Mela')).toBe(true);
    expect(llms).toContain('https://www.kisaanmela.com/marketplace/livestock');
  });
});
