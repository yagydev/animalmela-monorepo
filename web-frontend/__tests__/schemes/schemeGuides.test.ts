import fs from 'fs';
import path from 'path';
import { SCHEME_GUIDES, SCHEME_REVIEW_DAYS, getSchemeGuide, isGuideStale } from '../../lib/schemes/schemeGuides';

const src = (p: string) => fs.readFileSync(path.join(__dirname, '../../src/app', p), 'utf8');

/** Government domains a guide may cite as a source or send people to. */
const OFFICIAL = /(\.gov\.in|\.nic\.in|^rbidocs\.rbi\.org\.in|^(www\.)?rbi\.org\.in)$/;
const host = (u: string) => new URL(u).hostname;

describe('scheme guides', () => {
  it('have unique slugs and the fields every guide page needs', () => {
    const slugs = SCHEME_GUIDES.map((g) => g.slug);
    expect(new Set(slugs).size).toBe(slugs.length);
    for (const g of SCHEME_GUIDES) {
      expect(g.slug).toMatch(/^[a-z0-9-]+$/);
      expect(g.authority.length).toBeGreaterThan(5);
      expect(g.benefits.length).toBeGreaterThan(0);
      expect(g.eligibility.length).toBeGreaterThan(0);
      expect(g.howToApply.length).toBeGreaterThan(0);
      expect(g.sources.length).toBeGreaterThan(0);
      expect(g.checkedOn).toMatch(/^\d{4}-\d{2}-\d{2}$/);
      expect(Number.isNaN(Date.parse(g.checkedOn))).toBe(false);
    }
  });

  it('cite and link only official government sites, over https', () => {
    for (const g of SCHEME_GUIDES) {
      const links = [...g.sources.map((s) => s.url), g.applyAt.url, ...(g.statusCheck ? [g.statusCheck.url] : [])];
      for (const url of links) {
        expect({ slug: g.slug, url, https: url.startsWith('https://'), official: OFFICIAL.test(host(url)) }).toEqual({
          slug: g.slug,
          url,
          https: true,
          official: true,
        });
      }
    }
  });

  it(`are flagged as possibly out of date ${SCHEME_REVIEW_DAYS} days after they were checked`, () => {
    const checked = new Date('2027-01-01');
    const after = (days: number) => new Date(checked.getTime() + days * 864e5);
    expect(isGuideStale({ checkedOn: '2027-01-01' }, after(SCHEME_REVIEW_DAYS - 1))).toBe(false);
    expect(isGuideStale({ checkedOn: '2027-01-01' }, after(SCHEME_REVIEW_DAYS + 1))).toBe(true);
    expect(isGuideStale({ checkedOn: 'not a date' })).toBe(true);
  });

  it('includes the PM-KISAN exclusions, and the scheme is not limited to small farmers', () => {
    const g = getSchemeGuide('pm-kisan')!;
    expect(g.eligibility.join(' ')).toMatch(/All landholding farmer families/);
    expect(g.exclusions!.join(' ')).toMatch(/income tax/);
    expect(src('schemes/page.tsx')).not.toMatch(/small and marginal farmer families/);
  });
});

describe('/schemes cards', () => {
  const page = src('schemes/page.tsx');

  it('only claim a checked date for schemes that have a guide with the same date', () => {
    const cards = page.split(/\n  \{\n    id: '/).slice(1);
    for (const card of cards) {
      const id = card.slice(0, card.indexOf("'"));
      const checked = card.match(/lastVerified: '([\d-]+)'/)?.[1];
      if (checked) expect({ id, checkedOn: getSchemeGuide(id)?.checkedOn }).toEqual({ id, checkedOn: checked });
    }
    for (const g of SCHEME_GUIDES) expect(page).toContain(`id: '${g.slug}'`);
  });

  it('do not call the site the Government of India', () => {
    expect(page).not.toMatch(/bi\('Government of India'/);
  });
});

describe('scheme status page', () => {
  it('no longer shows made-up application timelines', () => {
    const dir = path.join(__dirname, '../../src/app/training/subsidies/tracking');
    const all = fs.readdirSync(dir).map((f) => fs.readFileSync(path.join(dir, f), 'utf8')).join('\n');
    expect(all).not.toMatch(/MOCK_DATA|DEFAULT_RESULT|APP123456/);
    expect(all).toMatch(/statusCheck/);
  });

  it('every status link in a guide is an official page', () => {
    for (const g of SCHEME_GUIDES.filter((x) => x.statusCheck)) {
      expect(OFFICIAL.test(host(g.statusCheck!.url))).toBe(true);
    }
  });
});
