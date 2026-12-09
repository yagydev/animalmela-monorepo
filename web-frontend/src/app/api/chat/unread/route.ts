import { NextRequest, NextResponse } from 'next/server';
import dbConnect from '@/lib/dbConnect';
import ChatMessage from '@/lib/models/ChatMessage';
import MarketplaceListing from '@/lib/models/MarketplaceListing';
import { requireUser } from '@/lib/auth/guard';

/**
 * GET /api/chat/unread
 * Returns the number of active conversations for the signed-in user.
 * Used to drive the inbox badge in the header.
 *
 * "Unread" is approximated as any conversation that has a message sent
 * by the other party after a cutoff stored client-side. The server just
 * returns total conversation count; the client can compare with a
 * localStorage timestamp to infer new activity.
 */
export async function GET(request: NextRequest) {
  try {
    const auth = await requireUser(request);
    if (!auth.ok) return auth.response;

    await dbConnect();

    // Conversations where this user is the buyer
    const asBuyer = await ChatMessage.distinct('conversationId', {
      conversationId: { $regex: `_${auth.user.id}$` },
    });

    // Conversations where this user is the seller
    const myListings = await MarketplaceListing.find({ sellerId: auth.user.id })
      .select('_id')
      .lean<{ _id: unknown }[]>();
    const asSeller: string[] = [];
    for (const { _id } of myListings) {
      const ids = await ChatMessage.distinct('conversationId', {
        conversationId: { $regex: `^${String(_id)}_` },
      });
      asSeller.push(...ids);
    }

    const total = new Set([...asBuyer, ...asSeller]).size;

    // Also count messages received since the client's last-seen timestamp
    const sinceHeader = request.headers.get('x-last-seen');
    let newMessages = 0;
    if (sinceHeader) {
      const since = new Date(sinceHeader);
      if (!isNaN(since.getTime())) {
        newMessages = await ChatMessage.countDocuments({
          senderId: { $ne: auth.user.id },
          createdAt: { $gt: since },
          conversationId: { $in: [...new Set([...asBuyer, ...asSeller])] },
        });
      }
    }

    return NextResponse.json({ success: true, conversations: total, newMessages });
  } catch {
    // If DB is down, return 0 silently — badge should not block the UI
    return NextResponse.json({ success: true, conversations: 0, newMessages: 0 });
  }
}
