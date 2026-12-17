import { NextRequest } from 'next/server';
import { aiDeps as deps } from '@/lib/ai/deps';
import { aiUser, privateJson } from '@/lib/ai/gate';
import { MAX_CONVERSATIONS } from '@/lib/ai/memory';

export const dynamic = 'force-dynamic';

/** GET /api/ai/conversations: the caller's recent conversations, newest first. */
export async function GET(req: NextRequest) {
  const gate = await aiUser(req, 'ai-conversations');
  if ('response' in gate) return gate.response;
  return privateJson({ conversations: await deps.memory.listConversations(gate.user.id, MAX_CONVERSATIONS) });
}

/** DELETE /api/ai/conversations: deletes all of the caller's conversations and messages. */
export async function DELETE(req: NextRequest) {
  const gate = await aiUser(req, 'ai-conversations');
  if ('response' in gate) return gate.response;
  return privateJson({ deleted: await deps.memory.deleteAllConversations(gate.user.id) });
}
