import { NextResponse } from 'next/server';

/**
 * Link-based password reset is not implemented in this app (no reset tokens are ever issued).
 * The previous handler accepted any base64 JSON as a "token" and reported success without
 * changing anything. Users recover access with OTP sign-in, then set a new password from Profile.
 */
const GONE = {
  success: false,
  error: 'Password reset links are not supported. Sign in with a one-time code (OTP), then set a new password from your profile.',
  message: 'Password reset links are not supported. Sign in with a one-time code (OTP), then set a new password from your profile.',
};

export async function POST() {
  return NextResponse.json(GONE, { status: 410 });
}

export async function GET() {
  return NextResponse.json(GONE, { status: 410 });
}
