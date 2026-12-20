import { randomUUID } from 'node:crypto';
import { NextRequest, NextResponse } from 'next/server';
import { aiAgentGraph, aiChatEnabled, getAiConfig } from '@/lib/ai/config';
import { runAgent } from '@/lib/ai/agent/graph';
import { liveToolDeps } from '@/lib/ai/mcp/tools';
import { reserveQuery } from '@/lib/ai/budget';
import { aiDeps as deps } from '@/lib/ai/deps';
import { ground, runChat } from '@/lib/ai/chat';
import { evidence, hybridSearch } from '@/lib/ai/knowledge/search';
import { clarifyText, personalFacts, personalLabel, planPersonal } from '@/lib/ai/personal';
import { redactNumbers } from '@/lib/ai/redact';
import { startTrace } from '@/lib/ai/trace';
import { isSupportQuestion } from '@/lib/ai/support';
import { isLivestockCare } from '@/lib/ai/livestock';
import {
  DuplicateRequest,
  buildMemoryContext,
  newConversationTitle,
  profileSuggestion,
  type MemoryContext,
  type Turn,
} from '@/lib/ai/memory';
import { aiAccess } from '@/lib/ai/gate';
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
  const auth = await aiAccess(req);
  if (!auth.ok) return auth.response;
  const end = startTrace('chat', auth.user.id);
  const parsed = chatRequestSchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    end('refused', { reason: 'input', status: 400 });
    return NextResponse.json({ error: 'Check the question and town.' }, { status: 400 });
  }
  // Account, Aadhaar and phone numbers never reach matching, the model or storage.
  const input = { ...parsed.data, question: redactNumbers(parsed.data.question) };
  const t = translator(input.language);
  const config = getAiConfig();
  const owner = auth.user.id;
  const requestId = input.requestId ?? randomUUID();

  // Memory: only the caller's own conversation and profile (AC-39, AC-43).
  let memory: MemoryContext = buildMemoryContext([], null);
  let conversationId = input.conversationId;
  try {
    if (conversationId) {
      if (!(await deps.memory.getConversation(owner, conversationId))) {
        end('refused', { reason: 'conversation', status: 404 });
        return NextResponse.json({ error: 'Conversation not found' }, { status: 404 });
      }
      if (await deps.memory.hasRequest(owner, conversationId, requestId)) {
        end('refused', { reason: 'duplicate', status: 409 });
        return NextResponse.json({ error: 'Already answered' }, { status: 409 });
      }
    }
    const [turns, profile] = await Promise.all([
      conversationId ? deps.memory.recentTurns(owner, conversationId, 20) : Promise.resolve([]),
      deps.memory.getProfile(owner),
    ]);
    memory = buildMemoryContext(turns, profile);
    conversationId ??= (await deps.memory.createConversation(owner, input.language, newConversationTitle(input.question))).id;
  } catch {
    // Continuing a conversation needs its history; a new one can go ahead without being stored.
    if (input.conversationId) {
      end('failed', { reason: 'memory', status: 503 });
      return NextResponse.json({ error: t('AI service unavailable.', 'AI सेवा उपलब्ध नहीं।', 'AI ਸੇਵਾ ਉਪਲਬਧ ਨਹੀਂ।') }, { status: 503 });
    }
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
  // A farmer who switched off the profile gets no suggestions to fill it either (AC-63).
  const suggestion = memory.optedOut ? undefined : profileSuggestion(input.question, memory.profile);
  // Questions about the farmer's own farm (EP-20): confirmed profile + calendar + dated forecast.
  const plan = isSupportQuestion(input.question) || isLivestockCare(input.question) ? undefined : planPersonal(input.question, memory.profile);
  const personal: ChatEvent | undefined = plan && {
    type: 'personal',
    label: personalLabel(plan, input.language),
    missing: plan.missing,
    blocking: plan.blocking,
  };
  const withSuggestion = async function* (events: AsyncIterable<ChatEvent>) {
    for await (const e of events) {
      yield e;
      if (e.type !== 'meta') continue;
      if (personal) yield personal;
      if (suggestion) yield { type: 'suggest', ...suggestion } as ChatEvent;
    }
  };

  // Not enough to personalize (no crop or state): ask, and spend nothing (AC-64).
  if (plan?.blocking) {
    const text = clarifyText(plan, input.language);
    const context = { state: plan.state, city: '', market: false };
    end('free', { reason: 'clarify-profile', language: input.language });
    return sse(
      withSuggestion(
        (async function* (): AsyncGenerator<ChatEvent> {
          yield { type: 'meta', label: 'Kisaan AI', href: '/kisaan-ai', matched: false, context, conversationId };
          yield { type: 'delta', text };
          yield { type: 'done', remainingToday: -1 };
        })(),
      ),
      () => remember({ text, ai: false, sources: [] }, context),
    );
  }

  // The knowledge base is optional: if it cannot load, answers come from the site's own matching.
  const corpus = await deps.corpus().catch(() => undefined);
  const [found, extraFacts] = await Promise.all([
    ground(input, corpus, memory, deps.listings, deps.rentals, { owner, source: deps.ownListings }),
    plan ? personalFacts(plan, input.language) : Promise.resolve([]),
  ]);
  // A personal question the site's matching missed is answered from the farm's own facts.
  const grounding =
    !found.reply.matched && extraFacts.length
      ? { reply: extraFacts[0], context: { ...found.context, state: plan?.state || found.context.state } }
      : found;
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
    end('free', { reason: 'guide', intent: grounding.context.intent, language: input.language });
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
    end('failed', { reason: 'budget-store', status: 503 });
    return NextResponse.json({ error: t('AI service unavailable.', 'AI सेवा उपलब्ध नहीं।', 'AI ਸੇਵਾ ਉਪਲਬਧ ਨਹੀਂ।') }, { status: 503 });
  }
  if ('reason' in reservation) {
    end('refused', { reason: reservation.reason, status: 429 });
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
  const provider = deps.provider();
  const search = corpus
    ? async (query: string, spend: (n: number) => void) => {
        const { hits, tokens } = await hybridSearch(corpus, query, deps.vector(), 5, req.signal);
        spend(tokens);
        return evidence(hits);
      }
    : undefined;
  const run = runChat({
    req: input,
    grounding,
    provider,
    maxOutputTokens: config.AI_MAX_OUTPUT_TOKENS,
    remainingToday: held.remainingToday,
    signal: req.signal,
    memory,
    conversationId,
    extraFacts: [...(grounding.more ?? []), ...extraFacts],
    missing: plan?.missing.filter((m) => m !== 'district'),
    // Listings are the whole answer to a shopping question; the knowledge base would only add noise.
    knowledge: search && !['buy', 'rentals', 'support', 'livestock'].includes(grounding.context.intent ?? '') ? search : undefined,
    // The bounded LangGraph workflow, when switched on (AI_AGENT_GRAPH): routing, retrieval with one
    // retry, and registry tools chosen by the model, within the plan's limits.
    agent: aiAgentGraph()
      ? async (found, spend) =>
          (
            await runAgent({
              req: input,
              grounding,
              found,
              personal: !!plan,
              provider,
              knowledge: search && ((q) => search(q, spend)),
              ctx: { user: { id: auth.user.id, isAdmin: auth.user.isAdmin }, language: input.language, now: new Date(), deps: liveToolDeps(), signal: req.signal },
              spend,
            })
          ).facts
      : undefined,
  });
  return sse(withSuggestion(run.events), async () => {
    // A query only counts when the user got (part of) an AI answer.
    if (run.delivered() || run.tokens() > 0) await held.settle(run.tokens());
    else await held.release();
    end(run.delivered() ? 'answered' : 'failed', { intent: grounding.context.intent, language: input.language, tokens: run.tokens() });
    await remember(run.result(), grounding.context);
  });
}
