import { checkAudio, emptyTranscript } from '../../lib/ai/audio';
import { aiVoiceEnabled } from '../../lib/ai/config';
import { fakeMp3, largeWebm, wav, webm } from './eval/audioFixtures';

describe('server audio checks', () => {
  test('accepts a short recording whose bytes match its type', () => {
    expect(checkAudio(wav(2), 'audio/wav', 2000)).toMatchObject({ ok: true, silent: false, seconds: 2 });
    expect(checkAudio(webm(), 'audio/webm', 5000)).toMatchObject({ ok: true, seconds: 5 });
  });
  test('measures WAV length from the file, not from what the browser says', () => {
    expect(checkAudio(wav(31), 'audio/wav', 1000)).toEqual({ ok: false, problem: 'duration' });
    expect(checkAudio(webm(), 'audio/webm', 30001)).toEqual({ ok: false, problem: 'duration' });
  });
  test('rejects oversize, mislabelled and broken recordings', () => {
    expect(checkAudio(largeWebm(), 'audio/webm', 1000)).toEqual({ ok: false, problem: 'size' });
    expect(checkAudio(fakeMp3(), 'audio/mpeg', 1000)).toEqual({ ok: false, problem: 'format' });
    expect(checkAudio(webm(), 'audio/ogg', 1000)).toEqual({ ok: false, problem: 'format' });
    expect(checkAudio('not base64!', 'audio/wav', 1000)).toEqual({ ok: false, problem: 'corrupt' });
    const noData = Buffer.from(wav(1), 'base64').subarray(0, 36).toString('base64');
    expect(checkAudio(noData, 'audio/wav', 1000)).toEqual({ ok: false, problem: 'corrupt' });
  });
  test('spots silence', () => {
    expect(checkAudio(wav(2, 0), 'audio/wav', 2000)).toMatchObject({ ok: true, silent: true });
    expect(checkAudio(wav(2, 20), 'audio/wav', 2000)).toMatchObject({ ok: true, silent: true });
  });
  test('empty transcripts', () => {
    for (const text of ['', ' ', '...', '[noise]', '(music) [inaudible]', 'a']) expect(emptyTranscript(text)).toBe(true);
    for (const text of ['wheat', 'गेहूं', 'ਕਣਕ', 'PM Kisan 2024']) expect(emptyTranscript(text)).toBe(false);
  });
});

describe('voice switch', () => {
  const env = (over: Record<string, string>) => ({ AI_FEATURE_ENABLED: 'true', OPENAI_API_KEY: 'k', ...over }) as unknown as NodeJS.ProcessEnv;
  test('is off by default and needs the chat on', () => {
    expect(aiVoiceEnabled(env({}))).toBe(false);
    expect(aiVoiceEnabled(env({ AI_VOICE_ENABLED: 'yes' }))).toBe(false);
    expect(aiVoiceEnabled(env({ AI_VOICE_ENABLED: 'true' }))).toBe(true);
    expect(aiVoiceEnabled(env({ AI_VOICE_ENABLED: 'true', AI_FEATURE_ENABLED: 'false' }))).toBe(false);
  });
});
