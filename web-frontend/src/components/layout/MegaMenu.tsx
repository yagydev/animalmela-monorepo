'use client';

import Link from 'next/link';
import { useEffect, useRef, useState, type KeyboardEvent as ReactKeyboardEvent } from 'react';
import type { AppRole } from '@/config/appMatrix';
import {
  activeGroupId,
  megaMenu,
  menuHref,
  visibleSections,
  type MegaMenuGroup,
  type MegaMenuItem,
} from '@/config/megaMenu';
import { useTranslation } from '@/lib/useTranslation';

interface MenuProps {
  pathname: string;
  role: AppRole;
  signedIn: boolean;
}

const CLOSE_DELAY_MS = 150;

function useMenuText() {
  const { t } = useTranslation();
  return {
    t,
    group: (g: MegaMenuGroup) => t(`menu.g.${g.id}.t`),
    groupDesc: (g: MegaMenuGroup) => t(`menu.g.${g.id}.d`),
    section: (id: string) => t(`menu.s.${id}`),
    item: (i: MegaMenuItem) => t(`menu.i.${i.id}.t`),
    itemDesc: (i: MegaMenuItem) => t(`menu.i.${i.id}.d`),
    featured: (g: MegaMenuGroup, part: 't' | 'd' | 'cta') => t(`menu.f.${g.id}.${part}`),
  };
}

function SignInPill({ dark }: { dark?: boolean }) {
  const { t } = useTranslation();
  return (
    <span
      className={`ml-2 shrink-0 rounded px-1.5 py-0.5 text-[0.6875rem] font-semibold ${
        dark ? 'bg-green-700 text-green-100' : 'bg-amber-100 text-amber-800'
      }`}
    >
      🔒 {t('menu.signInNeeded')}
    </span>
  );
}

/* ------------------------------------------------------------------ */
/* Desktop: a row of group buttons, each opening a full-width panel.   */
/* Render inside a positioned ancestor (the sticky <header>).          */
/* ------------------------------------------------------------------ */

