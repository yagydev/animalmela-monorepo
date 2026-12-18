import { NextRequest, NextResponse } from 'next/server';
import { traced, type TraceNote } from '@/lib/ai/trace';
import { z } from 'zod';
import { AUDIO_TYPES, MAX_AUDIO_BYTES, checkAudio, emptyTranscript } from '@/lib/ai/audio';
import { reserveQuery } from '@/lib/ai/budget';
import { aiVoiceEnabled, getAiConfig } from '@/lib/ai/config';
import { aiDeps as deps } from '@/lib/ai/deps';
import { redactNumbers } from '@/lib/ai/redact';
import { requireUser } from '@/lib/auth/guard';
import { translator } from '@/lib/kisaan/language';
import { checkRateLimit } from '@/lib/rateLimit';
import { languageSchema } from '@/modules/ai/contracts';

export const dynamic = 'force-dynamic';

const transcribeSchema = z
  .object({
    audio: z.string().min(1),
    mime: z.enum(AUDIO_TYPES),
    /** Length the browser recorded, in milliseconds. */
    durationMs: z.number().int().min(0).max(3_600_000),
    /** The farmer agreed that this recording is sent to the AI service to be written out (AC-03). */
    consent: z.boolean(),
    language: languageSchema.default('en'),
  })
  .strict();

const headers = { 'Cache-Control': 'private, no-store' };

/**
 * POST /api/ai/transcribe — speech to text for one short recording (plan EP-07, AC-03, AC-05).
 * Returns the transcript for the farmer to check and edit; nothing is asked until they send it.
 * The recording is not stored or logged.
 */
