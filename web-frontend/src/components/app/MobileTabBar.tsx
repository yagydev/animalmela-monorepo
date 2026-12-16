'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useTranslation } from '@/lib/useTranslation';
import { useAuth } from '@/components/providers/AuthProvider';

// The website plan's phone bar is Home / Melas / Market / AI / Profile. There is no
// Kisaan AI page yet, so the fourth slot is Learn (training + schemes) until there is.
const TABS = [
  { href: '/', icon: '🏠', key: 'home', match: (p: string) => p === '/' },
  { href: '/events', icon: '🎪', key: 'melas', match: (p: string) => p.startsWith('/events') },
  { href: '/marketplace', icon: '🛒', key: 'market', match: (p: string) => p.startsWith('/marketplace') },
  { href: '/training', icon: '📚', key: 'learn', match: (p: string) => p.startsWith('/crops') || p.startsWith('/training') || p.startsWith('/schemes') || p.startsWith('/news') },
] as const;

/** Phone-only bottom navigation, the main way around the installed app. */
export function MobileTabBar() {
  const pathname = usePathname() ?? '/';
  const { t } = useTranslation();
  const { isAuthenticated } = useAuth();
  const accountHref = isAuthenticated ? '/profile' : '/login';
  const accountActive = ['/profile', '/dashboard', '/settings', '/login', '/register'].some((p) => pathname.startsWith(p));

  const item = (href: string, icon: string, label: string, active: boolean) => (
    <li key={href} className="flex-1">
      <Link
        href={href}
        aria-current={active ? 'page' : undefined}
        className={`flex min-h-[56px] flex-col items-center justify-center gap-0.5 text-[0.72rem] font-medium leading-tight focus:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-green-600 ${
          active ? 'text-green-800 font-semibold' : 'text-gray-600'
        }`}
      >
        <span className={`rounded-full px-4 py-0.5 text-xl leading-none ${active ? 'bg-green-100' : ''}`} aria-hidden>
          {icon}
        </span>
        {label}
      </Link>
    </li>
  );

  return (
    <nav
      aria-label="App"
      className="fixed inset-x-0 bottom-0 z-40 border-t border-gray-200 bg-white/95 backdrop-blur pb-[env(safe-area-inset-bottom)] lg:hidden"
    >
      <ul className="mx-auto flex max-w-lg">
        {TABS.map((tab) => item(tab.href, tab.icon, t(`tabs.${tab.key}`), tab.match(pathname)))}
        {item(accountHref, '👤', t(isAuthenticated ? 'tabs.account' : 'tabs.signIn'), accountActive)}
      </ul>
    </nav>
  );
}