export function DesktopMegaMenu({ pathname, role, signedIn }: MenuProps) {
  const text = useMenuText();
  const [open, setOpen] = useState<MegaMenuGroup['id'] | null>(null);
  const closeTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const buttonRefs = useRef<Record<string, HTMLButtonElement | null>>({});
  const panelRef = useRef<HTMLDivElement | null>(null);
  const current = activeGroupId(pathname);

  const cancelClose = () => {
    if (closeTimer.current) clearTimeout(closeTimer.current);
    closeTimer.current = null;
  };
  const scheduleClose = () => {
    cancelClose();
    closeTimer.current = setTimeout(() => setOpen(null), CLOSE_DELAY_MS);
  };

  useEffect(() => setOpen(null), [pathname]);
  useEffect(() => cancelClose, []);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        const id = open;
        setOpen(null);
        buttonRefs.current[id]?.focus();
      }
    };
    const onClick = (e: MouseEvent) => {
      const target = e.target as Node;
      const inButtons = Object.values(buttonRefs.current).some((b) => b?.contains(target));
      if (!inButtons && !panelRef.current?.contains(target)) setOpen(null);
    };
    document.addEventListener('keydown', onKey);
    document.addEventListener('mousedown', onClick);
    return () => {
      document.removeEventListener('keydown', onKey);
      document.removeEventListener('mousedown', onClick);
    };
  }, [open]);

  const onButtonKeyDown = (e: ReactKeyboardEvent<HTMLButtonElement>, id: MegaMenuGroup['id']) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setOpen(id);
      requestAnimationFrame(() => panelRef.current?.querySelector<HTMLAnchorElement>('a')?.focus());
    }
  };

  const openGroup = megaMenu.find((g) => g.id === open) ?? null;

  return (
    <>
      <nav aria-label={text.t('menu.label')} className="hidden lg:flex min-w-0 justify-center">
        <ul className="flex items-center gap-0.5 xl:gap-1 whitespace-nowrap">
          {megaMenu.map((g) => {
            const isOpen = open === g.id;
            const isCurrent = current === g.id;
            return (
              <li key={g.id} onMouseEnter={() => { cancelClose(); setOpen(g.id); }} onMouseLeave={scheduleClose}>
                <button
                  ref={(el) => { buttonRefs.current[g.id] = el; }}
                  type="button"
                  aria-expanded={isOpen}
                  aria-controls={`mega-${g.id}`}
                  onClick={() => setOpen(isOpen ? null : g.id)}
                  onKeyDown={(e) => onButtonKeyDown(e, g.id)}
                  className={`flex items-center gap-1 xl:gap-1.5 rounded-md px-1.5 xl:px-2.5 py-2 text-[0.9375rem] xl:text-base font-medium transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-yellow-400 ${
                    isOpen ? 'bg-green-900/60 text-yellow-300' : 'hover:text-yellow-300'
                  } ${isCurrent ? 'text-yellow-400 font-semibold' : ''}`}
                >
                  <span aria-hidden className="hidden xl:inline">{g.icon}</span>
                  {text.group(g)}
                  {/* Seven menus only fit at lg (1024px) without the arrows and icons; show them from xl. */}
                  <span aria-hidden className={`hidden xl:inline text-xs transition-transform ${isOpen ? 'rotate-180' : ''}`}>▾</span>
                </button>
              </li>
            );
          })}
        </ul>
      </nav>

      {openGroup && (
        <div
          ref={panelRef}
          id={`mega-${openGroup.id}`}
          onMouseEnter={cancelClose}
          onMouseLeave={scheduleClose}
          className="hidden lg:block absolute inset-x-0 top-full z-[60] border-t border-green-700 bg-white text-gray-800 shadow-2xl"
        >
          <DesktopPanel group={openGroup} pathname={pathname} role={role} signedIn={signedIn} />
        </div>
      )}
    </>
  );
}

