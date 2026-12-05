import { NextResponse } from 'next/server';

/** See /api/reset-password: reset links are not issued, so no token is ever valid. */
export async function GET() {
  return NextResponse.json(
    {
      success: false,
      error: 'Password reset links are not supported. Sign in with a one-time code (OTP), then set a new password from your profile.',
    },
    { status: 410 }
  );
}
