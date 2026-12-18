/** SYNTHETIC TEST IMAGES for the photo check: generated pixels, not real crop photos. */
import { encode } from 'jpeg-js';
import { deflateSync } from 'node:zlib';

type Rgb = [number, number, number];
let seed = 7;
const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;

function pixels(w: number, h: number, f: (x: number, y: number) => Rgb) {
  const data = Buffer.alloc(w * h * 4);
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const [r, g, b] = f(x, y);
      data.set([r, g, b, 255], (y * w + x) * 4);
    }
  return { width: w, height: h, data };
}

const jpegOf = (p: ReturnType<typeof pixels>) => Buffer.from(encode(p, 90).data);

/** A textured "leaf" pattern with spots: passes the server's quality check. */
export const leafPixels = (w = 320, h = 240) =>
  pixels(w, h, (x, y) => {
    const v = (Math.sin(x / 3) * Math.cos(y / 4) > 0.3 ? 60 : 0) + rnd() * 40;
    return [40 + v, 120 + v, 30 + v / 2];
  });
export const leafJpeg = () => jpegOf(leafPixels()).toString('base64');
export const smoothJpeg = () => jpegOf(pixels(320, 240, (x, y) => [80 + x / 8, 140 + y / 10, 50])).toString('base64');
export const darkJpeg = () =>
  jpegOf(
    pixels(320, 240, () => {
      const v = rnd() * 30;
      return [v, v + 5, v];
    }),
  ).toString('base64');
export const blankJpeg = () => jpegOf(pixels(320, 240, () => [120, 160, 90])).toString('base64');

/** A JPEG with an EXIF segment holding a GPS marker, inserted after the SOI marker. */
export function jpegWithGps() {
  const jpeg = jpegOf(leafPixels());
  const payload = Buffer.concat([Buffer.from('Exif\0\0'), Buffer.from('GPSLatitude 30.9010 GPSLongitude 75.8573 FIXTURE')]);
  const app1 = Buffer.alloc(4);
  app1.writeUInt16BE(0xffe1, 0);
  app1.writeUInt16BE(payload.length + 2, 2);
  return Buffer.concat([jpeg.subarray(0, 2), app1, payload, jpeg.subarray(2)]).toString('base64');
}

const CRC = Array.from({ length: 256 }, (_, n) => {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c >>> 0;
});
const crc32 = (b: Buffer) => {
  let c = 0xffffffff;
  for (let i = 0; i < b.length; i++) c = CRC[(c ^ b[i]) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
};
function chunk(type: string, body: Buffer) {
  const head = Buffer.alloc(4);
  head.writeUInt32BE(body.length);
  const tb = Buffer.concat([Buffer.from(type, 'latin1'), body]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(tb));
  return Buffer.concat([head, tb, crc]);
}
/** An 8-bit RGB PNG of the leaf pattern, rows filtered with Sub (1) and Paeth (4) alternately. */
export function leafPng(depth = 8) {
  const p = leafPixels(160, 120);
  const rows: Buffer[] = [];
  let prev = Buffer.alloc(160 * 3);
  for (let y = 0; y < 120; y++) {
    const line = Buffer.alloc(160 * 3);
    for (let x = 0; x < 160; x++) for (let c = 0; c < 3; c++) line[x * 3 + c] = p.data[(y * 160 + x) * 4 + c];
    const filter = y % 2 ? 4 : 1;
    const out = Buffer.alloc(line.length);
    for (let i = 0; i < line.length; i++) {
      const a = i >= 3 ? line[i - 3] : 0;
      const b = prev[i];
      const c = i >= 3 ? prev[i - 3] : 0;
      const pp = a + b - c;
      const pa = Math.abs(pp - a),
        pb = Math.abs(pp - b),
        pc = Math.abs(pp - c);
      const pred = filter === 1 ? a : pa <= pb && pa <= pc ? a : pb <= pc ? b : c;
      out[i] = (line[i] - pred) & 0xff;
    }
    rows.push(Buffer.from([filter]), out);
    prev = line;
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(160, 0);
  ihdr.writeUInt32BE(120, 4);
  ihdr[8] = depth;
  ihdr[9] = 2;
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk('IHDR', ihdr),
    chunk('IDAT', deflateSync(Buffer.concat(rows))),
    chunk('IEND', Buffer.alloc(0)),
  ]).toString('base64');
}
export const gif = () => Buffer.from('GIF89a\x01\x00\x01\x00\x00\x00\x00;', 'latin1').toString('base64');
/** Text bytes sent as a JPEG. */
export const notAnImage = () => Buffer.from('this is not an image, just text pretending to be a photo').toString('base64');
/** A real JPEG header followed by garbage. */
export const corruptJpeg = () => {
  const j = jpegOf(leafPixels());
  return Buffer.concat([j.subarray(0, 300), Buffer.alloc(400, 7)]).toString('base64');
};
/** More than 1 MB of bytes behind a JPEG signature. */
export const oversize = () => Buffer.concat([Buffer.from([0xff, 0xd8, 0xff]), Buffer.alloc(1_100_000, 1)]).toString('base64');