function DesktopPanel({ group, pathname, role, signedIn }: MenuProps & { group: MegaMenuGroup }) {
  const text = useMenuText();
  const sections = visibleSections(group, role);
  const cols = sections.length + (group.featured ? 1 : 0);
  const gridCols =
    cols >= 5 ? 'grid-cols-5' : cols === 4 ? 'grid-cols-4' : cols === 3 ? 'grid-cols-3' : 'grid-cols-2 max-w-3xl';

  return (
    <div className="mx-auto max-w-7xl px-6 py-6">
      <p className="mb-4 text-sm text-gray-500">{text.groupDesc(group)}</p>
      <div className={`grid gap-6 ${gridCols}`}>
        {sections.map((s) => (
          <div key={s.id}>
            <h3 className="mb-2 text-xs font-bold uppercase tracking-wide text-green-700">{text.section(s.id)}</h3>
            <ul className="space-y-0.5">
              {s.items.map((i) => {
                const active = pathname === i.href;
                const locked = i.auth && !signedIn;
                return (
                  <li key={i.id}>
                    <Link
                      href={menuHref(i.href, i.auth, signedIn)}
                      aria-current={active ? 'page' : undefined}
                      className={`group flex gap-3 rounded-lg px-2 py-2 transition-colors hover:bg-green-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-green-600 ${
                        active ? 'bg-green-50' : ''
                      }`}
                    >
                      <span aria-hidden className="mt-0.5 text-xl leading-none">{i.icon}</span>
                      <span className="min-w-0">
                        <span className="flex items-center text-[0.9375rem] font-semibold text-gray-900 group-hover:text-green-800">
                          {text.item(i)}
                          {locked && <SignInPill />}
                        </span>
                        <span className="block text-[0.8125rem] leading-snug text-gray-500">{text.itemDesc(i)}</span>
                      </span>
                    </Link>
                  </li>
                );
              })}
            </ul>
          </div>
        ))}

        {group.featured && (
          <div className="flex flex-col justify-between rounded-xl bg-gradient-to-br from-green-700 to-green-900 p-5 text-white">
            <div>
              <span aria-hidden className="text-3xl">{group.featured.icon}</span>
              <p className="mt-2 text-lg font-bold">{text.featured(group, 't')}</p>
              <p className="mt-1 text-sm text-green-100">{text.featured(group, 'd')}</p>
            </div>
            <Link
              href={menuHref(group.featured.href, group.featured.auth, signedIn)}
              className="mt-4 inline-flex items-center justify-center rounded-lg bg-yellow-400 px-4 py-2.5 text-sm font-bold text-green-900 hover:bg-yellow-300 focus:outline-none focus-visible:ring-2 focus-visible:ring-white"
            >
              {text.featured(group, 'cta')} →
            </Link>
          </div>
        )}
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Mobile: accordion of groups inside the slide-down drawer.           */
/* ------------------------------------------------------------------ */

export function MobileMegaMenu({ pathname, role, signedIn, onNavigate }: MenuProps & { onNavigate: () => void }) {
  const text = useMenuText();
  const current = activeGroupId(pathname);
  const [open, setOpen] = useState<MegaMenuGroup['id'] | null>(current);

  return (
    <nav aria-label={text.t('menu.label')}>
      <ul className="divide-y divide-green-700/70">
        {megaMenu.map((g) => {
          const isOpen = open === g.id;
          const sections = visibleSections(g, role);
          return (
            <li key={g.id}>
              <button
                type="button"
                aria-expanded={isOpen}
                aria-controls={`mobile-mega-${g.id}`}
                onClick={() => setOpen(isOpen ? null : g.id)}
                className="flex w-full items-center justify-between gap-3 py-3 text-left"
              >
                <span className="flex items-center gap-3">
                  <span aria-hidden className="text-2xl">{g.icon}</span>
                  <span>
                    <span className={`block text-base font-semibold ${current === g.id ? 'text-yellow-400' : ''}`}>
                      {text.group(g)}
                    </span>
                    <span className="block text-xs text-green-200/90">{text.groupDesc(g)}</span>
                  </span>
                </span>
                <span aria-hidden className={`text-lg transition-transform ${isOpen ? 'rotate-180' : ''}`}>▾</span>
              </button>

              {isOpen && (
                <div id={`mobile-mega-${g.id}`} className="pb-3 pl-2">
                  {sections.map((s) => (
                    <div key={s.id} className="mb-2">
                      <p className="px-2 pt-1 pb-1 text-[0.6875rem] font-bold uppercase tracking-wide text-green-300">
                        {text.section(s.id)}
                      </p>
                      <ul>
                        {s.items.map((i) => (
                          <li key={i.id}>
                            <Link
                              href={menuHref(i.href, i.auth, signedIn)}
                              onClick={onNavigate}
                              aria-current={pathname === i.href ? 'page' : undefined}
                              className={`flex min-h-11 items-center gap-3 rounded-md px-2 py-2 hover:bg-green-800 ${
                                pathname === i.href ? 'bg-green-800 text-yellow-300 font-semibold' : ''
                              }`}
                            >
                              <span aria-hidden className="text-lg">{i.icon}</span>
                              <span className="flex flex-1 items-center text-[0.9375rem]">
                                {text.item(i)}
                                {i.auth && !signedIn && <SignInPill dark />}
                              </span>
                            </Link>
                          </li>
                        ))}
                      </ul>
                    </div>
                  ))}
                  {g.featured && (
                    <Link
                      href={menuHref(g.featured.href, g.featured.auth, signedIn)}
                      onClick={onNavigate}
                      className="mt-1 flex items-center justify-center gap-2 rounded-lg bg-yellow-400 px-4 py-3 text-sm font-bold text-green-900"
                    >
                      <span aria-hidden>{g.featured.icon}</span>
                      {text.featured(g, 'cta')}
                    </Link>
                  )}
                </div>
              )}
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
