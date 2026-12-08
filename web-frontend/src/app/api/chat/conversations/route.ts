import { NextRequest, NextResponse } from 'next/server';
import dbConnect from '@/lib/dbConnect';
import ChatMessage from '@/lib/models/ChatMessage';
import MarketplaceListing from '@/lib/models/MarketplaceListing';
import { requireUser } from '@/lib/auth/guard';

/**
 * GET /api/chat/conversations
 * Returns all unique conversations the signed-in user participates in,
 * with the latest message and listing title for each.
 */
export async function GET(request: NextRequest) {
  const auth = await requireUser(request);
  if (!auth.ok) return auth.response;

  await dbConnect();

  // Find all conversationIds where this user sent a message
  const asBuyer = await ChatMessage.distinct('conversationId', {
    conversationId: { $regex: `_${auth.user.id}$` },
  });

  // Find all listings this user owns, then find conversations for those
  const myListings = await MarketplaceListing.find({ sellerId: auth.user.id }).select('_id').lean();
  const myListingIds = myListings.map((l) => String((l as any)._id));

  const asSeller: string[] = [];
  for (const lid of myListingIds) {
    const ids = await ChatMessage.distinct('conversationId', {
      conversationId: { $regex: `^${lid}_` },
    });
    asSeller.push(...ids);
  }

  const allConversationIds = Array.from(new Set(asBuyer.concat(asSeller)));

  if (!allConversationIds.length) {
    return NextResponse.json({ conversations: [] });
  }

  // For each, get latest message + listing title
  const conversations = await Promise.all(
    allConversationIds.map(async (cid) => {
      const listingId = cid.split('_')[0];
      const [latestMsg, listing] = await Promise.all([
        ChatMessage.findOne({ conversationId: cid }).sort({ createdAt: -1 }).lean(),
        MarketplaceListing.findById(listingId).select('name category sellerId sellerName').lean(),
      ]);
      return {
        conversationId: cid,
        listingId,
        listingTitle: listing ? (listing as any).name : 'Unknown listing',
        listingCategory: listing ? (listing as any).category : 'livestock',
        sellerName: listing ? (listing as any).sellerName || 'Seller' : 'Seller',
        latestMessage: latestMsg
          ? { text: (latestMsg as any).text, senderName: (latestMsg as any).senderName, createdAt: (latestMsg as any).createdAt }
          : null,
        isSeller: myListingIds.includes(listingId),
      };
    })
  );

  // Sort by latest message time
  conversations.sort((a, b) => {
    const ta = a.latestMessage ? new Date(a.latestMessage.createdAt).getTime() : 0;
    const tb = b.latestMessage ? new Date(b.latestMessage.createdAt).getTime() : 0;
    return tb - ta;
  });

  return NextResponse.json({ conversations });
}
