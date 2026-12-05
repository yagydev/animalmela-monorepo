import { NextRequest, NextResponse } from 'next/server';
import { requireUser } from '@/lib/auth/guard';
import { checkRateLimit } from '@/lib/rateLimit';

const ALLOWED_TYPES = ['image/jpeg', 'image/png', 'image/webp'];
const MAX_SIZE = 5 * 1024 * 1024;

/** Check the file's magic bytes instead of trusting the client-declared MIME type. */
function sniffImage(buf: Uint8Array): string | null {
  if (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return 'image/jpeg';
  if (buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47) return 'image/png';
  if (
    buf[0] === 0x52 && buf[1] === 0x49 && buf[2] === 0x46 && buf[3] === 0x46 &&
    buf[8] === 0x57 && buf[9] === 0x45 && buf[10] === 0x42 && buf[11] === 0x50
  ) return 'image/webp';
  return null;
}

/**
 * POST /api/upload — validates an image from a signed-in user.
 * Storage is not wired up yet: the response carries a placeholder URL (as before).
 */
export async function POST(request: NextRequest) {
  const limited = checkRateLimit(request, { limit: 30, windowMs: 60 * 60 * 1000, prefix: 'upload' });
  if (limited) return limited;

  try {
    const auth = await requireUser(request);
    if (!auth.ok) return auth.response;

    const len = Number(request.headers.get('content-length') || 0);
    if (len > MAX_SIZE + 64 * 1024) {
      return NextResponse.json({ error: 'File too large' }, { status: 413 });
    }

    const formData = await request.formData();
    const image = formData.get('image');
    if (!(image instanceof File)) {
      return NextResponse.json({ error: 'No image provided' }, { status: 400 });
    }
    if (image.size > MAX_SIZE) {
      return NextResponse.json({ error: 'File too large' }, { status: 413 });
    }
    const head = new Uint8Array(await image.slice(0, 16).arrayBuffer());
    const sniffed = sniffImage(head);
    if (!sniffed || !ALLOWED_TYPES.includes(image.type) || sniffed !== image.type) {
      return NextResponse.json({ error: 'Invalid file type' }, { status: 400 });
    }

    const placeholderUrl = `https://images.unsplash.com/photo-${crypto.randomUUID().slice(0, 9)}?w=800&h=600&fit=crop`;
    return NextResponse.json({
      success: true,
      url: placeholderUrl,
      filename: image.name.replace(/[^\w.\-]/g, '_').slice(0, 100),
      size: image.size,
      type: sniffed,
    });
  } catch (error) {
    console.error('Upload error:', error);
    return NextResponse.json({ error: 'Upload failed' }, { status: 500 });
  }
}
