/** SYNTHETIC TEST FIXTURES: generated audio for the voice checks, not real recordings. */

/** 16 kHz mono 16-bit PCM WAV: a tone at `amplitude` (0 = silence). */
export function wav(seconds: number, amplitude = 4000): string {
  const rate = 16000;
  const samples = Math.round(seconds * rate);
  const b = Buffer.alloc(44 + samples * 2);
  b.write('RIFF', 0, 'latin1');
  b.writeUInt32LE(36 + samples * 2, 4);
  b.write('WAVE', 8, 'latin1');
  b.write('fmt ', 12, 'latin1');
  b.writeUInt32LE(16, 16);
  b.writeUInt16LE(1, 20); // PCM
  b.writeUInt16LE(1, 22); // mono
  b.writeUInt32LE(rate, 24);
  b.writeUInt32LE(rate * 2, 28);
  b.writeUInt16LE(2, 32);
  b.writeUInt16LE(16, 34);
  b.write('data', 36, 'latin1');
  b.writeUInt32LE(samples * 2, 40);
  for (let i = 0; i < samples; i++) b.writeInt16LE(Math.round(amplitude * Math.sin((2 * Math.PI * 220 * i) / rate)), 44 + i * 2);
  return b.toString('base64');
}
/** Starts like a WebM file (EBML header); the rest is filler. */
export const webm = (bytes = 2000) => Buffer.concat([Buffer.from([0x1a, 0x45, 0xdf, 0xa3]), Buffer.alloc(bytes, 7)]).toString('base64');
/** Text bytes sent as if they were an MP3 recording. */
export const fakeMp3 = () => Buffer.from('this is a text file renamed to recording.mp3, not audio').toString('base64');
/** A WebM-looking recording just over 1 MB. */
export const largeWebm = () => webm(1_100_000);
