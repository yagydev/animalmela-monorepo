import React, { createContext, useCallback, useContext, useEffect, useState, ReactNode } from 'react';
import * as SecureStore from 'expo-secure-store';
import { apiSendOtp, apiVerifyOtp, apiRegister, apiGetMe, apiLogout, AuthUser } from '@/api/auth';

const ACCESS_TOKEN_KEY = 'access_token';
const USER_KEY = 'auth_user';

interface AuthContextType {
  user: AuthUser | null;
  isAuthenticated: boolean;
  isLoading: boolean;
  /** Send OTP to a 10-digit Indian mobile number. Returns { ok, error? }. */
  sendOTP: (phone: string) => Promise<{ ok: boolean; error?: string }>;
  /**
   * Verify OTP. Returns:
   * - { ok: true } on success (user set, token stored)
   * - { ok: false, needsProfile: true, signupToken } when new user needs name
   * - { ok: false, error } on failure
   */
  verifyOTP: (phone: string, otp: string) => Promise<
    | { ok: true }
    | { ok: false; needsProfile: true; signupToken: string }
    | { ok: false; needsProfile?: false; error: string }
  >;
  /** Complete new-user registration with name + role after verifyOTP returns needsProfile. */
  register: (signupToken: string, name: string, role?: string) => Promise<{ ok: boolean; error?: string }>;
  logout: () => Promise<void>;
  refreshUser: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

async function storeSession(accessToken: string, user: AuthUser) {
  await SecureStore.setItemAsync(ACCESS_TOKEN_KEY, accessToken);
  await SecureStore.setItemAsync(USER_KEY, JSON.stringify(user));
}

async function clearSession() {
  await SecureStore.deleteItemAsync(ACCESS_TOKEN_KEY);
  await SecureStore.deleteItemAsync(USER_KEY);
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  // On mount: restore user from SecureStore, then verify token with /api/auth/me
  useEffect(() => {
    (async () => {
      try {
        const cached = await SecureStore.getItemAsync(USER_KEY);
        if (cached) {
          setUser(JSON.parse(cached) as AuthUser);
          // Background-refresh from server without blocking render
          const r = await apiGetMe();
          if (r.ok) {
            setUser(r.data.user);
            await SecureStore.setItemAsync(USER_KEY, JSON.stringify(r.data.user));
          } else {
            // Token invalid or expired — clear session
            await clearSession();
            setUser(null);
          }
        }
      } catch {
        // SecureStore not available on simulator without keychain — degrade gracefully
      } finally {
        setIsLoading(false);
      }
    })();
  }, []);

  const sendOTP = useCallback(async (phone: string): Promise<{ ok: boolean; error?: string }> => {
    const r = await apiSendOtp(phone);
    if (r.ok && r.data.success) return { ok: true };
    return { ok: false, error: r.ok ? (r.data.message || 'Could not send OTP') : r.error };
  }, []);

  const verifyOTP = useCallback(async (phone: string, otp: string) => {
    const r = await apiVerifyOtp(phone, otp);
    if (!r.ok) return { ok: false as const, error: r.error };
    if (!r.data.success) {
      // Check for needs_profile (new user)
      const d = (r.data as { data?: { needsProfile?: boolean; signupToken?: string } }).data;
      if (d?.needsProfile && d.signupToken) {
        return { ok: false as const, needsProfile: true as const, signupToken: d.signupToken };
      }
      return { ok: false as const, error: (r.data as { message?: string }).message || 'Verification failed' };
    }
    const data = r.data as { accessToken: string; token: string; user: AuthUser };
    const token = data.accessToken || data.token;
    await storeSession(token, data.user);
    setUser(data.user);
    return { ok: true as const };
  }, []);

  const register = useCallback(async (signupToken: string, name: string, role = 'buyer') => {
    const r = await apiRegister(signupToken, name, role);
    if (!r.ok) return { ok: false, error: r.error };
    if (!r.data.success) return { ok: false, error: 'Registration failed' };
    const token = r.data.accessToken || r.data.token;
    if (token && r.data.user) {
      await storeSession(token, r.data.user);
      setUser(r.data.user);
    }
    return { ok: true };
  }, []);

  const logout = useCallback(async () => {
    try { await apiLogout(); } catch { /* ignore network error */ }
    await clearSession();
    setUser(null);
  }, []);

  const refreshUser = useCallback(async () => {
    const r = await apiGetMe();
    if (r.ok) {
      setUser(r.data.user);
      await SecureStore.setItemAsync(USER_KEY, JSON.stringify(r.data.user));
    }
  }, []);

  return (
    <AuthContext.Provider value={{
      user,
      isAuthenticated: !!user,
      isLoading,
      sendOTP,
      verifyOTP,
      register,
      logout,
      refreshUser,
    }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextType {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}
