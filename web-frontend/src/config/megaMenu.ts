import type { AppRole } from './appMatrix';

/**
 * Header menu, organised by topic as in the website improvement plan (phase 2):
 * Marketplace, Melas, Mandi, Livestock, Machinery, Schemes, Learning, Kisaan AI
 * and Community. Menus and links appear only for features that exist today, so
 * Mandi prices and Kisaan AI are left out until they have pages (see
 * `plannedGroups`); add them here when they ship.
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

export type MegaMenuGroupId =
  | 'marketplace'
  | 'mela'
  | 'livestock'
  | 'machinery'
  | 'schemes'
  | 'learning'
  | 'community';

export interface MegaMenuGroup {
  id: MegaMenuGroupId;
  icon: string;
  /** Landing page for the group, used for active-state matching. */
  href: string;
  sections: MegaMenuSection[];
  featured?: { href: string; icon: string; auth?: boolean };
}

/** Menus in the plan that are hidden until the feature exists. */
export const plannedGroups = ['mandi', 'kisaanAi'] as const;

export const megaMenu: MegaMenuGroup[] = [
  {
    id: 'marketplace',
    icon: '🛒',
    href: '/marketplace',
    sections: [
      {
        id: 'browse',
        items: [
          { id: 'produce', href: '/marketplace/product', icon: '🌾' },
          { id: 'seeds', href: '/marketplace/buy', icon: '🛍️' },
          { id: 'organic', href: '/marketplace/organic', icon: '🌿' },
        ],
      },
      {
        id: 'post',
        items: [{ id: 'sellItems', href: '/marketplace/sell', icon: '🧺', auth: true }],
      },
      {
        id: 'manage',
        items: [
          { id: 'myListings', href: '/marketplace/my-listings', icon: '📋', auth: true },
          { id: 'messages', href: '/marketplace/my-chats', icon: '💬', auth: true },
          { id: 'favorites', href: '/favorites', icon: '❤️', auth: true },
        ],
      },
    ],
    featured: { href: '/marketplace/sell', icon: '✨', auth: true },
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
    id: 'livestock',
    icon: '🐄',
    href: '/marketplace/livestock',
    sections: [
      {
        id: 'browse',
        items: [
          { id: 'livestock', href: '/marketplace/livestock', icon: '🐃' },
          { id: 'demand', href: '/marketplace/livestock/demand', icon: '📢' },
        ],
      },
      {
        id: 'post',
        items: [
          { id: 'sellCattle', href: '/marketplace/livestock/sell', icon: '🐄', auth: true },
          { id: 'sellerDashboard', href: '/marketplace/livestock/dashboard', icon: '📊', auth: true },
        ],
      },
      {
        id: 'care',
        items: [
          { id: 'priceGuide', href: '/marketplace/livestock/price-guide', icon: '📈' },
          { id: 'guide', href: '/marketplace/livestock/guide', icon: '📘' },
          { id: 'vetSupport', href: '/marketplace/livestock/support', icon: '🩺' },
          { id: 'breedGuides', href: '/marketplace/livestock/breeds', icon: '🐄' },
          { id: 'dairy', href: '/marketplace/livestock/tools/dairy', icon: '🥛' },
          { id: 'ration', href: '/marketplace/livestock/tools/ration', icon: '🧪' },
        ],
      },
    ],
    featured: { href: '/marketplace/livestock', icon: '📍' },
  },
  {
    id: 'machinery',
    icon: '🚜',
    href: '/marketplace/equipment',
    sections: [
      {
        id: 'browse',
        items: [
          { id: 'rentals', href: '/rentals', icon: '🚜' },
          { id: 'equipment', href: '/marketplace/equipment', icon: '🚜' },
          { id: 'sellEquipment', href: '/marketplace/equipment/sell', icon: '🏷️', auth: true },
        ],
      },
      {
        id: 'decide',
        items: [
          { id: 'compare', href: '/marketplace/equipment/compare', icon: '⚖️' },
          { id: 'emi', href: '/marketplace/equipment/emi-calculator', icon: '🧮' },
        ],
      },
    ],
  },
  {
    id: 'schemes',
    icon: '🏛️',
    href: '/schemes',
    sections: [
      {
        id: 'support',
        items: [
          { id: 'finder', href: '/schemes/finder', icon: '🔎' },
          { id: 'schemes', href: '/schemes', icon: '🏛️' },
          { id: 'subsidyTrack', href: '/training/subsidies/tracking', icon: '🔎' },
        ],
      },
    ],
    featured: { href: '/schemes', icon: '📜' },
  },
  {
    id: 'learning',
    icon: '📚',
    href: '/training',
    sections: [
      {
        id: 'training',
        items: [
          { id: 'weather', href: '/weather', icon: '🌦️' },
          { id: 'assistant', href: '/kisaan-ai', icon: '🎙️' },
          { id: 'marketPrices', href: '/mandi-prices', icon: '📈' },
          { id: 'cropCentre', href: '/crops', icon: '🌱' },
          { id: 'workshops', href: '/training/workshops', icon: '🎓' },
          { id: 'agritech', href: '/training/tech', icon: '💡' },
          { id: 'progress', href: '/training/progress', icon: '✅', auth: true },
        ],
      },
    ],
  },
  {
    id: 'community',
    icon: '🤝',
    href: '/news',
    sections: [
      {
        id: 'stories',
        items: [
          { id: 'farmerStories', href: '/news/farmer-stories', icon: '👨‍🌾' },
          { id: 'news', href: '/news', icon: '📰' },
          { id: 'innovation', href: '/news/innovation', icon: '🚀' },
        ],
      },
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
 * matches the path, so /marketplace/livestock/sell is "livestock", not "marketplace".
 */
export function activeGroupId(pathname: string): MegaMenuGroupId | null {
  let best: { id: MegaMenuGroupId; len: number } | null = null;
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
