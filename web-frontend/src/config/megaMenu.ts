import type { AppRole } from './appMatrix';

/**
 * Header menu, grouped by what the visitor wants to do (buy, sell, attend a
 * mela, learn, get help) rather than by site section.
 *
 * Labels live in the i18n files: group `g` → `menu.g.<g>.t` / `.d`, section
 * `s` → `menu.s.<s>`, item `i` → `menu.i.<i>.t` / `.d`, featured box →
 * `menu.f.<g>.t` / `.d` / `.cta`. __tests__/nav/megaMenu.test.ts checks every
 * key exists and every href has a page.
 */

export interface MegaMenuItem {
  id: string;
  href: string;
  icon: string;
  /** Needs a signed-in user; guests are sent to /login?redirect=<href>. */
  auth?: boolean;
  /** Only shown to these roles (default: everyone). */
  roles?: AppRole[];
}

export interface MegaMenuSection {
  id: string;
  items: MegaMenuItem[];
}

export interface MegaMenuGroup {
  id: 'buy' | 'sell' | 'mela' | 'learn' | 'help';
  icon: string;
  /** Landing page for the group, used for active-state matching. */
  href: string;
  sections: MegaMenuSection[];
  featured?: { href: string; icon: string; auth?: boolean };
}

export const megaMenu: MegaMenuGroup[] = [
  {
    id: 'buy',
    icon: '🛒',
    href: '/marketplace',
    sections: [
      {
        id: 'browse',
        items: [
          { id: 'livestock', href: '/marketplace/livestock', icon: '🐄' },
          { id: 'equipment', href: '/marketplace/equipment', icon: '🚜' },
          { id: 'produce', href: '/marketplace/product', icon: '🌾' },
          { id: 'seeds', href: '/marketplace/buy', icon: '🛍️' },
          { id: 'organic', href: '/marketplace/organic', icon: '🌿' },
        ],
      },
      {
        id: 'decide',
        items: [
          { id: 'priceGuide', href: '/marketplace/livestock/price-guide', icon: '📈' },
          { id: 'compare', href: '/marketplace/equipment/compare', icon: '⚖️' },
          { id: 'emi', href: '/marketplace/equipment/emi-calculator', icon: '🧮' },
          { id: 'favorites', href: '/favorites', icon: '❤️', auth: true },
          { id: 'buySafe', href: '/safety', icon: '🛡️' },
        ],
      },
    ],
    featured: { href: '/marketplace/livestock', icon: '📍' },
  },
  {
    id: 'sell',
    icon: '💰',
    href: '/marketplace/sell',
    sections: [
      {
        id: 'post',
        items: [
          { id: 'sellCattle', href: '/marketplace/livestock/sell', icon: '🐄', auth: true },
          { id: 'sellEquipment', href: '/marketplace/equipment/sell', icon: '🚜', auth: true },
          { id: 'sellItems', href: '/marketplace/sell', icon: '🌾', auth: true },
        ],
      },
      {
        id: 'manage',
        items: [
          { id: 'myListings', href: '/marketplace/my-listings', icon: '📋', auth: true },
          { id: 'messages', href: '/marketplace/my-chats', icon: '💬', auth: true },
          { id: 'sellerDashboard', href: '/marketplace/livestock/dashboard', icon: '📊', auth: true },
          { id: 'demand', href: '/marketplace/livestock/demand', icon: '📢' },
        ],
      },
    ],
    featured: { href: '/marketplace/livestock/sell', icon: '✨', auth: true },
  },
  {
    id: 'mela',
    icon: '🎪',
    href: '/events',
    sections: [
      {
        id: 'melas',
        items: [
          { id: 'upcoming', href: '/events/upcoming', icon: '📅' },
          { id: 'register', href: '/events/register', icon: '🎟️' },
          { id: 'past', href: '/events/past', icon: '🏆' },
          { id: 'gallery', href: '/events/gallery', icon: '📸' },
        ],
      },
      {
        id: 'business',
        items: [
          { id: 'bookStall', href: '/vendors/book-stall', icon: '🏪' },
          { id: 'catalog', href: '/vendors/catalog', icon: '📦', auth: true, roles: ['vendor'] },
          { id: 'vendorDashboard', href: '/vendors/dashboard', icon: '📊', auth: true, roles: ['vendor'] },
        ],
      },
    ],
    featured: { href: '/events', icon: '🗓️' },
  },
  {
    id: 'learn',
    icon: '📚',
    href: '/training',
    sections: [
      {
        id: 'support',
        items: [
          { id: 'schemes', href: '/schemes', icon: '🏛️' },
          { id: 'subsidies', href: '/training/subsidies', icon: '💸' },
          { id: 'subsidyTrack', href: '/training/subsidies/tracking', icon: '🔎', auth: true },
        ],
      },
      {
        id: 'training',
        items: [
          { id: 'workshops', href: '/training/workshops', icon: '🎓' },
          { id: 'agritech', href: '/training/tech', icon: '💡' },
          { id: 'progress', href: '/training/progress', icon: '✅', auth: true },
        ],
      },
      {
        id: 'care',
        items: [
          { id: 'guide', href: '/marketplace/livestock/guide', icon: '📘' },
          { id: 'ration', href: '/marketplace/livestock/tools/ration', icon: '🧪' },
        ],
      },
      {
        id: 'stories',
        items: [
          { id: 'news', href: '/news', icon: '📰' },
          { id: 'farmerStories', href: '/news/farmer-stories', icon: '👨‍🌾' },
          { id: 'innovation', href: '/news/innovation', icon: '🚀' },
        ],
      },
    ],
    featured: { href: '/schemes', icon: '🏛️' },
  },
  {
    id: 'help',
    icon: '🤝',
    href: '/contact',
    sections: [
      {
        id: 'help',
        items: [
          { id: 'howItWorks', href: '/how-it-works', icon: '❓' },
          { id: 'safety', href: '/safety', icon: '🛡️' },
          { id: 'about', href: '/about', icon: 'ℹ️' },
          { id: 'contact', href: '/contact', icon: '📞' },
        ],
      },
    ],
  },
];

/** Where a menu link should go for this visitor. */
export function menuHref(href: string, needsAuth: boolean | undefined, signedIn: boolean): string {
  return needsAuth && !signedIn ? `/login?redirect=${encodeURIComponent(href)}` : href;
}

/** Items this role may see; sections left empty are dropped. */
export function visibleSections(group: MegaMenuGroup, role: AppRole): MegaMenuSection[] {
  return group.sections
    .map((s) => ({ ...s, items: s.items.filter((i) => !i.roles || i.roles.includes(role)) }))
    .filter((s) => s.items.length > 0);
}

/**
 * The group the current page belongs to: the one with the longest link that
 * matches the path, so /marketplace/livestock/sell is "sell", not "buy".
 */
export function activeGroupId(pathname: string): MegaMenuGroup['id'] | null {
  let best: { id: MegaMenuGroup['id']; len: number } | null = null;
  for (const g of megaMenu) {
    const hrefs = [g.href, ...g.sections.flatMap((s) => s.items.map((i) => i.href))];
    for (const h of hrefs) {
      if ((pathname === h || pathname.startsWith(`${h}/`)) && (!best || h.length > best.len)) {
        best = { id: g.id, len: h.length };
      }
    }
  }
  return best?.id ?? null;
}
