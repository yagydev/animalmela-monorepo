import { decode, encode } from 'jpeg-js';
import { inflateSync } from 'node:zlib';

/**
 * Crop photo checks done on the server before any paid call (plan AC-55, AC-56, AC-61): one JPEG or
 * PNG, at most 1 MB, whose bytes really are that format and decode cleanly. Obviously dark, blurry or
 * blank photos are sent back for a retake without calling the model. The model gets a fresh JPEG
 * re-encoded from the pixels, at most 1024 px, so camera metadata (location, device) never leaves.
 */

export const MAX_PHOTO_BYTES = 1_000_000;
const MAX_PIXELS = 16_000_000;
const MAX_SIDE = 1024;

export type Pixels = { width: number; height: number; data: Uint8Array }; // RGBA
export type PhotoProblem = 'format' | 'size' | 'corrupt';
export type PhotoQuality = 'ok' | 'dark' | 'blurry' | 'blank';
export type CheckedPhoto =
  | { ok: true; jpeg: string; width: number; height: number; quality: PhotoQuality }
  | { ok: false; problem: PhotoProblem };

const JPEG = [0xff, 0xd8, 0xff];
const PNG = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];
const starts = (b: Buffer, sig: number[]) => b.length >= sig.length && sig.every((v, i) => b[i] === v);
const BASE64 = /^[A-Za-z0-9+/]+={0,2}$/;

/** Decodes one photo; `mime` is what the client says it is, and the bytes must agree. */
export function checkPhoto(base64: string, mime: 'image/jpeg' | 'image/png'): CheckedPhoto {
  if (base64.length > Math.ceil((MAX_PHOTO_BYTES * 4) / 3) + 4) return { ok: false, problem: 'size' };
  if (!BASE64.test(base64)) return { ok: false, problem: 'corrupt' };
  const bytes = Buffer.from(base64, 'base64');
  if (bytes.length > MAX_PHOTO_BYTES) return { ok: false, problem: 'size' };
  const isJpeg = starts(bytes, JPEG);
  const isPng = starts(bytes, PNG);
  if ((mime === 'image/jpeg' && !isJpeg) || (mime === 'image/png' && !isPng)) return { ok: false, problem: 'format' };
  let pixels: Pixels | 'format' | undefined;
  try {
    pixels = isJpeg
      ? (decode(bytes, { useTArray: true, formatAsRGBA: true, maxResolutionInMP: MAX_PIXELS / 1e6, maxMemoryUsageInMB: 192 }) as Pixels)
      : decodePng(bytes);
  } catch {
    pixels = undefined;
  }
  if (pixels === 'format') return { ok: false, problem: 'format' };
  if (!pixels || !pixels.width || !pixels.height || pixels.data.length < pixels.width * pixels.height * 4)
    return { ok: false, problem: 'corrupt' };
  const small = downscale(pixels, MAX_SIDE);
  // Only width, height and pixels go into the new file: jpeg-js would copy a decoded EXIF block back.
  const jpeg = Buffer.from(encode({ width: small.width, height: small.height, data: Buffer.from(small.data) }, 80).data).toString('base64');
  return { ok: true, jpeg, width: small.width, height: small.height, quality: quality(downscale(pixels, 256)) };
}

// ---------- PNG (8-bit grey, RGB, grey+alpha, RGBA; not interlaced) ----------

