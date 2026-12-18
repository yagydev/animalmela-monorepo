import { NextRequest, NextResponse } from 'next/server';
import { traced, type TraceNote } from '@/lib/ai/trace';
import { z } from 'zod';
import { reserveQuery } from '@/lib/ai/budget';
import { aiVoiceEnabled, getAiConfig } from '@/lib/ai/config';
import { aiDeps as deps } from '@/lib/ai/deps';
import { requireUser } from '@/lib/auth/guard';
import { translator } from '@/lib/kisaan/language';
import { checkRateLimit } from '@/lib/rateLimit';
import { languageSchema } from '@/modules/ai/contracts';

export const dynamic = 'force-dynamic';

const VOICES = ['coral', 'sage', 'alloy'] as const;
/**
 * Only a reference to an answer the caller already received: their conversation and the question's
 * requestId. Text cannot be sent in, so nothing unchecked is ever spoken (AC-06, EV-029).
 */
const speakSchema = z
  .object({
    conversationId: z.string().uuid(),
    requestId: z.string().uuid(),
    voice: z.enum(VOICES).default('coral'),
    language: languageSchema.default('en'),
  })
  .strict();

const MAX_SPOKEN = 1500;
const headers = { 'Cache-Control': 'private, no-store' };

/**
 * POST /api/ai/speak — the caller's own stored answer read aloud (MP3). On any failure the written
 * answer stays as it is and the reply says playback is unavailable (AC-04).
 */
export const POST = traced('speak', async (note: TraceNote, req: NextRequest) => {
  if (!aiVoiceEnabled()) return NextResponse.json({ error: 'Not found' }, { status: 404 });
  const limited = checkRateLimit(req, { prefix: 'ai-voice', limit: 10, windowMs: 60000 });
  if (limited) return limited;
  const auth = await requireUser(req);
  if (!auth.ok) return auth.response;
  note.user = auth.user.id;
  const parsed = speakSchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: 'Choose one of your answers to play.' }, { status: 400, headers });
  const { conversationId, requestId, voice, language } = parsed.data;
  const t = translator(language);
  const unavailable = (status = 503) =>
    NextResponse.json(
      {
        error: t(
          'Spoken answer is not available right now. The written answer is unchanged.',
          'बोलकर सुनाना अभी उपलब्ध नहीं। लिखा हुआ जवाब वैसा ही है।',
          'ਬੋਲ ਕੇ ਸੁਣਾਉਣਾ ਹੁਣ ਉਪਲਬਧ ਨਹੀਂ। ਲਿਖਿਆ ਜਵਾਬ ਉਵੇਂ ਹੀ ਹੈ।',
        ),
      },
      { status, headers },
    );
  let answer: string | undefined;
  try {
    // Another user's conversation, or an answer that was never stored, is not found (EV-028).
    if (!(await deps.memory.getConversation(auth.user.id, conversationId)))
      return NextResponse.json({ error: 'Answer not found' }, { status: 404, headers });
    const turns = await deps.memory.recentTurns(auth.user.id, conversationId, 20);
    answer = turns.find((turn) => turn.requestId === requestId)?.answer;
  } catch {
    return unavailable();
  }
  if (!answer) return NextResponse.json({ error: 'Answer not found' }, { status: 404, headers });
  const provider = deps.provider();
  if (!provider.speak) return unavailable();
  let held;
  try {
    held = await reserveQuery(deps.store, auth.user.id, getAiConfig());
  } catch {
    return unavailable();
  }
  if ('reason' in held) return unavailable(429);
  try {
    const text = answer.replace(/https?:\/\/\S+/g, '').slice(0, MAX_SPOKEN);
    const result = await provider.speak({ text, language, voice, signal: req.signal });
    await held.settle(result.tokens);
    note.tokens = result.tokens;
    return new Response(new Uint8Array(result.audio), { headers: { ...headers, 'Content-Type': 'audio/mpeg' } });
  } catch {
    await held.release().catch(() => {});
    note.reason = 'provider';
    return unavailable();
  }
});
