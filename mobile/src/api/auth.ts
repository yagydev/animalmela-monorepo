/**
 * Auth API — calls the KisaanMela Next.js backend via the shared apiRequest client.
 * Endpoints:
 *   POST /api/auth/otp/send    { mobile }         → { success }
 *   POST /api/auth/otp/verify  { mobile, otp }    → { success, accessToken, token, user }
 *                                                    or { success: false, data.needsProfile, data.signupToken }
 *   POST /api/auth/register    { signupToken, name, role } → { success, accessToken, token, user }
 *   GET  /api/auth/me                             → { user }
 *   POST /api/auth/logout                         → { success }
 */
import { apiRequest } from './client';

export type AuthUser = {
  id: string;
  name: string;
  mobile?: string;
  email?: string;
  role?: string;
  isAdmin?: boolean;
};

type SendOtpResponse = { success: boolean; message?: string };
type VerifyOtpResponse =
  | { success: true; accessToken: string; token: string; user: AuthUser }
  | { success: false; message: string; data?: { needsProfile: true; signupToken: string } };
type RegisterResponse = { success: boolean; accessToken?: string; token?: string; user?: AuthUser };
type MeResponse = { user: AuthUser };

export async function apiSendOtp(mobile: string) {
  return apiRequest<SendOtpResponse>('/api/auth/otp/send', {
    method: 'POST',
    body: { mobile },
    auth: false,
  });
}

export async function apiVerifyOtp(mobile: string, otp: string) {
  return apiRequest<VerifyOtpResponse>('/api/auth/otp/verify', {
    method: 'POST',
    body: { mobile, otp },
    auth: false,
  });
}

export async function apiRegister(signupToken: string, name: string, role = 'buyer') {
  return apiRequest<RegisterResponse>('/api/auth/register', {
    method: 'POST',
    body: { signupToken, name, role },
    auth: false,
  });
}

export async function apiGetMe() {
  return apiRequest<MeResponse>('/api/auth/me');
}

export async function apiLogout() {
  return apiRequest<{ success: boolean }>('/api/auth/logout', { method: 'POST' });
}

export async function apiUpdateProfile(fields: { name?: string; phone?: string; bio?: string }) {
  return apiRequest<{ success: boolean; user?: AuthUser }>('/api/me', {
    method: 'POST',
    body: fields,
  });
}
