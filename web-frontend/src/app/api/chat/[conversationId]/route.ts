import { NextRequest, NextResponse } from 'next/server';
import dbConnect from '@/lib/dbConnect';
import ChatMessage from '@/lib/models/ChatMessage';
import MarketplaceListing from '@/lib/models/MarketplaceListing';
import { requireUser } from '@/lib/auth/guard';
import { checkRateLimit } from '@/lib/rateLimit';

type Params = { params: Promise<{ conversationId: string }> };

function parseConversationId(id: string): { listingId: string; buyerId: string } | null {
  const parts = id.split('_');
  if (parts.length !== 2) return null;
  return { listingId: parts[0], buyerId: parts[1] };
}

/**
 * GET /api/chat/[conversationId]
 * Returns the last 100 messages. Only participants (buyer or seller) may read.
 */
export async function GET(request: NextRequest, { params }: Params) {
  const auth = await requireUser(request);
  if (!auth.ok) return auth.response;

  const { conversationId } = await params;
  const ids = parseConversationId(conversationId);
  if (!ids) return NextResponse.json({ error: 'Invalid conversation id' }, { status: 400 });

  await dbConnect();

  const listing = await MarketplaceListing.findById(ids.listingId).lean();
  if (!listing) return NextResponse.json({ error: 'Listing not found' }, { status: 404 });

  const isBuyer = auth.user.id === ids.buyerId;
  const isSeller = String((listing as any).sellerId) === auth.user.id;
  if (!isBuyer && !isSeller && !auth.user.isAdmin) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  }

  const after = request.nextUrl.searchParams.get('after');
  const query: Record<string, unknown> = { conversationId };
  if (after) query.createdAt = { $gt: new Date(after) };

  const messages = await ChatMessage.find(query)
    .sort({ createdAt: 1 })
    .limit(100)
    .lean();

  return NextResponse.json({ messages });
}

/**
 * POST /api/chat/[conversationId]
 * Send a message. Only buyer or seller may send.
 */
export async function POST(request: NextRequest, { params }: Params) {
  const limited = checkRateLimit(request, { limit: 60, windowMs: 60_000, prefix: 'chat:send' });
  if (limited) return limited;

  const auth = await requireUser(request);
  if (!auth.ok) return auth.response;

  const { conversationId } = await params;
  const ids = parseConversationId(conversationId);
  if (!ids) return NextResponse.json({ error: 'Invalid conversation id' }, { status: 400 });

  const { text } = await request.json();
  if (!text || typeof text !== 'string' || !text.trim()) {
    return NextResponse.json({ error: 'text is required' }, { status: 400 });
  }
  if (text.length > 1000) {
    return NextResponse.json({ error: 'Message too long (max 1000 chars)' }, { status: 400 });
  }

  await dbConnect();

  const listing = await MarketplaceListing.findById(ids.listingId).lean();
  if (!listing) return NextResponse.json({ error: 'Listing not found' }, { status: 404 });

  const isBuyer = auth.user.id === ids.buyerId;
  const isSeller = String((listing as any).sellerId) === auth.user.id;
  if (!isBuyer && !isSeller) {
    return NextResponse.json({ error: 'Only buyer or seller can send messages' }, { status: 403 });
  }

  const msg = await ChatMessage.create({
    conversationId,
    senderId: auth.user.id,
    senderName: auth.user.name,
    senderRole: isSeller ? 'seller' : 'buyer',
    text: text.trim(),
  });

  return NextResponse.json({ message: msg }, { status: 201 });
}
