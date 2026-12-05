import crypto from 'crypto';
import { NextRequest, NextResponse } from 'next/server';

/**
 * POST /api/cms/webhook — accepts CMS webhooks signed with CMS_WEBHOOK_SECRET
 * (header `x-webhook-signature: sha256=<hex HMAC of the raw body>`).
 * Unsigned or wrongly signed requests are rejected; nothing is logged from the body.
 */
export async function POST(request: NextRequest) {
  const secret = process.env.CMS_WEBHOOK_SECRET?.trim();
  if (!secret) {
    return NextResponse.json({ error: 'Webhook not configured' }, { status: 503 });
  }
  const raw = await request.text();
  if (raw.length > 1024 * 1024) {
    return NextResponse.json({ error: 'Payload too large' }, { status: 413 });
  }
  const given = (request.headers.get('x-webhook-signature') || '').replace(/^sha256=/, '');
  const expected = crypto.createHmac('sha256', secret).update(raw).digest('hex');
  const a = Buffer.from(given, 'hex');
  const b = Buffer.from(expected, 'hex');
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
    return NextResponse.json({ error: 'Invalid signature' }, { status: 401 });
  }
  return NextResponse.json({ message: 'Webhook processed successfully', received: true });
}
