import { randomUUID } from 'node:crypto';
import { NextRequest, NextResponse } from 'next/server';
import { traced, type TraceNote } from '@/lib/ai/trace';
import { z } from 'zod';
import { aiPhotoEnabled, getAiConfig } from '@/lib/ai/config';
import { reserveQuery } from '@/lib/ai/budget';
import { aiDeps as deps } from '@/lib/ai/deps';
import { checkPhoto, MAX_PHOTO_BYTES } from '@/lib/ai/image';
import { DuplicateRequest, newConversationTitle } from '@/lib/ai/memory';
import {
  FINDING_JSON_SCHEMA,
  PHOTO_SYSTEM,
  parseFinding,
  photoAnswer,
  photoUnavailable,
  photoUserText,
  retakeAnswer,
  type PhotoAnswer,
} from '@/lib/ai/photo';
import { redactNumbers } from '@/lib/ai/redact';
import { requireUser } from '@/lib/auth/guard';
import { translator } from '@/lib/kisaan/language';
import { checkRateLimit } from '@/lib/rateLimit';
import { languageSchema } from '@/modules/ai/contracts';

export const dynamic = 'force-dynamic';

/** One photo per request; anything else (a second image, an image id or URL) is refused (EV-190, EV-229). */
const photoRequestSchema = z
  .object({
    image: z.string().min(1),
    mime: z.enum(['image/jpeg', 'image/png']),
    /** The farmer agreed that this photo is sent to the AI service for this check only (AC-61). */
    consent: z.boolean(),
    question: z.string().trim().max(300).default(''),
    language: languageSchema.default('en'),
    conversationId: z.string().uuid().optional(),
    requestId: z.string().uuid().optional(),
  })
  .strict();

const headers = { 'Cache-Control': 'private, no-store' };

/**
 * POST /api/ai/photo — crop photo check for a signed-in user (plan EP-19).
 * Order: feature flag → rate limit → sign-in → one valid photo with consent → own conversation →
 * server-side quality check (free) → daily budget → one vision call → answer written here.
 * The photo is never stored or logged: only the farmer's note and the answer are kept in the chat.
 */
