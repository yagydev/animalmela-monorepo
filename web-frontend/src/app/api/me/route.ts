import { NextRequest, NextResponse } from 'next/server';
import { readAccessToken } from '@/lib/auth/request';
import { authMe } from '@/lib/auth/service';

/** GET /api/me — Bearer, km_access cookie, or legacy token cookie. */
export async function GET(request: NextRequest) {
  try {
    const token = readAccessToken(request);

    if (!token) {
      return NextResponse.json(
        { success: false, message: 'Authorization token required', data: {} },
        { status: 401 }
      );
    }

    const r = await authMe(token);
    if (r.ok) {
      return NextResponse.json({
        success: true,
        data: { user: r.data.user },
      });
    }

    return NextResponse.json(
      { success: false, message: r.message, data: {} },
      { status: 401 }
    );
  } catch (error) {
    console.error('Get user profile error:', error);
    return NextResponse.json(
      { success: false, message: 'Internal server error', data: {} },
      { status: 500 }
    );
  }
}

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';
