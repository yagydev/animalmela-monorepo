import { NextRequest, NextResponse } from 'next/server';
import dbConnect from '@/lib/dbConnect';
import StateRule from '@/lib/models/StateRule';

export const runtime = 'nodejs';

/**
 * GET /api/state-rules?state=haryana&animalType=cow
 * Returns active rules for a state (+ type-specific rules).
 * Used by sell form to warn sellers and by listing detail for buyers.
 */
export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const state = searchParams.get('state')?.toLowerCase().trim();
  const animalType = searchParams.get('animalType')?.toLowerCase().trim();

  if (!state) {
    return NextResponse.json({ success: false, error: 'state param required' }, { status: 400 });
  }

  try {
    await dbConnect();

    const query: Record<string, unknown> = { state, active: true };
    if (animalType) {
      // Return rules that apply to this animal type OR to all types (null)
      query.$or = [{ animalType }, { animalType: null }];
    }

    const rules = await StateRule.find(query).lean();
    return NextResponse.json({ success: true, data: rules });
  } catch (err) {
    console.error('[state-rules GET]', err);
    return NextResponse.json({ success: false, error: 'Server error' }, { status: 500 });
  }
}

/**
 * POST /api/state-rules — admin only, seed/create rules
 * Body: { state, animalType?, rule, message, messageHi?, active? }
 */
export async function POST(request: NextRequest) {
  // Basic admin check via JWT cookie (reuses existing auth)
  const { getSessionUser } = await import('@/lib/auth/session');
  const user = await getSessionUser(request);
  if (!user || user.authRole !== 'ADMIN') {
    return NextResponse.json({ success: false, error: 'Admin only' }, { status: 403 });
  }

  try {
    await dbConnect();
    const body = await request.json();
    const rule = await StateRule.create(body);
    return NextResponse.json({ success: true, data: rule }, { status: 201 });
  } catch (err) {
    console.error('[state-rules POST]', err);
    return NextResponse.json({ success: false, error: 'Server error' }, { status: 500 });
  }
}
