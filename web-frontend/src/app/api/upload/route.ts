import { NextRequest, NextResponse } from 'next/server';
import { requireUser } from '@/lib/auth/guard';
import { checkRateLimit } from '@/lib/rateLimit';
import { uploadToR2, isR2Configured } from '@/lib/storage/r2';

const ALLOWED_TYPES = ['image/jpeg', 'image/png', 'image/webp'] as const;
type AllowedMime = (typeof ALLOWED_TYPES)[number];
const EXT: Record<AllowedMime, string> = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp' };
const MAX_SIZE = 5 * 1024 * 1024; // 5 MB

/** Verify file magic bytes instead of trusting the client-declared MIME type. */
function sniffImage(buf: Uint8Array): AllowedMime | null {
  if (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return 'image/jpeg';
  if (buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47) return 'image/png';
  if (
    buf[0] === 0x52 && buf[1] === 0x49 && buf[2] === 0x46 && buf[3] === 0x46 &&
    buf[8] === 0x57 && buf[9] === 0x45 && buf[10] === 0x42 && buf[11] === 0x50
  ) return 'image/webp';
  return null;
}

/**
 * POST /api/upload — validates + uploads an image.
 * Uploads to Cloudflare R2 when env vars are set, otherwise returns a placeholder
 * (useful during local dev without R2 credentials).
 */
export async function POST(request: NextRequest) {
  const limited = checkRateLimit(request, { limit: 30, windowMs: 60 * 60 * 1000, prefix: 'upload' });
  if (limited) return limited;

  try {
    const auth = await requireUser(request);
    if (!auth.ok) return auth.response;

    const len = Number(request.headers.get('content-length') || 0);
    if (len > MAX_SIZE + 64 * 1024) {
      return NextResponse.json({ error: 'File too large (max 5 MB)' }, { status: 413 });
    }

    const formData = await request.formData();
    const image = formData.get('image');
    if (!(image instanceof File)) {
      return NextResponse.json({ error: 'No image provided' }, { status: 400 });
    }
    if (image.size > MAX_SIZE) {
      return NextResponse.json({ error: 'File too large (max 5 MB)' }, { status: 413 });
    }

    const rawBuffer = await image.arrayBuffer();
    const head = new Uint8Array(rawBuffer.slice(0, 16));
    const sniffed = sniffImage(head);
    if (!sniffed || !ALLOWED_TYPES.includes(image.type as AllowedMime) || sniffed !== image.type) {
      return NextResponse.json({ error: 'Invalid file type. Use JPEG, PNG or WebP.' }, { status: 400 });
    }

    // Build a stable key: listings/{userId}/{timestamp}-{random}.{ext}
    const ext = EXT[sniffed];
    const key = `listings/${auth.user.id}/${Date.now()}-${crypto.randomUUID().slice(0, 8)}.${ext}`;

    if (isR2Configured()) {
      const result = await uploadToR2(Buffer.from(rawBuffer), sniffed, key);
      return NextResponse.json({
        success: true,
        url: result.url,
        key: result.key,
        size: image.size,
        type: sniffed,
        storage: 'r2',
      });
    }

    // Local dev fallback — no real storage
    const placeholderUrl = `https://images.unsplash.com/photo-1516467508483-a7212febe31a?w=800&h=600&fit=crop`;
    return NextResponse.json({
      success: true,
      url: placeholderUrl,
      key,
      size: image.size,
      type: sniffed,
      storage: 'placeholder',
    });
  } catch (error) {
    console.error('Upload error:', error);
    return NextResponse.json({ error: 'Upload failed' }, { status: 500 });
  }
}
