import fs from 'fs';
import path from 'path';
import { TRUST_PAGES } from '../../src/components/legal/PolicyPage';
import { footerMatrix, getRoute } from '../../src/config/appMatrix';

const appDir = path.join(__dirname, '../../src/app');
const footerPaths: string[] = Object.values(footerMatrix).flat();

describe('trust and policy pages', () => {
  it.each(TRUST_PAGES.map((p) => p.path))('%s has a page with its own canonical URL', (route) => {
    const file = path.join(appDir, route, 'page.tsx');
    expect(fs.existsSync(file)).toBe(true);
    expect(fs.readFileSync(file, 'utf8')).toContain(`canonical: '${route}'`);
  });

  it('every trust page is linked from the footer and known to the route matrix', () => {
    for (const { path: p } of TRUST_PAGES) {
      expect({ p, inFooter: footerPaths.includes(p) }).toEqual({ p, inFooter: true });
      expect(() => getRoute(p)).not.toThrow();
    }
  });

  it('no trust page promises payment protection, escrow or a guarantee', () => {
    const promise = /(payment|purchase) protection|escrow (service|protection)|guarantee(d)? (the|your) (sale|purchase|payment)/i;
    for (const { path: p } of TRUST_PAGES) {
      const src = fs.readFileSync(path.join(appDir, p, 'page.tsx'), 'utf8');
      // Saying we *don't* offer these is fine; offering them is not.
      const offending = src
        .split('\n')
        .filter((line) => promise.test(line) && !/(not|n’t|n't|no|never)\b/i.test(line));
      expect({ p, offending }).toEqual({ p, offending: [] });
    }
  });
});