const CRC_TABLE = Array.from({ length: 256 }, (_, n) => {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c >>> 0;
});
function crc32(buf: Buffer) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) c = CRC_TABLE[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

/** Returns 'format' for valid PNG variants this check does not decode (16-bit, palette, interlaced). */
export function decodePng(bytes: Buffer): Pixels | 'format' {
  let pos = 8;
  let width = 0,
    height = 0,
    depth = 0,
    color = -1,
    interlace = 0,
    ended = false;
  const idat: Buffer[] = [];
  while (pos + 12 <= bytes.length) {
    const length = bytes.readUInt32BE(pos);
    const type = bytes.toString('latin1', pos + 4, pos + 8);
    if (pos + 12 + length > bytes.length) throw Error('truncated');
    const body = bytes.subarray(pos + 8, pos + 8 + length);
    if (crc32(bytes.subarray(pos + 4, pos + 8 + length)) !== bytes.readUInt32BE(pos + 8 + length)) throw Error('crc');
    if (type === 'IHDR') {
      width = body.readUInt32BE(0);
      height = body.readUInt32BE(4);
      depth = body[8];
      color = body[9];
      interlace = body[12];
    } else if (type === 'IDAT') idat.push(body);
    else if (type === 'IEND') {
      ended = true;
      break;
    }
    pos += 12 + length;
  }
  if (!ended || !width || !height || !idat.length) throw Error('incomplete');
  if (width * height > MAX_PIXELS) throw Error('too large');
  const channels = ({ 0: 1, 2: 3, 4: 2, 6: 4 } as Record<number, number>)[color];
  if (depth !== 8 || !channels || interlace) return 'format';
  const raw = inflateSync(Buffer.concat(idat), { maxOutputLength: height * (width * channels + 1) + 1 });
  const stride = width * channels;
  if (raw.length !== height * (stride + 1)) throw Error('size');
  const out = new Uint8Array(width * height * 4);
  let prev = new Uint8Array(stride);
  for (let y = 0; y < height; y++) {
    const filter = raw[y * (stride + 1)];
    const line = new Uint8Array(raw.subarray(y * (stride + 1) + 1, (y + 1) * (stride + 1)));
    for (let i = 0; i < stride; i++) {
      const a = i >= channels ? line[i - channels] : 0;
      const b = prev[i];
      const c = i >= channels ? prev[i - channels] : 0;
      const p = a + b - c;
      const pa = Math.abs(p - a),
        pb = Math.abs(p - b),
        pc = Math.abs(p - c);
      const pred = filter === 0 ? 0 : filter === 1 ? a : filter === 2 ? b : filter === 3 ? (a + b) >> 1 : filter === 4 ? (pa <= pb && pa <= pc ? a : pb <= pc ? b : c) : -1;
      if (pred < 0) throw Error('filter');
      line[i] = (line[i] + pred) & 0xff;
    }
    for (let x = 0; x < width; x++) {
      const o = (y * width + x) * 4,
        s = x * channels;
      const grey = channels <= 2;
      out[o] = line[s];
      out[o + 1] = grey ? line[s] : line[s + 1];
      out[o + 2] = grey ? line[s] : line[s + 2];
      out[o + 3] = channels === 4 ? line[s + 3] : channels === 2 ? line[s + 1] : 255;
    }
    prev = line;
  }
  return { width, height, data: out };
}

// ---------- Resizing and quality ----------

/** Box-average downscale so the longer side is at most `max`. */
export function downscale(p: Pixels, max: number): Pixels {
  const scale = Math.min(1, max / Math.max(p.width, p.height));
  if (scale === 1) return p;
  const width = Math.max(1, Math.round(p.width * scale));
  const height = Math.max(1, Math.round(p.height * scale));
  const data = new Uint8Array(width * height * 4);
  for (let y = 0; y < height; y++) {
    const y0 = Math.floor(y / scale),
      y1 = Math.min(p.height, Math.max(y0 + 1, Math.floor((y + 1) / scale)));
    for (let x = 0; x < width; x++) {
      const x0 = Math.floor(x / scale),
        x1 = Math.min(p.width, Math.max(x0 + 1, Math.floor((x + 1) / scale)));
      const sum = [0, 0, 0, 0];
      for (let yy = y0; yy < y1; yy++)
        for (let xx = x0; xx < x1; xx++) for (let ch = 0; ch < 4; ch++) sum[ch] += p.data[(yy * p.width + xx) * 4 + ch];
      const n = (y1 - y0) * (x1 - x0);
      for (let ch = 0; ch < 4; ch++) data[(y * width + x) * 4 + ch] = Math.round(sum[ch] / n);
    }
  }
  return { width, height, data };
}

/** Mean brightness below this (0–255) is too dark to see leaf detail. */
export const DARK = 40;
/** Laplacian variance of the 256 px greyscale below this is too blurred to see spots or edges. */
export const BLURRY = 25;
/** Brightness spread below this means a blank or single-colour picture. */
export const BLANK = 4;

export function quality(p: Pixels): PhotoQuality {
  const { width: w, height: h, data } = p;
  const grey = new Float64Array(w * h);
  let sum = 0;
  for (let i = 0; i < w * h; i++) {
    grey[i] = 0.299 * data[i * 4] + 0.587 * data[i * 4 + 1] + 0.114 * data[i * 4 + 2];
    sum += grey[i];
  }
  const mean = sum / (w * h);
  let spread = 0;
  for (let i = 0; i < w * h; i++) spread += (grey[i] - mean) ** 2;
  if (Math.sqrt(spread / (w * h)) < BLANK) return 'blank';
  if (mean < DARK) return 'dark';
  if (w < 3 || h < 3) return 'ok';
  let lsum = 0,
    lsq = 0,
    n = 0;
  for (let y = 1; y < h - 1; y++)
    for (let x = 1; x < w - 1; x++) {
      const i = y * w + x;
      const l = grey[i - 1] + grey[i + 1] + grey[i - w] + grey[i + w] - 4 * grey[i];
      lsum += l;
      lsq += l * l;
      n++;
    }
  const variance = lsq / n - (lsum / n) ** 2;
  return variance < BLURRY ? 'blurry' : 'ok';
}
