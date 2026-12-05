import { NextRequest, NextResponse } from 'next/server';

/** Integer pixel size in [1, 4000]; anything else becomes the default. Prevents SVG/XSS injection via the path. */
function dim(v: string, fallback: number): number {
  const n = parseInt(v, 10);
  return Number.isFinite(n) && n >= 1 && n <= 4000 ? n : fallback;
}

export async function GET(
  _request: NextRequest,
  { params }: { params: { width: string; height: string } }
) {
  const width = dim(params.width, 300);
  const height = dim(params.height, 200);

  const svg = `<svg width="${width}" height="${height}" xmlns="http://www.w3.org/2000/svg">
  <rect width="100%" height="100%" fill="#f3f4f6"/>
  <text x="50%" y="50%" text-anchor="middle" dy=".3em" font-family="Arial, sans-serif" font-size="14" fill="#9ca3af">${width} × ${height}</text>
</svg>`;

  return new NextResponse(svg, {
    headers: {
      'Content-Type': 'image/svg+xml',
      'Cache-Control': 'public, max-age=31536000, immutable',
      'Content-Security-Policy': "default-src 'none'; style-src 'unsafe-inline'; sandbox",
      'X-Content-Type-Options': 'nosniff',
    },
  });
}
