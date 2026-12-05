'use client';

import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { looksLikeJwt, sanitizeStoredAccessToken } from '@/lib/clientAccessToken';

/**
 * Session lives in httpOnly cookies set by /api/auth/* (km_access 15 min, km_refresh 7–30 days).
 * The access token is also mirrored to localStorage('token') only because older pages
 * (profile, cart, favorites) still gate on it; see AUTH_OTP_DESIGN.md follow-ups.
 */

export interface AuthUser {
  id: string;
  _id: string;
  email: string | null;
  username?: string | null;
  name: string;
  role: string;
  authRole: 'USER' | 'ADMIN';
  isVerified: boolean;
  mobileVerified?: boolean;
  emailVerified?: boolean;
  mobile: string | null;
  profileComplete?: boolean;
  location?: unknown;
  rating?: number;
  totalRatings?: number;
  avatar?: string;
  lastLogin?: string;
  createdAt?: string;
  updatedAt?: string;
}

export type OtpChannel = 'sms' | 'email';
export type UserRole = 'farmer' | 'buyer' | 'seller' | 'service';

export interface OtpRequestInfo {
  challengeId: string;
  channel: OtpChannel;
  sentTo: string;
  expiresInSec: number;
  resendInSec: number;
  devCode?: string;
}

export type OtpVerifyOutcome =
  | { status: 'logged_in'; user: AuthUser; isNewUser: boolean }
  | { status: 'needs_profile'; signupToken: string; channel: OtpChannel; identifier: string };

export class AuthApiError extends Error {
  status: number;
  code?: string;
  retryAfterSec?: number;
  constructor(message: string, status: number, code?: string, retryAfterSec?: number) {
    super(message);
    this.status = status;
    this.code = code;
    this.retryAfterSec = retryAfterSec;
  }
}

interface RegisterData {
  email: string;
  password: string;
  name: string;
  mobile: string;
  role: string;
}

