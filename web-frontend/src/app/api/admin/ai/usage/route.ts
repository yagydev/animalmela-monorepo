import { NextRequest, NextResponse } from 'next/server';
import { keys } from '@/lib/ai/budget';
import { aiAgentGraph, aiChatEnabled, aiMcpEnabled, aiOpenToAll, aiPhotoEnabled, aiVoiceEnabled, getAiConfig } from '@/lib/ai/config';
import { aiDeps as deps } from '@/lib/ai/deps';
import { requireAdmin } from '@/lib/auth/guard';
import { indiaDay } from '@/lib/mandi';

export const dynamic = 'force-dynamic';

/**
 * GET /api/admin/ai/usage — admins only. Which AI switches are on, the limits in force, and the
 * site's AI queries and tokens for the last 7 India days (plan EP-23, runbook "observe cost").
 * Totals only: no user, question or answer. Never shows keys or model credentials.
 */
export async function GET(req: NextRequest) {
  const auth = await requireAdmin(req);
  if (!auth.ok) return auth.response;
  const c = getAiConfig();
  const now = Date.now();
  let days: { day: string; queries: number; tokens: number }[] | null = null;
  try {
    days = await Promise.all(
      Array.from({ length: 7 }, async (_, i) => {
        const day = indiaDay(now - i * 864e5);
        const used = await deps.store.get(keys('', day).site);
        return { day, queries: used.count, tokens: used.tokens };
      }),
    );
  } catch {
    days = null;
  }
  return NextResponse.json(
    {
      switches: {
        chat: aiChatEnabled(),
        openToAll: aiOpenToAll(),
        mcp: aiMcpEnabled(),
        agentGraph: aiAgentGraph(),
        photo: aiPhotoEnabled(),
        voice: aiVoiceEnabled(),
        vectorSearch: c.AI_VECTOR_SEARCH === 'true',
        apiKeySet: Boolean(c.OPENAI_API_KEY),
        trace: process.env.AI_TRACE !== 'false',
      },
      limits: {
        perUserQueriesPerDay: c.AI_DAILY_QUERY_LIMIT,
        siteQueriesPerDay: c.AI_GLOBAL_DAILY_QUERY_LIMIT,
        siteTokensPerDay: c.AI_GLOBAL_DAILY_TOKEN_BUDGET,
        maxOutputTokens: c.AI_MAX_OUTPUT_TOKENS,
      },
      models: { chat: c.OPENAI_MODEL, transcribe: c.OPENAI_TRANSCRIBE_MODEL, speech: c.OPENAI_TTS_MODEL, embedding: c.OPENAI_EMBEDDING_MODEL },
      days,
    },
    { headers: { 'Cache-Control': 'private, no-store' } },
  );
}
