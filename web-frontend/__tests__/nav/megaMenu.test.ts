import fs from 'fs';
import path from 'path';
import en from '../../src/i18n/en';
import hi from '../../src/i18n/hi';
import pa from '../../src/i18n/pa';
import { activeGroupId, megaMenu, menuHref, plannedGroups, visibleSections } from '../../src/config/megaMenu';

type Tree = { [k: string]: string | Tree };

function lookup(tree: unknown, key: string): unknown {
  return key.split('.').reduce<unknown>((node, part) => (node as Tree | undefined)?.[part], tree);
}

const APP_DIR = path.join(__dirname, '../../src/app');

/** True if a page file serves this path, allowing one [param] segment per level. */
function hasPage(href: string): boolean {
  const parts = href.split('/').filter(Boolean);
  const walk = (dir: string, i: number): boolean => {
    if (i === parts.length) return ['page.tsx', 'page.jsx', 'page.js'].some((f) => fs.existsSync(path.join(dir, f)));
    const exact = path.join(dir, parts[i]);
    if (fs.existsSync(exact) && walk(exact, i + 1)) return true;
    return fs
      .readdirSync(dir, { withFileTypes: true })
      .some((d) => d.isDirectory() && /^\[[^.\]]+\]$/.test(d.name) && walk(path.join(dir, d.name), i + 1));
  };
  return walk(APP_DIR, 0);
}

const groupKeys = megaMenu.flatMap((g) => [
  `menu.g.${g.id}.t`,
  `menu.g.${g.id}.d`,
  ...(g.featured ? [`menu.f.${g.id}.t`, `menu.f.${g.id}.d`, `menu.f.${g.id}.cta`] : []),
  ...g.sections.flatMap((s) => [`menu.s.${s.id}`, ...s.items.flatMap((i) => [`menu.i.${i.id}.t`, `menu.i.${i.id}.d`])]),
]);
const allItems = megaMenu.flatMap((g) => g.sections.flatMap((s) => s.items));

describe('mega menu', () => {
  it('has text for every label in English, Hindi and Punjabi', () => {
    for (const key of [...groupKeys, 'menu.label', 'menu.signInNeeded']) {
      for (const [lang, tree] of Object.entries({ en, hi, pa })) {
        const v = lookup(tree, key);
        expect({ lang, key, ok: typeof v === 'string' && v.length > 0 }).toEqual({ lang, key, ok: true });
      }
    }
  });

  it('links only to pages that exist', () => {
    const hrefs = [...allItems.map((i) => i.href), ...megaMenu.map((g) => g.href), ...megaMenu.flatMap((g) => (g.featured ? [g.featured.href] : []))];
    expect(hrefs.filter((h) => !hasPage(h))).toEqual([]);
  });

  it('uses each item id once', () => {
    const ids = allItems.map((i) => i.id);
    expect(ids.filter((id, n) => ids.indexOf(id) !== n)).toEqual([]);
  });

  it('sends guests to sign in for account pages', () => {
    expect(menuHref('/marketplace/my-listings', true, false)).toBe('/login?redirect=%2Fmarketplace%2Fmy-listings');
    expect(menuHref('/marketplace/my-listings', true, true)).toBe('/marketplace/my-listings');
    expect(menuHref('/schemes', false, false)).toBe('/schemes');
  });

  it('shows vendor tools only to vendors', () => {
    const mela = megaMenu.find((g) => g.id === 'mela')!;
    const ids = (role: 'guest' | 'farmer' | 'vendor') => visibleSections(mela, role).flatMap((s) => s.items.map((i) => i.id));
    expect(ids('guest')).toContain('bookStall');
    expect(ids('guest')).not.toContain('catalog');
    expect(ids('vendor')).toContain('catalog');
  });

  it('follows the website plan: topic menus in plan order, unbuilt ones hidden', () => {
    expect(megaMenu.map((g) => g.id)).toEqual(['marketplace', 'mela', 'livestock', 'machinery', 'schemes', 'learning', 'community']);
    // Mandi prices and Kisaan AI have no pages yet; they must not show up as empty menus.
    expect(plannedGroups).toEqual(['mandi', 'kisaanAi']);
    for (const id of plannedGroups) expect(megaMenu.map((g) => g.id as string)).not.toContain(id);
    for (const g of megaMenu) expect(g.sections.some((s) => s.items.length > 0)).toBe(true);
  });

  it('highlights the most specific group for the current page', () => {
    expect(activeGroupId('/marketplace')).toBe('marketplace');
    expect(activeGroupId('/marketplace/my-listings')).toBe('marketplace');
    expect(activeGroupId('/marketplace/livestock')).toBe('livestock');
    expect(activeGroupId('/marketplace/livestock/abc123')).toBe('livestock');
    expect(activeGroupId('/marketplace/livestock/sell')).toBe('livestock');
    expect(activeGroupId('/marketplace/equipment/compare')).toBe('machinery');
    expect(activeGroupId('/events/upcoming')).toBe('mela');
    expect(activeGroupId('/schemes')).toBe('schemes');
    expect(activeGroupId('/training/subsidies/tracking')).toBe('schemes');
    expect(activeGroupId('/training/workshops')).toBe('learning');
    expect(activeGroupId('/news/farmer-stories')).toBe('community');
    expect(activeGroupId('/contact')).toBe('community');
    expect(activeGroupId('/')).toBeNull();
  });
});