export const POST = traced('transcribe', async (note: TraceNote, req: NextRequest) => {
  if (!aiVoiceEnabled()) return NextResponse.json({ error: 'Not found' }, { status: 404 });
  const limited = checkRateLimit(req, { prefix: 'ai-voice', limit: 10, windowMs: 60000 });
  if (limited) return limited;
  const auth = await requireUser(req);
  if (!auth.ok) return auth.response;
  note.user = auth.user.id;
  if (Number(req.headers.get('content-length')) > MAX_AUDIO_BYTES * 1.4 + 2000)
    return NextResponse.json({ error: 'Recording too large.' }, { status: 413, headers });
  const parsed = transcribeSchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: 'Send one short recording.' }, { status: 400, headers });
  const input = parsed.data;
  const t = translator(input.language);
  if (!input.consent)
    return NextResponse.json(
      { error: t('Allow voice processing to use the microphone.', 'आवाज़ से पूछने के लिए अनुमति दें।', 'ਆਵਾਜ਼ ਨਾਲ ਪੁੱਛਣ ਲਈ ਸਹਿਮਤੀ ਦਿਓ।') },
      { status: 400, headers },
    );
  const audio = checkAudio(input.audio, input.mime, input.durationMs);
  if (!audio.ok) {
    const message =
      audio.problem === 'duration'
        ? t('Keep the recording under 30 seconds.', 'रिकॉर्डिंग 30 सेकंड से छोटी रखें।', 'ਰਿਕਾਰਡਿੰਗ 30 ਸਕਿੰਟ ਤੋਂ ਛੋਟੀ ਰੱਖੋ।')
        : audio.problem === 'size'
          ? t('Recording too large. Keep it under 30 seconds.', 'रिकॉर्डिंग बहुत बड़ी है। 30 सेकंड से छोटी रखें।', 'ਰਿਕਾਰਡਿੰਗ ਬਹੁਤ ਵੱਡੀ ਹੈ। 30 ਸਕਿੰਟ ਤੋਂ ਛੋਟੀ ਰੱਖੋ।')
          : t('This recording could not be used. Record again.', 'यह रिकॉर्डिंग इस्तेमाल नहीं हो सकी। फिर से रिकॉर्ड करें।', 'ਇਹ ਰਿਕਾਰਡਿੰਗ ਵਰਤੀ ਨਹੀਂ ਜਾ ਸਕੀ। ਮੁੜ ਰਿਕਾਰਡ ਕਰੋ।');
    note.reason = audio.problem;
    return NextResponse.json({ error: message, problem: audio.problem }, { status: audio.problem === 'size' ? 413 : 400, headers });
  }
  const again = t(
    'I could not hear a question. Speak close to the phone, or type your question.',
    'कोई सवाल सुनाई नहीं दिया। फोन के पास बोलें, या सवाल लिखें।',
    'ਕੋਈ ਸਵਾਲ ਸੁਣਾਈ ਨਹੀਂ ਦਿੱਤਾ। ਫ਼ੋਨ ਦੇ ਨੇੜੇ ਬੋਲੋ, ਜਾਂ ਸਵਾਲ ਲਿਖੋ।',
  );
  // A silent recording is refused free (EV-020).
  if (audio.silent) note.reason = 'silent';
  if (audio.silent) return NextResponse.json({ transcript: '', retry: true, message: again }, { headers });

  const provider = deps.provider();
  if (!provider.transcribe)
    return NextResponse.json({ error: t('Voice input is not available. Type your question.', 'आवाज़ से पूछना अभी उपलब्ध नहीं। सवाल लिखें।', 'ਆਵਾਜ਼ ਨਾਲ ਪੁੱਛਣਾ ਹੁਣ ਉਪਲਬਧ ਨਹੀਂ। ਸਵਾਲ ਲਿਖੋ।') }, { status: 503, headers });
  let held;
  try {
    held = await reserveQuery(deps.store, auth.user.id, getAiConfig());
  } catch {
    return NextResponse.json({ error: t('AI service unavailable.', 'AI सेवा उपलब्ध नहीं।', 'AI ਸੇਵਾ ਉਪਲਬਧ ਨਹੀਂ।') }, { status: 503, headers });
  }
  if ('reason' in held)
    return NextResponse.json(
      { error: t('You have used today’s AI answers. Type your question instead.', 'आज के AI जवाब पूरे हो गए। सवाल लिखकर पूछें।', 'ਅੱਜ ਦੇ AI ਜਵਾਬ ਪੂਰੇ ਹੋ ਗਏ। ਸਵਾਲ ਲਿਖ ਕੇ ਪੁੱਛੋ।'), reason: held.reason },
      { status: 429, headers },
    );
  try {
    const result = await provider.transcribe({ audio: audio.bytes, mime: input.mime, language: input.language, signal: req.signal });
    await held.settle(result.tokens);
    note.tokens = result.tokens;
    if (emptyTranscript(result.text)) note.reason = 'empty-transcript';
    if (emptyTranscript(result.text)) return NextResponse.json({ transcript: '', retry: true, message: again }, { headers });
    return NextResponse.json(
      {
        // Account and Aadhaar numbers never go further (same rule as typed questions).
        transcript: redactNumbers(result.text.trim()).slice(0, 500),
        retry: false,
        message: t(
          'Check the words, especially place and crop names, then send.',
          'शब्द जाँच लें, ख़ासकर जगह और फसल के नाम, फिर भेजें।',
          'ਸ਼ਬਦ ਜਾਂਚ ਲਵੋ, ਖ਼ਾਸ ਕਰਕੇ ਥਾਂ ਅਤੇ ਫ਼ਸਲ ਦੇ ਨਾਮ, ਫਿਰ ਭੇਜੋ।',
        ),
      },
      { headers },
    );
  } catch {
    await held.release().catch(() => {});
    note.reason = 'provider';
    return NextResponse.json({ error: t('Voice input is not available right now. Type your question.', 'आवाज़ से पूछना अभी उपलब्ध नहीं। सवाल लिखें।', 'ਆਵਾਜ਼ ਨਾਲ ਪੁੱਛਣਾ ਹੁਣ ਉਪਲਬਧ ਨਹੀਂ। ਸਵਾਲ ਲਿਖੋ।') }, { status: 503, headers });
  }
});
