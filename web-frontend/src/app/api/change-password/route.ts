import { NextRequest, NextResponse } from 'next/server';
import { connectDB } from '@/lib/database';
import User from '../../../../models/User';
import RefreshToken from '../../../../models/RefreshToken';
import { requireUser } from '@/lib/auth/guard';
import { checkRateLimit } from '@/lib/rateLimit';
import { clearAuthCookies } from '@/lib/auth/cookies';

const MIN_LEN = 8;
const MAX_LEN = 128;

/**
 * POST /api/change-password — signed-in user changes their password.
 * Verifies the current password against the stored bcrypt hash, stores the new one,
 * then revokes every session (refresh tokens + tokenVersion bump) so a stolen
 * session cannot outlive the change.
 */
export async function POST(request: NextRequest) {
  const limited = checkRateLimit(request, { limit: 10, windowMs: 15 * 60 * 1000, prefix: 'change-password' });
  if (limited) return limited;

  try {
    const auth = await requireUser(request);
    if (!auth.ok) return auth.response;

    const body = await request.json().catch(() => null);
    const currentPassword = typeof body?.currentPassword === 'string' ? body.currentPassword : '';
    const newPassword = typeof body?.newPassword === 'string' ? body.newPassword : '';
    const confirmPassword = typeof body?.confirmPassword === 'string' ? body.confirmPassword : '';

    if (!newPassword || !confirmPassword) {
      return NextResponse.json({ success: false, message: 'New password and confirmation are required' }, { status: 400 });
    }
    if (newPassword.length < MIN_LEN || newPassword.length > MAX_LEN) {
      return NextResponse.json(
        { success: false, message: `New password must be ${MIN_LEN}-${MAX_LEN} characters long` },
        { status: 400 }
      );
    }
    if (newPassword !== confirmPassword) {
      return NextResponse.json({ success: false, message: 'New passwords do not match' }, { status: 400 });
    }

    await connectDB();
    const user = await User.findById(auth.user.id).select('+password');
    if (!user) {
      return NextResponse.json({ success: false, message: 'User not found' }, { status: 404 });
    }

    // Accounts created by OTP have no password yet: allow setting one without a current password.
    if (user.password) {
      if (!currentPassword || !(await user.comparePassword(currentPassword))) {
        return NextResponse.json({ success: false, message: 'Current password is incorrect' }, { status: 400 });
      }
    }

    user.password = newPassword; // hashed by the pre-save hook
    user.tokenVersion = (user.tokenVersion ?? 0) + 1;
    await user.save();
    await RefreshToken.updateMany({ userId: user._id, revoked: false }, { $set: { revoked: true } });

    const res = NextResponse.json({
      success: true,
      message: 'Password changed. Please sign in again on your devices.',
    });
    clearAuthCookies(res);
    return res;
  } catch (error) {
    console.error('Change password error:', error);
    return NextResponse.json(
      { success: false, message: 'Internal server error. Please try again later.' },
      { status: 500 }
    );
  }
}

export async function GET() {
  return NextResponse.json({ message: 'Use POST.' }, { status: 405 });
}
