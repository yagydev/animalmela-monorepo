/**
 * Input hardening helpers for API routes that build MongoDB queries or updates
 * from request data.
 */

/** Escape a user string so it can be used literally inside a RegExp / $regex (prevents ReDoS and regex injection). */
export function escapeRegex(s: string): string {
  return String(s).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/** Case-insensitive "contains" $regex for a user string, length-capped. */
export function containsRegex(s: string, maxLen = 100): { $regex: string; $options: string } {
  return { $regex: escapeRegex(String(s).slice(0, maxLen)), $options: 'i' };
}

/**
 * Only allow primitive values into a Mongo filter. Objects such as `{ "$ne": null }`
 * parsed from JSON query params are dropped, which blocks operator injection.
 */
export function scalar(v: unknown): string | number | boolean | undefined {
  if (typeof v === 'string' || typeof v === 'boolean') return v;
  if (typeof v === 'number' && Number.isFinite(v)) return v;
  return undefined;
}

/** Parse an integer and clamp it into [min, max]; NaN becomes `fallback`. */
export function clampInt(v: unknown, fallback: number, min: number, max: number): number {
  const n = parseInt(String(v ?? ''), 10);
  if (!Number.isFinite(n)) return fallback;
  return Math.min(max, Math.max(min, n));
}

/**
 * Recursively remove keys that start with `$` or contain `.` so a request body
 * cannot smuggle Mongo operators (`$set`, `$where`, …) or dotted paths into an update.
 */
export function stripMongoOperators<T>(value: T, depth = 0): T {
  if (depth > 10) return undefined as unknown as T;
  if (Array.isArray(value)) {
    return value.map((v) => stripMongoOperators(v, depth + 1)) as unknown as T;
  }
  if (value && typeof value === 'object' && !(value instanceof Date)) {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      if (k.startsWith('$') || k.includes('.') || k === '__proto__' || k === 'constructor' || k === 'prototype') continue;
      out[k] = stripMongoOperators(v, depth + 1);
    }
    return out as T;
  }
  return value;
}

/** Copy only the allow-listed keys from `src` (after stripping operators). */
export function pick<T extends Record<string, unknown>>(src: unknown, keys: readonly string[]): Partial<T> {
  const clean = stripMongoOperators((src && typeof src === 'object' ? src : {}) as Record<string, unknown>);
  const out: Record<string, unknown> = {};
  for (const k of keys) {
    if (Object.prototype.hasOwnProperty.call(clean, k) && clean[k] !== undefined) out[k] = clean[k];
  }
  return out as Partial<T>;
}

/** Build a `{ field: 1 | -1 }` sort from "field:asc|desc", allowing only known fields. */
export function safeSort(sort: string | null, allowed: readonly string[], fallback: Record<string, 1 | -1>): Record<string, 1 | -1> {
  if (!sort) return fallback;
  const [field, order] = sort.split(':');
  if (!allowed.includes(field)) return fallback;
  return { [field]: order === 'asc' ? 1 : -1 };
}

/** Allow only http(s) URLs (blocks javascript:, data: etc. in user-supplied links/images). */
export function isHttpUrl(v: unknown): v is string {
  if (typeof v !== 'string' || v.length > 2048) return false;
  if (v.startsWith('/') && !v.startsWith('//')) return true; // same-origin path
  try {
    const u = new URL(v);
    return u.protocol === 'https:' || u.protocol === 'http:';
  } catch {
    return false;
  }
}
