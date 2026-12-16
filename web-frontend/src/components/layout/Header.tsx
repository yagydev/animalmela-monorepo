'use client';

import Link from 'next/link';
import { useCallback, useEffect, useRef, useState } from 'react';
import { usePathname } from 'next/navigation';
import type { AppRole } from '@/config/appMatrix';
import { DesktopMegaMenu, MobileMegaMenu } from './MegaMenu';
import { useAuth } from '@/components/providers/AuthProvider';
import { useTranslation } from '@/lib/useTranslation';
import LanguageSwitcher from '@/components/LanguageSwitcher';

function navRoleFromUser(role: string | undefined): AppRole {
  if (!role) return 'guest';
  const r = role.toLowerCase();
  if (r === 'seller') return 'vendor';
  if (r === 'farmer' || r === 'admin') return 'farmer';
  return 'guest';
}

export function Header() {
  const pathname = usePathname();
  const { t } = useTranslation();
  const { user, isAuthenticated, isLoading, logout, logoutAll } = useAuth();
  const headerRef = useRef<HTMLElement | null>(null);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [userMenuOpen, setUserMenuOpen] = useState(false);
  const [chatCount, setChatCount] = useState(0);
  const safePathname = pathname ?? '';

  const fetchChatCount = useCallback(async () => {
    if (!isAuthenticated) { setChatCount(0); return; }
    try {
      const lastSeen = localStorage.getItem('chat_last_seen') || '';
      const res = await fetch('/api/chat/unread', {
        headers: lastSeen ? { 'x-last-seen': lastSeen } : {},
      });
      if (res.ok) {
        const j = await res.json();
        setChatCount(j.newMessages ?? j.conversations ?? 0);
      }
    } catch { /* silently ignore */ }
  }, [isAuthenticated]);

  useEffect(() => {
    fetchChatCount();
    const interval = setInterval(fetchChatCount, 60_000);
    return () => clearInterval(interval);
  }, [fetchChatCount]);

  const userRole: AppRole = isAuthenticated ? navRoleFromUser(user?.role) : 'guest';
  

  useEffect(() => {
    const handleOutsideClick = (event: MouseEvent) => {
      if (!headerRef.current?.contains(event.target as Node)) {
                setUserMenuOpen(false);
      }
    };

    const handleEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
                setUserMenuOpen(false);
      }
    };

    document.addEventListener('mousedown', handleOutsideClick);
    document.addEventListener('keydown', handleEscape);
    return () => {
      document.removeEventListener('mousedown', handleOutsideClick);
      document.removeEventListener('keydown', handleEscape);
    };
  }, []);

  useEffect(() => {
        setMobileOpen(false);
    setUserMenuOpen(false);
  }, [safePathname]);

  return (
    <>
      {/* Top Microbar */}
      <div className="bg-gray-800 text-white text-sm sm:text-base">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex flex-wrap justify-between items-center gap-2 sm:gap-3 min-h-11 py-1.5">
            <div className="flex items-center gap-3 sm:space-x-4 min-w-0">
              <div className="flex items-center space-x-2 min-w-0">
                <span className="shrink-0" aria-hidden>
                  📞
                </span>
                <span className="font-medium text-xs sm:text-sm md:text-base truncate">+91-9999778321</span>
              </div>
              <div className="hidden md:flex items-center space-x-2 whitespace-nowrap shrink-0">
                <span>💬</span>
                <span className="font-medium">{t('header.whatsapp')}</span>
              </div>
            </div>
            <div className="flex items-center gap-2 sm:space-x-3 shrink-0">
              <Link
                href="/events/register"
                className="hidden lg:inline-flex items-center whitespace-nowrap rounded-md bg-green-600 hover:bg-green-700 px-3 py-1.5 text-sm font-semibold text-white transition-colors duration-200"
              >
                🎪 {t('header.joinMela')}
              </Link>
              <LanguageSwitcher tone="dark" />
            </div>
          </div>
        </div>
      </div>

      {/* Main Header */}
      <header ref={headerRef} className="bg-green-800 text-white shadow-md sticky top-0 z-50">
        <div className="max-w-7xl mx-auto px-4 sm:px-6">
          <div className="flex items-center justify-between gap-3 py-3 lg:grid lg:grid-cols-[auto_1fr_auto] lg:items-center lg:gap-3">
            <Link
              href="/"
              className="min-w-0 text-xl sm:text-2xl lg:text-[1.65rem] xl:text-3xl font-extrabold tracking-wide whitespace-nowrap lg:justify-self-start"
            >
              KisaanMela
            </Link>

            {/* Desktop mega menu (panel is positioned against the sticky <header>) */}
            <DesktopMegaMenu pathname={safePathname} role={userRole} signedIn={isAuthenticated} />

            {/* CTA Buttons & User Menu */}
            <div className="hidden lg:flex items-center space-x-2 xl:space-x-3 shrink-0 justify-self-end pl-2">
              {/* Chat inbox badge — only shown to authenticated users */}
              {isAuthenticated && (
                <Link
                  href="/marketplace/my-chats"
                  onClick={() => {
                    localStorage.setItem('chat_last_seen', new Date().toISOString());
                    setChatCount(0);
                  }}
                  className="relative flex h-9 w-9 items-center justify-center rounded-full text-white hover:bg-green-700/60 transition"
                  title="Messages"
                >
                  💬
                  {chatCount > 0 && (
                    <span className="absolute -right-0.5 -top-0.5 flex h-4 w-4 items-center justify-center rounded-full bg-rose-500 text-[9px] font-bold text-white leading-none">
                      {chatCount > 9 ? '9+' : chatCount}
                    </span>
                  )}
                </Link>
              )}
              <div className="flex items-center space-x-2">
                {isLoading ? (
                  <span className="text-sm text-green-200/90 px-2" aria-live="polite">
                    …
                  </span>
                ) : isAuthenticated ? (
                  <div className="relative">
                    <button
                      type="button"
                      onClick={() => setUserMenuOpen(!userMenuOpen)}
                      className="flex items-center gap-2 max-w-[14rem] text-base font-medium text-white hover:text-yellow-400 transition-colors duration-200"
                      aria-expanded={userMenuOpen}
                      aria-haspopup="menu"
                    >
                      <span className="shrink-0" aria-hidden>
                        👤
                      </span>
                      <span className="truncate">{user?.name || user?.mobile || t('header.account')}</span>
                      <span className="shrink-0" aria-hidden>
                        ▼
                      </span>
                    </button>
                    {userMenuOpen && (
                      <div
                        role="menu"
                        className="absolute right-0 mt-2 w-52 bg-white text-green-800 rounded-md shadow-lg py-2 z-[60] border border-green-100"
                      >
                        <div className="px-4 py-2 text-xs text-gray-500 border-b border-gray-100 truncate">
                          {user?.email || user?.mobile}
                        </div>
                        <Link
                          href="/profile"
                          className="block px-4 py-2.5 text-sm font-medium hover:bg-green-50 rounded"
                          onClick={() => setUserMenuOpen(false)}
                        >
                          {t('header.myProfile')}
                        </Link>
                        <Link
                          href="/dashboard"
                          className="block px-4 py-2.5 text-sm font-medium hover:bg-green-50 rounded"
                          onClick={() => setUserMenuOpen(false)}
                        >
                          {t('header.dashboard')}
                        </Link>
                        <Link
                          href="/settings"
                          className="block px-4 py-2.5 text-sm font-medium hover:bg-green-50 rounded"
                          onClick={() => setUserMenuOpen(false)}
                        >
                          {t('header.settings')}
                        </Link>
                        <hr className="my-2 border-gray-100" />
                        <button
                          type="button"
                          onClick={() => {
                            setUserMenuOpen(false);
                            void logout();
                          }}
                          className="block w-full text-left px-4 py-2.5 text-sm font-medium hover:bg-red-50 rounded text-red-600"
                        >
                          {t('header.signOut')}
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setUserMenuOpen(false);
                            if (window.confirm(t('header.confirmSignOutAll'))) void logoutAll();
                          }}
                          className="block w-full text-left px-4 py-2.5 text-xs text-gray-500 hover:bg-gray-50 rounded"
                        >
                          {t('header.signOutAll')}
                        </button>
                      </div>
                    )}
                  </div>
                ) : (
                  <>
                    <Link
                      href="/login"
                      className="text-white hover:text-yellow-400 px-3 xl:px-4 py-2.5 rounded-md text-base font-semibold transition-colors duration-200 whitespace-nowrap"
                    >
                      {t('header.signIn')}
                    </Link>
                    <Link
                      href="/register"
                      className="bg-green-600 hover:bg-green-700 text-white px-4 xl:px-5 py-2.5 rounded-lg text-base font-semibold transition-colors duration-200 shadow-md whitespace-nowrap"
                    >
                      {t('header.signUp')}
                    </Link>
                  </>
                )}
              </div>
            </div>

            {/* Mobile Menu Button */}
            <button
              type="button"
              className="lg:hidden shrink-0 min-h-11 min-w-11 flex items-center justify-center rounded-md text-2xl text-white hover:bg-green-700/80 focus:outline-none focus-visible:ring-2 focus-visible:ring-yellow-400"
              onClick={() => setMobileOpen((prev) => !prev)}
              aria-label={t('header.toggleMenu')}
              aria-expanded={mobileOpen}
            >
              {mobileOpen ? '✕' : '☰'}
            </button>
          </div>
        </div>
      </header>

      {/* Mobile Menu */}
      {mobileOpen && (
        <div className="lg:hidden bg-green-900 text-white max-h-[min(70vh,calc(100dvh-8rem))] overflow-y-auto overscroll-contain shadow-inner border-t border-green-700/80">
          <div className="px-4 sm:px-6 pb-2">
            <MobileMegaMenu
              pathname={safePathname}
              role={userRole}
              signedIn={isAuthenticated}
              onNavigate={() => setMobileOpen(false)}
            />
          </div>

          {/* Mobile CTA Buttons */}
          <div className="px-4 sm:px-6 pb-4 border-t border-green-700 pt-4">
            <div className="flex flex-col space-y-2">
              <Link
                href="/events/register"
                onClick={() => setMobileOpen(false)}
                className="bg-green-600 hover:bg-green-700 text-white px-4 py-3 rounded-lg text-base font-semibold transition-colors duration-200 shadow-md flex items-center justify-center space-x-2"
              >
                <span>🎪</span>
                <span>{t('header.joinMela')}</span>
              </Link>
              <Link
                href={isAuthenticated ? '/marketplace/livestock/sell' : '/login?redirect=%2Fmarketplace%2Flivestock%2Fsell'}
                onClick={() => setMobileOpen(false)}
                className="bg-yellow-400 hover:bg-yellow-300 text-green-900 px-4 py-3 rounded-lg text-base font-bold transition-colors duration-200 shadow-md flex items-center justify-center space-x-2"
              >
                <span>💰</span>
                <span>{t('menu.f.marketplace.cta')}</span>
              </Link>
            </div>
          </div>

          {/* Mobile User Menu */}
          <div className="px-4 sm:px-6 border-t border-green-700 pt-4 pb-[max(1rem,env(safe-area-inset-bottom,0px))]">
            {isLoading ? (
              <p className="text-sm text-green-200 py-2">{t('header.loadingAccount')}</p>
            ) : isAuthenticated ? (
              <div className="space-y-2">
                <p className="text-sm text-green-100/90 pb-2 border-b border-green-700 truncate">
                  {user?.name}
                  {user?.email || user?.mobile ? (
                    <span className="block text-xs text-green-200/80 truncate">{user?.email || user?.mobile}</span>
                  ) : null}
                </p>
                <Link
                  href="/profile"
                  onClick={() => setMobileOpen(false)}
                  className="block py-2 hover:text-yellow-400 transition-colors duration-200"
                >
                  👤 {t('header.myProfile')}
                </Link>
                <Link
                  href="/dashboard"
                  onClick={() => setMobileOpen(false)}
                  className="block py-2 hover:text-yellow-400 transition-colors duration-200"
                >
                  📊 {t('header.dashboard')}
                </Link>
                <Link
                  href="/settings"
                  onClick={() => setMobileOpen(false)}
                  className="block py-2 hover:text-yellow-400 transition-colors duration-200"
                >
                  ⚙️ {t('header.settings')}
                </Link>
                <button
                  type="button"
                  onClick={() => {
                    setMobileOpen(false);
                    void logout();
                  }}
                  className="block w-full text-left py-2 text-red-400 hover:text-red-300 transition-colors duration-200 font-medium"
                >
                  🚪 {t('header.signOut')}
                </button>
              </div>
            ) : (
              <div className="flex flex-col space-y-2">
                <Link
                  href="/login"
                  onClick={() => setMobileOpen(false)}
                  className="text-white hover:text-yellow-400 px-3 py-3 rounded-md text-base font-semibold transition-colors duration-200 text-center"
                >
                  {t('header.signIn')}
                </Link>
                <Link
                  href="/register"
                  onClick={() => setMobileOpen(false)}
                  className="bg-green-600 hover:bg-green-700 text-white px-4 py-3 rounded-lg text-base font-semibold transition-colors duration-200 shadow-md text-center"
                >
                  {t('header.signUp')}
                </Link>
              </div>
            )}
          </div>
        </div>
      )}
    </>
  );
}