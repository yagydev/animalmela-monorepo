import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { getAiConfig } from '@/lib/ai/config';
import { currentCorpus } from '@/lib/ai/knowledge/load';
import { evaluate, publishCorpus } from '@/lib/ai/knowledge/publish';
import { mongoKnowledgeStore } from '@/lib/ai/knowledge/store';
import { requireAdmin } from '@/lib/auth/guard';
import { openAIEmbedder } from '@/lib/kisaan/openai';
import { checkRateLimit } from '@/lib/rateLimit';

export const dynamic = 'force-dynamic';
const noStore = { headers: { 'Cache-Control': 'private, no-store' } };

/** GET: the corpus that would be published now, its evaluation, and the active version. Admins only. */
export async function GET(req: NextRequest) {
  const auth = await requireAdmin(req);
  if (!auth.ok) return auth.response;
  const corpus = await currentCorpus();
  const active = await mongoKnowledgeStore.active().catch(() => null);
  return NextResponse.json(
    {
      current: { version: corpus.version, docs: corpus.docs.length, chunks: corpus.chunks.length, rejected: corpus.rejected },
      keyword: evaluate(corpus),
      active,
    },
    noStore,
  );
}

const body = z.discriminatedUnion('action', [
  /** `embed: true` creates embeddings with OpenAI: a paid call. Needs OPENAI_API_KEY. */
  z.object({ action: z.literal('publish'), embed: z.boolean().default(false) }).strict(),
  z.object({ action: z.literal('rollback') }).strict(),
]);

/** POST: publish the current corpus (after evaluation) or roll back to the previous version. Admins only. */
export async function POST(req: NextRequest) {
  const limited = checkRateLimit(req, { prefix: 'ai-knowledge', limit: 5, windowMs: 60000 });
  if (limited) return limited;
  const auth = await requireAdmin(req);
  if (!auth.ok) return auth.response;
  const parsed = body.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: 'Invalid request' }, { status: 400 });
  if (parsed.data.action === 'rollback') {
    const active = await mongoKnowledgeStore.rollback();
    return active
      ? NextResponse.json({ active }, noStore)
      : NextResponse.json({ error: 'No previous version' }, { status: 409 });
  }
  const config = getAiConfig();
  if (parsed.data.embed && !config.OPENAI_API_KEY)
    return NextResponse.json({ error: 'OPENAI_API_KEY is not set' }, { status: 400 });
  const embedder = parsed.data.embed
    ? openAIEmbedder(config.OPENAI_EMBEDDING_MODEL, config.AI_EMBEDDING_DIMENSIONS)
    : undefined;
  const report = await publishCorpus(await currentCorpus(), mongoKnowledgeStore, embedder);
  return NextResponse.json(report, { status: report.refused ? 422 : 200, ...noStore });
}
