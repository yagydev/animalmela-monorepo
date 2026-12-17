import { randomUUID } from 'node:crypto';
import { NextRequest, NextResponse } from 'next/server';
import { aiChatEnabled, getAiConfig } from '@/lib/ai/config';
import { reserveQuery } from '@/lib/ai/budget';
import { aiDeps as deps } from '@/lib/ai/deps';
import { ground, runChat } from '@/lib/ai/chat';
import { evidence, hybridSearch } from '@/lib/ai/knowledge/search';
import {
  DuplicateRequest,
  buildMemoryContext,
  newConversationTitle,
  profileSuggestion,
  type MemoryContext,
  type Turn,
} from '@/lib/ai/memory';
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
 * Order of checks: feature flag → rate limit → sign-in → input → own conversation → grounding (free)
 * → daily budget → model. Each finished turn is stored in the caller's conversation.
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
  const owner = auth.user.id;
  const requestId = input.requestId ?? randomUUID();

  // Memory: only the caller's own conversation and profile (AC-39, AC-43).
  let memory: MemoryContext = buildMemoryContext([], null);
  let conversationId = input.conversationId;
  try {
    if (conversationId) {
      if (!(await deps.memory.getConversation(owner, conversationId)))
        return NextResponse.json({ error: 'Conversation not found' }, { status: 404 });
      if (await deps.memory.hasRequest(owner, conversationId, requestId))
        return NextResponse.json({ error: 'Already answered' }, { status: 409 });
    }
    const [turns, profile] = await Promise.all([
      conversationId ? deps.memory.recentTurns(owner, conversationId, 20) : Promise.resolve([]),
      deps.memory.getProfile(owner),
    ]);
    memory = buildMemoryContext(turns, profile);
    conversationId ??= (await deps.memory.createConversation(owner, input.language, newConversationTitle(input.question))).id;
  } catch {
    // Continuing a conversation needs its history; a new one can go ahead without being stored.
    if (input.conversationId) return NextResponse.json({ error: t('AI service unavailable.', 'AI सेवा उपलब्ध नहीं।', 'AI ਸੇਵਾ ਉਪਲਬਧ ਨਹੀਂ।') }, { status: 503 });
    conversationId = undefined;
  }
  const remember = async (answer: { text: string; ai: boolean; sources: Turn['sources'] } | undefined, context: Turn['context']) => {
    if (!conversationId || !answer) return;
    try {
      await deps.memory.appendTurn(owner, conversationId, { requestId, question: input.question, answer: answer.text, ai: answer.ai, sources: answer.sources, context, createdAt: new Date() });
    } catch (e) {
      if (!(e instanceof DuplicateRequest)) throw e;
    }
  };
  const suggestion = profileSuggestion(input.question, memory.profile);
  const withSuggestion = async function* (events: AsyncIterable<ChatEvent>) {
    for await (const e of events) {
      yield e;
      if (e.type === 'meta' && suggestion) yield { type: 'suggest', ...suggestion } as ChatEvent;
    }
  };

  // The knowledge base is optional: if it cannot load, answers come from the site's own matching.
  const corpus = await deps.corpus().catch(() => undefined);
  const grounding = await ground(input, corpus, memory);
  const meta: ChatEvent = {
    type: 'meta',
    label: grounding.reply.label,
    href: grounding.reply.href,
    source: grounding.reply.source,
    checked: grounding.reply.checked,
    matched: grounding.reply.matched,
    context: grounding.context,
    conversationId,
  };

  // Nothing checked to rewrite: give the normal guide reply and spend nothing.
  if (!grounding.reply.matched) {
    return sse(
      withSuggestion(
        (async function* (): AsyncGenerator<ChatEvent> {
          yield meta;
          yield { type: 'delta', text: grounding.reply.text };
          yield { type: 'done', remainingToday: -1 };
        })(),
      ),
      () => remember({ text: grounding.reply.text, ai: false, sources: [] }, grounding.context),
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
    memory,
    conversationId,
    knowledge: corpus
      ? async (query, spend) => {
          const { hits, tokens } = await hybridSearch(corpus, query, deps.vector(), 5, req.signal);
          spend(tokens);
          return evidence(hits);
        }
      : undefined,
  });
  return sse(withSuggestion(run.events), async () => {
    // A query only counts when the user got (part of) an AI answer.
    if (run.delivered() || run.tokens() > 0) await held.settle(run.tokens());
    else await held.release();
    await remember(run.result(), grounding.context);
  });
}
