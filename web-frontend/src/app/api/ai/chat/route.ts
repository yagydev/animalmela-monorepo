import { NextRequest, NextResponse } from 'next/server';
import { aiChatEnabled, getAiConfig } from '@/lib/ai/config';
import { reserveQuery } from '@/lib/ai/budget';
import { aiDeps as deps } from '@/lib/ai/deps';
import { ground, runChat } from '@/lib/ai/chat';
import { evidence, hybridSearch } from '@/lib/ai/knowledge/search';
import { requireUser } from '@/lib/auth/guard';
import { translator } from '@/lib/kisaan/language';
import { checkRateLimit } from '@/lib/rateLimit';
import { chatRequestSchema, type ChatEvent } from '@/modules/ai/contracts';

export const dynamic = 'force-dynamic';

const encoder = new TextEncoder();
const frame = (e: ChatEvent) => encoder.encode(`event: ${e.type}\ndata: ${JSON.stringify(e)}\n\n`);

function sse(events: AsyncIterable<ChatEvent>, after: () => Promise<void>): Response {
  const body = new ReadableStream<Uint8Array>({
    async start(controller) {
      try {
        for await (const e of events) controller.enqueue(frame(e));
      } catch {
        /* client went away */
      } finally {
        await after().catch(() => {});
        try {
          controller.close();
        } catch {
          /* already closed */
        }
      }
    },
  });
  return new Response(body, {
    headers: {
      'Content-Type': 'text/event-stream; charset=utf-8',
      'Cache-Control': 'private, no-store, no-transform',
      'X-Accel-Buffering': 'no',
    },
  });
}

/**
 * POST /api/ai/chat — streamed (SSE) Kisaan AI answer for a signed-in user.
 * Off (404) unless AI_FEATURE_ENABLED=true and OPENAI_API_KEY is set.
 * Order of checks: feature flag → rate limit → sign-in → input → grounding (free) → daily budget → model.
 */
export async function POST(req: NextRequest) {
  if (!aiChatEnabled()) return NextResponse.json({ error: 'Not found' }, { status: 404 });
  const limited = checkRateLimit(req, { prefix: 'ai-chat', limit: 10, windowMs: 60000 });
  if (limited) return limited;
  const auth = await requireUser(req);
  if (!auth.ok) return auth.response;
  const parsed = chatRequestSchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: 'Check the question and town.' }, { status: 400 });
  const input = parsed.data;
  const t = translator(input.language);
  const config = getAiConfig();

  // The knowledge base is optional: if it cannot load, answers come from the site's own matching.
  const corpus = await deps.corpus().catch(() => undefined);
  const grounding = await ground(input, corpus);
  const meta: ChatEvent = {
    type: 'meta',
    label: grounding.reply.label,
    href: grounding.reply.href,
    source: grounding.reply.source,
    checked: grounding.reply.checked,
    matched: grounding.reply.matched,
    context: grounding.context,
  };

  // Nothing checked to rewrite: give the normal guide reply and spend nothing.
  if (!grounding.reply.matched) {
    return sse(
      (async function* () {
        yield meta;
        yield { type: 'delta', text: grounding.reply.text };
        yield { type: 'done', remainingToday: -1 };
      })(),
      async () => {},
    );
  }

  let reservation;
  try {
    reservation = await reserveQuery(deps.store, auth.user.id, config);
  } catch {
    return NextResponse.json({ error: t('AI service unavailable.', 'AI सेवा उपलब्ध नहीं।', 'AI ਸੇਵਾ ਉਪਲਬਧ ਨਹੀਂ।') }, { status: 503 });
  }
  if ('reason' in reservation) {
    const message =
      reservation.reason === 'user-limit'
        ? t(
            'You have used today’s AI answers. Guide answers still work, and AI answers return tomorrow.',
            'आज के AI जवाब पूरे हो गए। गाइड वाले जवाब अब भी मिलेंगे; AI जवाब कल फिर मिलेंगे।',
            'ਅੱਜ ਦੇ AI ਜਵਾਬ ਪੂਰੇ ਹੋ ਗਏ। ਗਾਈਡ ਵਾਲੇ ਜਵਾਬ ਹੁਣ ਵੀ ਮਿਲਣਗੇ; AI ਜਵਾਬ ਕੱਲ੍ਹ ਫਿਰ ਮਿਲਣਗੇ।',
          )
        : t(
            'AI answers are busy today. Guide answers still work.',
            'आज AI जवाब व्यस्त हैं। गाइड वाले जवाब अब भी मिलेंगे।',
            'ਅੱਜ AI ਜਵਾਬ ਰੁੱਝੇ ਹਨ। ਗਾਈਡ ਵਾਲੇ ਜਵਾਬ ਹੁਣ ਵੀ ਮਿਲਣਗੇ।',
          );
    return NextResponse.json({ error: message, reason: reservation.reason }, { status: 429 });
  }

  const held = reservation;
  const run = runChat({
    req: input,
    grounding,
    provider: deps.provider(),
    maxOutputTokens: config.AI_MAX_OUTPUT_TOKENS,
    remainingToday: held.remainingToday,
    signal: req.signal,
    knowledge: corpus
      ? async (query, spend) => {
          const { hits, tokens } = await hybridSearch(corpus, query, deps.vector(), 5, req.signal);
          spend(tokens);
          return evidence(hits);
        }
      : undefined,
  });
  return sse(run.events, async () => {
    // A query only counts when the user got (part of) an AI answer.
    if (run.delivered() || run.tokens() > 0) await held.settle(run.tokens());
    else await held.release();
  });
}
