import { NextRequest } from 'next/server';
import { z } from 'zod';
import { aiDeps as deps } from '@/lib/ai/deps';
import { aiUser, privateJson } from '@/lib/ai/gate';

export const dynamic = 'force-dynamic';
type Params = { params: Promise<{ id: string }> };
const id = z.string().uuid();

/** GET /api/ai/conversations/:id: the caller's own conversation and its turns (404 for anyone else's). */
export async function GET(req: NextRequest, { params }: Params) {
  const gate = await aiUser(req, 'ai-conversations');
  if ('response' in gate) return gate.response;
  const parsed = id.safeParse((await params).id);
  if (!parsed.success) return privateJson({ error: 'Not found' }, 404);
  const conversation = await deps.memory.getConversation(gate.user.id, parsed.data);
  if (!conversation) return privateJson({ error: 'Not found' }, 404);
  return privateJson({ conversation, turns: await deps.memory.recentTurns(gate.user.id, parsed.data, 50) });
}

/** DELETE /api/ai/conversations/:id: deletes the caller's conversation and its messages. */
export async function DELETE(req: NextRequest, { params }: Params) {
  const gate = await aiUser(req, 'ai-conversations');
  if ('response' in gate) return gate.response;
  const parsed = id.safeParse((await params).id);
  if (!parsed.success || !(await deps.memory.deleteConversation(gate.user.id, parsed.data)))
    return privateJson({ error: 'Not found' }, 404);
  return privateJson({ deleted: true });
}
