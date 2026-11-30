import { NextRequest, NextResponse } from 'next/server';

interface RateLimitEntry {
  count: number;
  resetAt: number;
}

// Module-level store — shared within a single serverless instance.
// Provides meaningful protection and is zero-dependency.
const store = new Map<string, RateLimitEntry>();

// Evict expired entries to prevent unbounded growth.
function evictExpired() {
  const now = Date.now();
  for (const [key, entry] of store) {
    if (entry.resetAt <= now) store.delete(key);
  }
}

function getClientIp(request: NextRequest): string {
  return (
    request.headers.get('x-forwarded-for')?.split(',')[0].trim() ||
    request.headers.get('x-real-ip') ||
    'unknown'
  );
}

export interface RateLimitConfig {
  /** Maximum requests allowed in the window. */
  limit: number;
  /** Window size in milliseconds. */
  windowMs: number;
  /** Optional key prefix to separate counters per route. */
  prefix?: string;
}

/**
 * Returns a 429 NextResponse when the caller is over the limit, otherwise null.
 * Call this at the top of a mutating route handler (POST/PUT/DELETE).
 */
export function checkRateLimit(
  request: NextRequest,
  config: RateLimitConfig
): NextResponse | null {
  evictExpired();

  const ip = getClientIp(request);
  const key = `${config.prefix ?? 'rl'}:${ip}`;
  const now = Date.now();

  const entry = store.get(key);
  if (!entry || entry.resetAt <= now) {
    store.set(key, { count: 1, resetAt: now + config.windowMs });
    return null;
  }

  entry.count += 1;
  if (entry.count > config.limit) {
    const retryAfter = Math.ceil((entry.resetAt - now) / 1000);
    return NextResponse.json(
      {
        success: false,
        error: 'Too many requests. Please wait before trying again.',
        retryAfterSeconds: retryAfter
      },
      {
        status: 429,
        headers: {
          'Retry-After': String(retryAfter),
          'X-RateLimit-Limit': String(config.limit),
          'X-RateLimit-Remaining': '0',
          'X-RateLimit-Reset': String(Math.ceil(entry.resetAt / 1000))
        }
      }
    );
  }

  return null;
}
