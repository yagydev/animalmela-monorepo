/**
 * Voice recordings are checked on the server before any paid call (plan AC-05): one recording, at most
 * 30 seconds and 1 MB, in a format browsers record (WebM, Ogg, MP4/M4A, MP3, WAV) whose bytes really
 * are that format. WAV durations are read from the file itself and silent WAVs are refused (EV-020);
 * for compressed formats the length the browser reports is checked, and silence shows up as an empty
 * transcript. Recordings are never stored or logged (AC-07).
 */

export const MAX_AUDIO_BYTES = 1_000_000;
export const MAX_AUDIO_SECONDS = 30;
export const AUDIO_TYPES = ['audio/webm', 'audio/ogg', 'audio/mp4', 'audio/mpeg', 'audio/wav'] as const;
export type AudioType = (typeof AUDIO_TYPES)[number];
export type CheckedAudio =
  | { ok: true; bytes: Buffer; seconds: number; silent: boolean }
  | { ok: false; problem: 'format' | 'size' | 'duration' | 'corrupt' };

const ascii = (b: Buffer, from: number, to: number) => b.toString('latin1', from, to);
const BASE64 = /^[A-Za-z0-9+/]+={0,2}$/;

function formatOf(b: Buffer): AudioType | undefined {
  if (b.length < 12) return undefined;
  if (b[0] === 0x1a && b[1] === 0x45 && b[2] === 0xdf && b[3] === 0xa3) return 'audio/webm';
  if (ascii(b, 0, 4) === 'OggS') return 'audio/ogg';
  if (ascii(b, 0, 4) === 'RIFF' && ascii(b, 8, 12) === 'WAVE') return 'audio/wav';
  if (ascii(b, 4, 8) === 'ftyp') return 'audio/mp4';
  if (ascii(b, 0, 3) === 'ID3' || (b[0] === 0xff && (b[1] & 0xe0) === 0xe0)) return 'audio/mpeg';
  return undefined;
}

/** PCM WAV: duration from the header, and whether the samples are (near) silent. */
function wavInfo(b: Buffer): { seconds: number; silent: boolean } | undefined {
  let pos = 12;
  let byteRate = 0,
    bits = 0,
    format = 0;
  while (pos + 8 <= b.length) {
    const id = ascii(b, pos, pos + 4);
    const size = b.readUInt32LE(pos + 4);
    const body = pos + 8;
    if (id === 'fmt ' && body + 16 <= b.length) {
      format = b.readUInt16LE(body);
      byteRate = b.readUInt32LE(body + 8);
      bits = b.readUInt16LE(body + 14);
    } else if (id === 'data') {
      if (!byteRate) return undefined;
      const end = Math.min(b.length, body + size);
      const seconds = size / byteRate;
      let silent = false;
      if (format === 1 && bits === 16 && end - body >= 2) {
        let sum = 0,
          n = 0;
        for (let i = body; i + 1 < end; i += 2) {
          const v = b.readInt16LE(i);
          sum += v * v;
          n++;
        }
        silent = Math.sqrt(sum / n) < SILENCE_RMS;
      }
      return { seconds, silent };
    }
    pos = body + size + (size % 2);
  }
  return undefined;
}

/** Root-mean-square level (16-bit samples) below which a recording is treated as silence. */
export const SILENCE_RMS = 60;

export function checkAudio(base64: string, mime: AudioType, reportedMs: number): CheckedAudio {
  if (base64.length > Math.ceil((MAX_AUDIO_BYTES * 4) / 3) + 4) return { ok: false, problem: 'size' };
  if (!BASE64.test(base64)) return { ok: false, problem: 'corrupt' };
  const bytes = Buffer.from(base64, 'base64');
  if (bytes.length > MAX_AUDIO_BYTES) return { ok: false, problem: 'size' };
  if (formatOf(bytes) !== mime) return { ok: false, problem: 'format' };
  if (reportedMs > MAX_AUDIO_SECONDS * 1000) return { ok: false, problem: 'duration' };
  if (mime === 'audio/wav') {
    const info = wavInfo(bytes);
    if (!info) return { ok: false, problem: 'corrupt' };
    if (info.seconds > MAX_AUDIO_SECONDS) return { ok: false, problem: 'duration' };
    return { ok: true, bytes, seconds: info.seconds, silent: info.silent };
  }
  return { ok: true, bytes, seconds: reportedMs / 1000, silent: false };
}

/** A transcript with no words in it: silence, or only sound tags such as "[noise]" or "(music)". */
export const emptyTranscript = (text: string) => !/[\p{L}\p{M}\p{N}]{2,}/u.test(text.replace(/\[[^\]]*\]|\([^)]*\)/g, ' '));