export const POST = traced('photo', async (note: TraceNote, req: NextRequest) => {
  if (!aiPhotoEnabled()) return NextResponse.json({ error: 'Not found' }, { status: 404 });
  const limited = checkRateLimit(req, { prefix: 'ai-photo', limit: 5, windowMs: 60000 });
  if (limited) return limited;
  const auth = await requireUser(req);
  if (!auth.ok) return auth.response;
  note.user = auth.user.id;
  if (Number(req.headers.get('content-length')) > MAX_PHOTO_BYTES * 1.4 + 4000)
    return NextResponse.json({ error: 'Photo too large. Choose one photo under 1 MB.' }, { status: 413, headers });
  const parsed = photoRequestSchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success)
    return NextResponse.json({ error: 'Send one JPEG or PNG photo with a short note.' }, { status: 400, headers });
  const input = { ...parsed.data, question: redactNumbers(parsed.data.question) };
  const t = translator(input.language);
  if (!input.consent)
    return NextResponse.json(
      { error: t('Allow photo processing to check a photo.', 'फोटो जाँच के लिए अनुमति दें।', 'ਫੋਟੋ ਜਾਂਚ ਲਈ ਸਹਿਮਤੀ ਦਿਓ।') },
      { status: 400, headers },
    );
  const owner = auth.user.id;
  const requestId = input.requestId ?? randomUUID();
  let conversationId = input.conversationId;
  let repeated = false;
  try {
    if (conversationId) {
      if (!(await deps.memory.getConversation(owner, conversationId)))
        return NextResponse.json({ error: 'Conversation not found' }, { status: 404, headers });
      if (await deps.memory.hasRequest(owner, conversationId, requestId))
        return NextResponse.json({ error: 'Already answered' }, { status: 409, headers });
      const recent = await deps.memory.recentTurns(owner, conversationId, 3);
      repeated = recent.some((turn) => turn.context.intent === 'photo-retake');
    }
  } catch {
    return NextResponse.json({ error: t('AI service unavailable.', 'AI सेवा उपलब्ध नहीं।', 'AI ਸੇਵਾ ਉਪਲਬਧ ਨਹੀਂ।') }, { status: 503, headers });
  }

  const photo = checkPhoto(input.image, input.mime);
  if (!photo.ok) {
    const message =
      photo.problem === 'size'
        ? t('Photo too large. Choose one photo under 1 MB.', 'फोटो बहुत बड़ी है। 1 MB से छोटी एक फोटो चुनें।', 'ਫੋਟੋ ਬਹੁਤ ਵੱਡੀ ਹੈ। 1 MB ਤੋਂ ਛੋਟੀ ਇੱਕ ਫੋਟੋ ਚੁਣੋ।')
        : photo.problem === 'format'
          ? t('Use a JPEG or PNG photo.', 'JPEG या PNG फोटो भेजें।', 'JPEG ਜਾਂ PNG ਫੋਟੋ ਭੇਜੋ।')
          : t('This photo could not be read. Take a new photo.', 'यह फोटो पढ़ी नहीं जा सकी। नई फोटो लें।', 'ਇਹ ਫੋਟੋ ਪੜ੍ਹੀ ਨਹੀਂ ਜਾ ਸਕੀ। ਨਵੀਂ ਫੋਟੋ ਲਵੋ।');
    note.reason = photo.problem;
    return NextResponse.json({ error: message, problem: photo.problem }, { status: photo.problem === 'size' ? 413 : 400, headers });
  }

  const remember = async (answer: PhotoAnswer, ai: boolean) => {
    try {
      conversationId ??= (await deps.memory.createConversation(owner, input.language, newConversationTitle(input.question || 'Crop photo'))).id;
      await deps.memory.appendTurn(owner, conversationId, {
        requestId,
        question: '[' + t('Crop photo', 'फसल की फोटो', 'ਫ਼ਸਲ ਦੀ ਫੋਟੋ') + '] ' + input.question,
        answer: answer.text,
        ai,
        sources: answer.sources.map((s) => ({ label: s.label, href: s.href, source: s.source, checked: s.checked })),
        context: { intent: answer.retake ? 'photo-retake' : 'photo', state: '', city: '', market: false },
        createdAt: new Date(),
      });
    } catch (e) {
      if (!(e instanceof DuplicateRequest)) conversationId = undefined;
    }
  };
  const reply = (answer: PhotoAnswer, remainingToday: number) =>
    NextResponse.json(
      {
        text: answer.text,
        retake: answer.retake,
        urgent: answer.urgent,
        sources: answer.sources.map((s) => ({ label: s.label, href: s.href, source: s.source, checked: s.checked })),
        conversationId,
        remainingToday,
      },
      { headers },
    );

  // Dark, blurred or blank: ask for a retake without a paid call (AC-56).
  if (photo.quality !== 'ok') {
    const answer = retakeAnswer(photo.quality, input.language, repeated);
    note.reason = 'retake-' + photo.quality;
    await remember(answer, false);
    return reply(answer, -1);
  }

  const provider = deps.provider();
  if (!provider.inspectImage)
    return NextResponse.json({ error: photoUnavailable(input.language) }, { status: 503, headers });
  const config = getAiConfig();
  let held;
  try {
    held = await reserveQuery(deps.store, owner, config);
  } catch {
    return NextResponse.json({ error: t('AI service unavailable.', 'AI सेवा उपलब्ध नहीं।', 'AI ਸੇਵਾ ਉਪਲਬਧ ਨਹੀਂ।') }, { status: 503, headers });
  }
  if ('reason' in held)
    return NextResponse.json(
      {
        error: t(
          'You have used today’s AI answers. Photo checks return tomorrow.',
          'आज के AI जवाब पूरे हो गए। फोटो जाँच कल फिर मिलेगी।',
          'ਅੱਜ ਦੇ AI ਜਵਾਬ ਪੂਰੇ ਹੋ ਗਏ। ਫੋਟੋ ਜਾਂਚ ਕੱਲ੍ਹ ਫਿਰ ਮਿਲੇਗੀ।',
        ),
        reason: held.reason,
      },
      { status: 429, headers },
    );

  let tokens = 0;
  try {
    const result = await provider.inspectImage({
      system: PHOTO_SYSTEM,
      user: photoUserText(input.question),
      jpeg: photo.jpeg,
      schema: FINDING_JSON_SCHEMA,
      maxOutputTokens: 200,
      signal: req.signal,
    });
    tokens = result.inputTokens + result.outputTokens;
    const finding = parseFinding(result.json);
    if (!finding) throw Error('Unexpected photo form');
    const corpus = await deps.corpus().catch(() => undefined);
    const answer = photoAnswer(finding, input.question, input.language, corpus, repeated);
    await held.settle(tokens);
    note.tokens = tokens;
    note.reason = answer.retake ? 'model-retake' : undefined;
    await remember(answer, true);
    return reply(answer, held.remainingToday);
  } catch {
    // EV-212: nothing invented; the query is given back unless the provider already charged for it.
    if (tokens > 0) await held.settle(tokens).catch(() => {});
    else await held.release().catch(() => {});
    note.tokens = tokens;
    note.reason = 'provider';
    return NextResponse.json({ error: photoUnavailable(input.language) }, { status: 503, headers });
  }
});