interface AuthContextType {
  user: AuthUser | null;
  isLoading: boolean;
  isAuthenticated: boolean;
  /** OTP step 1 — send a code to a mobile number or email (works for new and existing users). */
  requestOtp: (channel: OtpChannel, identifier: string) => Promise<OtpRequestInfo>;
  /** OTP step 2 — verify; pass name/role to create a new account in one step. */
  verifyOtp: (
    challengeId: string,
    code: string,
    opts?: { name?: string; role?: UserRole; rememberMe?: boolean }
  ) => Promise<OtpVerifyOutcome>;
  /** OTP step 3 (new user from the login page) — finish sign-up. */
  completeSignup: (data: {
    signupToken: string;
    name: string;
    role?: UserRole;
    email?: string;
    mobile?: string;
    rememberMe?: boolean;
  }) => Promise<AuthUser>;
  /** Email/username + password for accounts that have a password. */
  login: (identifier: string, password: string, rememberMe?: boolean) => Promise<void>;
  register: (userData: RegisterData) => Promise<void>;
  logout: () => Promise<void>;
  logoutAll: () => Promise<void>;
  refreshSession: () => Promise<boolean>;
  updateProfile: (data: Partial<AuthUser>) => Promise<void>;
  /** @deprecated use requestOtp('sms', mobile) */
  sendOTP: (mobile: string) => Promise<{ success: boolean; message?: string; otp?: string; demo?: boolean }>;
  /** @deprecated use verifyOtp */
  verifyOTP: (mobile: string, otp: string, name?: string, rememberMe?: boolean) => Promise<void>;
  googleLogin: () => Promise<void>;
  facebookLogin: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

async function api<T = Record<string, unknown>>(path: string, body?: unknown, method = 'POST'): Promise<T> {
  const res = await fetch(path, {
    method,
    credentials: 'include',
    cache: 'no-store',
    headers: { 'Content-Type': 'application/json' },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const j = await res.json().catch(() => ({}));
  if (!res.ok || j.success === false) {
    throw new AuthApiError(
      j.message || 'Something went wrong. Please try again.',
      res.status,
      j.data?.code,
      j.data?.retryAfterSec
    );
  }
  return j.data as T;
}

function mirrorToken(token?: string | null) {
  if (typeof window === 'undefined') return;
  try {
    if (token && looksLikeJwt(token)) localStorage.setItem('token', token);
    else localStorage.removeItem('token');
  } catch {
    /* storage unavailable (private mode) */
  }
}

/** Remove leftovers from the retired Spring Boot client path. */
function clearLegacyStorage() {
  if (typeof window === 'undefined') return;
  try {
    ['am_access', 'am_refresh', 'am_user'].forEach((k) => localStorage.removeItem(k));
  } catch {
    /* ignore */
  }
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const router = useRouter();
  const refreshing = useRef<Promise<boolean> | null>(null);

  const refreshSession = useCallback(async () => {
    // Collapse concurrent refreshes into one request (refresh tokens rotate).
    if (!refreshing.current) {
      refreshing.current = (async () => {
        try {
          const d = await api<{ accessToken: string; user: AuthUser }>('/api/auth/refresh', {});
          mirrorToken(d.accessToken);
          if (d.user) setUser(d.user);
          return true;
        } catch {
          return false;
        } finally {
          setTimeout(() => {
            refreshing.current = null;
          }, 0);
        }
      })();
    }
    return refreshing.current;
  }, []);

  const loadMe = useCallback(async () => {
    sanitizeStoredAccessToken();
    clearLegacyStorage();
    // Skip the API round-trip for anonymous visitors: if no token is mirrored in
    // localStorage they have no active session on this device, so there's nothing to fetch.
    if (typeof window !== 'undefined' && !localStorage.getItem('token')) {
      setUser(null);
      return;
    }
    try {
      const d = await api<{ user: AuthUser }>('/api/auth/me', undefined, 'GET');
      setUser(d.user);
      return;
    } catch (e) {
      if (!(e instanceof AuthApiError) || e.status !== 401) throw e;
    }
    // Access cookie expired (15 min) — try the refresh cookie once.
    if (await refreshSession()) {
      try {
        const d = await api<{ user: AuthUser }>('/api/auth/me', undefined, 'GET');
        setUser(d.user);
        return;
      } catch {
        /* fall through */
      }
    }
    setUser(null);
    mirrorToken(null);
  }, [refreshSession]);

  useEffect(() => {
    loadMe()
      .catch((e) => {
        console.error('Auth check failed:', e);
        setUser(null);
      })
      .finally(() => setIsLoading(false));
  }, [loadMe]);

  // Keep the 15-minute access cookie fresh while the tab is open.
  useEffect(() => {
    if (!user) return;
    const t = setInterval(() => void refreshSession(), 12 * 60 * 1000);
    return () => clearInterval(t);
  }, [user, refreshSession]);

  const signedIn = (d: { user: AuthUser; accessToken?: string; token?: string }) => {
    mirrorToken(d.accessToken || d.token);
    setUser(d.user);
  };

  const requestOtp = (channel: OtpChannel, identifier: string) =>
    api<OtpRequestInfo>('/api/auth/otp/request', { channel, identifier: identifier.trim() });

  const verifyOtp: AuthContextType['verifyOtp'] = async (challengeId, code, opts = {}) => {
    const d = await api<
      | { status: 'logged_in'; user: AuthUser; isNewUser: boolean; accessToken: string }
      | { status: 'needs_profile'; signupToken: string; channel: OtpChannel; identifier: string }
    >('/api/auth/otp/verify', { challengeId, code, ...opts });
    if (d.status === 'logged_in') {
      signedIn(d);
      return { status: 'logged_in', user: d.user, isNewUser: d.isNewUser };
    }
    return d;
  };

  const completeSignup: AuthContextType['completeSignup'] = async (data) => {
    const d = await api<{ user: AuthUser; accessToken: string }>('/api/auth/register', data);
    signedIn(d);
    return d.user;
  };

  const login = async (identifier: string, password: string, rememberMe = false) => {
    const d = await api<{ user: AuthUser; accessToken: string }>('/api/auth/login', {
      login: identifier.trim(),
      password,
      rememberMe,
    });
    signedIn(d);
  };

  const register = async (userData: RegisterData) => {
    const d = await api<{ user: AuthUser; accessToken: string }>('/api/register', userData);
    signedIn(d);
  };

  const endLocalSession = () => {
    mirrorToken(null);
    clearLegacyStorage();
    setUser(null);
    router.replace('/login?signedOut=1');
    router.refresh();
  };

  const logout = async () => {
    try {
      await api('/api/auth/logout', {});
    } catch (e) {
      console.error('Logout request failed:', e);
    } finally {
      endLocalSession();
    }
  };

  const logoutAll = async () => {
    try {
      await api('/api/auth/logout-all', {});
    } catch (e) {
      if (e instanceof AuthApiError && e.status === 401) {
        await api('/api/auth/logout', {}).catch(() => undefined);
      } else {
        throw e;
      }
    }
    endLocalSession();
  };

  const updateProfile = async (data: Partial<AuthUser>) => {
    const res = await fetch('/api/profile', {
      method: 'PUT',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data),
    });
    const j = await res.json().catch(() => ({}));
    if (!res.ok || !j.success) throw new Error(j.error || j.message || 'Profile update failed');
    setUser(j.user);
  };

  // ── Deprecated shims for older callers ──────────────────────────────────
  const legacyChallenge = useRef<string | null>(null);
  const sendOTP = async (mobile: string) => {
    try {
      const r = await requestOtp('sms', mobile);
      legacyChallenge.current = r.challengeId;
      return { success: true, message: `Code sent to ${r.sentTo}`, otp: r.devCode };
    } catch (e) {
      return { success: false, message: e instanceof Error ? e.message : 'Failed to send OTP' };
    }
  };
  const verifyOTP = async (_mobile: string, otp: string, name?: string, rememberMe = false) => {
    if (!legacyChallenge.current) throw new Error('Request a code first');
    const r = await verifyOtp(legacyChallenge.current, otp, { name, rememberMe });
    if (r.status === 'needs_profile') throw new Error('Name is required to create a new account');
  };

  const googleLogin = async () => {
    throw new Error('Google login is not available yet');
  };
  const facebookLogin = async () => {
    throw new Error('Facebook login is not available yet');
  };

  const value: AuthContextType = {
    user,
    isLoading,
    isAuthenticated: !!user,
    requestOtp,
    verifyOtp,
    completeSignup,
    login,
    register,
    logout,
    logoutAll,
    refreshSession,
    updateProfile,
    sendOTP,
    verifyOTP,
    googleLogin,
    facebookLogin,
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (context === undefined) throw new Error('useAuth must be used within an AuthProvider');
  return context;
}
