'use client';

import { createContext, useContext, useEffect, useState, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import { looksLikeJwt, sanitizeStoredAccessToken } from '@/lib/clientAccessToken';

export interface AuthUser {
  id: string;
  _id: string;
  email: string | null;
  username?: string | null;
  name: string;
  role: string;
  authRole: 'USER' | 'ADMIN';
  isVerified: boolean;
  mobile: string;
  profileComplete?: boolean;
  location?: unknown;
  rating?: number;
  totalRatings?: number;
  avatar?: string;
  lastLogin?: string;
  createdAt?: string;
  updatedAt?: string;
}

interface AuthContextType {
  user: AuthUser | null;
  isLoading: boolean;
  login: (identifier: string, password: string, rememberMe?: boolean) => Promise<void>;
  register: (userData: RegisterData) => Promise<void>;
  logout: () => void;
  updateProfile: (data: Partial<AuthUser>) => Promise<void>;
  sendOTP: (mobile: string) => Promise<{ success: boolean; message?: string; otp?: string; demo?: boolean }>;
  verifyOTP: (mobile: string, otp: string, name?: string, rememberMe?: boolean) => Promise<void>;
  googleLogin: () => Promise<void>;
  facebookLogin: () => Promise<void>;
  isAuthenticated: boolean;
  refreshSession: () => Promise<boolean>;
}

interface RegisterData {
  email: string;
  password: string;
  name: string;
  mobile: string;
  role: string;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

// ─── Spring Boot helpers ───────────────────────────────────────────────────
const springApi = () =>
  (typeof window !== 'undefined' ? (window as any).__ENV_SPRING_API : undefined) ??
  process.env.NEXT_PUBLIC_SPRING_API_URL ??
  'http://localhost:8080/api';

function getSpringToken()   { return typeof window !== 'undefined' ? localStorage.getItem('am_access')  : null; }
function getSpringRefresh() { return typeof window !== 'undefined' ? localStorage.getItem('am_refresh') : null; }
function getSpringUser(): Record<string, unknown> | null {
  if (typeof window === 'undefined') return null;
  try { return JSON.parse(localStorage.getItem('am_user') ?? 'null'); } catch { return null; }
}

function saveSpringSession(accessToken: string, refreshToken: string, u: Record<string, unknown>) {
  localStorage.setItem('am_access',  accessToken);
  localStorage.setItem('am_refresh', refreshToken);
  localStorage.setItem('am_user',    JSON.stringify(u));
  // keep 'token' in sync so other pages (settings, profile, etc.) still work
  localStorage.setItem('token', accessToken);
}

function clearSpringSession() {
  localStorage.removeItem('am_access');
  localStorage.removeItem('am_refresh');
  localStorage.removeItem('am_user');
}

function mapSpringUser(u: Record<string, unknown>): AuthUser {
  return {
    id:          String(u.id  ?? ''),
    _id:         String(u.id  ?? ''),
    email:       null,
    name:        String(u.name   ?? ''),
    role:        String(u.role   ?? 'buyer').toLowerCase(),
    authRole:    u.role === 'ADMIN' ? 'ADMIN' : 'USER',
    isVerified:  Boolean(u.isVerified),
    mobile:      String(u.mobile ?? ''),
  };
}

// ─── Legacy helpers ────────────────────────────────────────────────────────
async function fetchAuth(path: string, init?: RequestInit) {
  return fetch(path, {
    ...init,
    credentials: 'include',
    headers: { 'Content-Type': 'application/json', ...(init?.headers || {}) },
  });
}

function persistAccessToken(token?: string | null) {
  if (typeof window === 'undefined') return;
  if (token) {
    if (!looksLikeJwt(token)) { localStorage.removeItem('token'); return; }
    localStorage.setItem('token', token);
  } else {
    localStorage.removeItem('token');
  }
}

// ──────────────────────────────────────────────────────────────────────────
export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const router = useRouter();

  // ── refreshSession ────────────────────────────────────────────────────
  const refreshSession = useCallback(async () => {
    const springRefresh = getSpringRefresh();
    if (springRefresh) {
      try {
        const res = await fetch(`${springApi()}/auth/refresh`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ refreshToken: springRefresh }),
        });
        const j = await res.json().catch(() => ({}));
        if (res.ok && j.accessToken) {
          localStorage.setItem('am_access', j.accessToken);
          localStorage.setItem('token',     j.accessToken);
          if (j.user) localStorage.setItem('am_user', JSON.stringify(j.user));
          return true;
        }
      } catch { /* network error */ }
      clearSpringSession();
      return false;
    }

    // Legacy path
    const res = await fetchAuth('/api/auth/refresh', { method: 'POST', body: JSON.stringify({}) });
    const j = await res.json().catch(() => ({}));
    if (res.ok && j.success && j.data?.accessToken) {
      persistAccessToken(j.data.accessToken);
      return true;
    }
    return false;
  }, []);

  // ── loadMe ────────────────────────────────────────────────────────────
  const loadMe = useCallback(async () => {
    if (typeof window !== 'undefined') sanitizeStoredAccessToken();

    // ── Spring Boot path: token + user cache in localStorage ──────────
    const springToken = getSpringToken();
    if (springToken) {
      const cached = getSpringUser();
      if (cached) {
        setUser(mapSpringUser(cached));
        return;
      }
      // Token without user cache → try refresh, then give up
      const ok = await refreshSession();
      if (!ok) { clearSpringSession(); setUser(null); }
      return;
    }

    // ── Legacy path ───────────────────────────────────────────────────
    const token = typeof window !== 'undefined' ? localStorage.getItem('token') : null;
    if (!token) { setUser(null); return; }

    const headers: Record<string, string> = { Authorization: `Bearer ${token}` };
    const res = await fetch('/api/auth/me', { credentials: 'include', headers, cache: 'no-store' });
    let data = await res.json().catch(() => ({}));

    if (res.status === 401) {
      const ok = await refreshSession();
      if (ok) {
        const t2 = localStorage.getItem('token');
        const h2: Record<string, string> = t2 ? { Authorization: `Bearer ${t2}` } : {};
        const retry = await fetch('/api/auth/me', { credentials: 'include', headers: h2, cache: 'no-store' });
        data = await retry.json().catch(() => ({}));
        if (retry.ok && data.success) { setUser(data.data.user as AuthUser); return; }
      }
      setUser(null); persistAccessToken(null); return;
    }

    if (data.success && data.data?.user) {
      setUser(data.data.user as AuthUser);
    } else {
      setUser(null); persistAccessToken(null);
    }
  }, [refreshSession]);

  const checkAuth = useCallback(async () => {
    try { await loadMe(); }
    catch (e) { console.error('Auth check failed:', e); setUser(null); persistAccessToken(null); }
    finally { setIsLoading(false); }
  }, [loadMe]);

  useEffect(() => { checkAuth(); }, [checkAuth]);

  // ── login (legacy email+password — redirects to OTP for new users) ──
  const login = async (identifier: string, password: string, rememberMe = false) => {
    const response = await fetchAuth('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({ login: identifier.trim(), password, rememberMe }),
    });
    const data = await response.json();
    if (!response.ok || !data.success) throw new Error(data.message || 'Login failed');
    persistAccessToken(data.data.accessToken || data.data.token);
    setUser(data.data.user as AuthUser);
  };

  const register = async (userData: RegisterData) => {
    const response = await fetchAuth('/api/register', {
      method: 'POST',
      body: JSON.stringify(userData),
    });
    const data = await response.json();
    if (!response.ok || !data.success) throw new Error(data.message || 'Registration failed');
    persistAccessToken(data.data.accessToken || data.data.token);
    setUser(data.data.user as AuthUser);
  };

  const logout = async () => {
    try { await fetchAuth('/api/auth/logout', { method: 'POST', body: JSON.stringify({}) }); }
    catch (e) { console.error('Logout API call failed:', e); }
    finally {
      clearSpringSession();
      persistAccessToken(null);
      setUser(null);
      router.push('/');
    }
  };

  const updateProfile = async (data: Partial<AuthUser>) => {
    const token = localStorage.getItem('token');
    const response = await fetch('/api/profile', {
      method: 'PUT',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
      body: JSON.stringify(data),
    });
    const responseData = await response.json();
    if (!response.ok || !responseData.success) {
      throw new Error(responseData.error || responseData.message || 'Profile update failed');
    }
    setUser(responseData.user);
  };

  // ── OTP (Spring Boot) ─────────────────────────────────────────────────
  const sendOTP = async (mobile: string) => {
    const cleanMobile = mobile.replace(/\D/g, '').slice(-10);
    try {
      const res = await fetch(`${springApi()}/auth/otp/request`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ mobile: cleanMobile }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) return { success: false as const, message: data.error ?? 'Failed to send OTP' };
      return { success: true as const, message: data.message as string | undefined };
    } catch {
      return { success: false as const, message: 'Network error — please try again' };
    }
  };

  const verifyOTP = async (mobile: string, otp: string, name?: string, _rememberMe = false) => {
    const cleanMobile = mobile.replace(/\D/g, '').slice(-10);
    const body: Record<string, unknown> = { mobile: cleanMobile, otp };
    if (name) body.name = name;
    const res = await fetch(`${springApi()}/auth/otp/verify`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data.error ?? 'Invalid OTP');
    saveSpringSession(data.accessToken, data.refreshToken, data.user ?? {});
    setUser(mapSpringUser(data.user ?? {}));
  };

  const googleLogin   = async () => { throw new Error('Google login not implemented yet'); };
  const facebookLogin = async () => { throw new Error('Facebook login not implemented yet'); };

  const value: AuthContextType = {
    user, isLoading, login, register, logout, updateProfile,
    sendOTP, verifyOTP, googleLogin, facebookLogin,
    isAuthenticated: !!user, refreshSession,
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (context === undefined) throw new Error('useAuth must be used within an AuthProvider');
  return context;
}
