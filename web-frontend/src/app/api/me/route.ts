import { NextRequest, NextResponse } from 'next/server';
import { readAccessToken } from '@/lib/auth/request';
import { authMe } from '@/lib/auth/service';
import { requireUser } from '@/lib/auth/guard';
import dbConnect from '@/lib/dbConnect';
import User from '../../../../models/User';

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

/**
 * POST /api/me — update mutable profile fields: name, mobile (from phone), bio (→ farmAddress).
 * Email and role cannot be changed here.
 */
export async function POST(request: NextRequest) {
  try {
    const auth = await requireUser(request);
    if (!auth.ok) return auth.response;

    const body = await request.json().catch(() => null);
    if (!body) {
      return NextResponse.json({ success: false, message: 'Invalid JSON' }, { status: 400 });
    }

    const updates: Record<string, string> = {};

    if (typeof body.name === 'string' && body.name.trim()) {
      updates.name = body.name.trim();
    }
    // profile form sends 'phone'; model field is 'mobile'
    if (typeof body.phone === 'string') {
      updates.mobile = body.phone.trim();
    }
    if (typeof body.bio === 'string') {
      updates.farmAddress = body.bio.trim();
    }

    if (Object.keys(updates).length === 0) {
      return NextResponse.json({ success: false, message: 'No updatable fields provided' }, { status: 400 });
    }

    await dbConnect();
    const updated = await User.findByIdAndUpdate(
      auth.user.id,
      { $set: updates },
      { returnDocument: 'after', select: 'name email mobile role farmAddress' }
    ).lean();

    if (!updated) {
      return NextResponse.json({ success: false, message: 'User not found' }, { status: 404 });
    }

    return NextResponse.json({ success: true, message: 'Profile updated', data: { user: updated } });
  } catch (error) {
    console.error('POST /api/me error:', error);
    return NextResponse.json({ success: false, message: 'Internal server error' }, { status: 500 });
  }
}

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';
