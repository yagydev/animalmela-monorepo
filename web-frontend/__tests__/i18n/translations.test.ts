import fs from 'fs';
import path from 'path';
import en from '../../src/i18n/en';
import hi from '../../src/i18n/hi';
import { legacyEn, legacyHi } from '../../src/i18n/legacy';

type Tree = { [k: string]: string | Tree };

function flatten(tree: Tree, prefix = ''): Record<string, string> {
  const out: Record<string, string> = {};
  for (const [k, v] of Object.entries(tree)) {
    const key = prefix ? `${prefix}.${k}` : k;
    if (typeof v === 'string') out[key] = v;
    else Object.assign(out, flatten(v, key));
  }
  return out;
}

const enFlat: Record<string, string> = { ...legacyEn, ...flatten(en as unknown as Tree) };
const hiFlat: Record<string, string> = { ...legacyHi, ...flatten(hi as unknown as Tree) };

function sourceFiles(dir: string): string[] {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((d) => {
    const p = path.join(dir, d.name);
    if (d.isDirectory()) return sourceFiles(p);
    return /\.tsx?$/.test(d.name) ? [p] : [];
  });
}

describe('translations', () => {
  it('Hindi has every English string, with the same {{placeholders}}', () => {
    const placeholders = (s: string) => (s.match(/\{\{\w+\}\}/g) ?? []).sort().join(',');
    for (const [key, value] of Object.entries(enFlat)) {
      expect({ key, present: typeof hiFlat[key] === 'string' && hiFlat[key].length > 0 }).toEqual({ key, present: true });
      expect({ key, placeholders: placeholders(hiFlat[key]) }).toEqual({ key, placeholders: placeholders(value) });
    }
    expect(Object.keys(hiFlat).filter((k) => !(k in enFlat))).toEqual([]);
  });

  it('every literal key used in the app exists', () => {
    const used = new Set<string>();
    for (const file of sourceFiles(path.join(__dirname, '../../src'))) {
      const src = fs.readFileSync(file, 'utf8');
      if (!/useTranslation|<T k=/.test(src)) continue;
      for (const m of Array.from(src.matchAll(/\bt\(\s*'([^'$`]+)'/g))) used.add(m[1]);
      for (const m of Array.from(src.matchAll(/<T k="([^"]+)"/g))) used.add(m[1]);
      for (const m of Array.from(src.matchAll(/'((?:training|home|auth|events|news|market|pages|pwa|tabs|header|errors|footerX?)\.[\w.-]+)'/g))) used.add(m[1]);
    }
    const missing = Array.from(used).filter((k) => !(k in enFlat));
    expect(missing).toEqual([]);
  });

  it('keys built from ids at runtime exist', () => {
    const ids: Record<string, string[]> = {
      'market.cat': ['all', 'equipment', 'livestock', 'product'],
      'market.cond': ['all', 'new', 'used'],
      'market.sort': ['createdAt', 'price-asc', 'price-desc', 'name'],
      'news.cat': ['all', 'policy', 'market', 'technology', 'agriculture', 'farmer-stories', 'livestock', 'export'],
      tabs: ['home', 'melas', 'market', 'learn', 'account', 'signIn'],
      home: ['qMelas', 'qBuy', 'qSell', 'qSchemes', 'qLivestock', 'qTraining', 'f1t', 'f6d'],
    };
    const missing = Object.entries(ids).flatMap(([prefix, list]) =>
      list.map((id) => `${prefix}.${id}`).filter((k) => !(k in enFlat)),
    );
    expect(missing).toEqual([]);
  });
});
