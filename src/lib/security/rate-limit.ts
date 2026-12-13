// Zreela — IP rate limiting for unauthenticated / credential routes.
// Location: src/lib/security/rate-limit.ts
//
// Login, register, forgot-password and invalid API keys had no
// app-layer throttle (audit 2026-12-13, M2): credential guessing and
// spam signups were bounded only by whatever the auth backend does.
// This is a fixed-window in-memory limiter keyed by client IP (and
// optionally an account identifier). Serverless instances each hold
// their own window, so it is a best-effort brake, not a hard quota —
// it raises the cost of guessing/spam without new infrastructure.
// Authenticated, organisation-scoped actions use the shared
// database-backed limiter in src/lib/credits/server.ts instead.

import type { NextRequest } from 'next/server';

interface Bucket {
  windowStart: number;
  count: number;
}

const buckets = new Map<string, Bucket>();
const MAX_BUCKETS = 10_000;

export function clientIp(request: NextRequest): string {
  const forwarded = request.headers.get('x-forwarded-for');
  if (forwarded) {
    const first = forwarded.split(',')[0]?.trim();
    if (first) return first;
  }
  return request.headers.get('x-real-ip')?.trim() || 'unknown';
}

/**
 * Record one hit for `key`. Returns allowed=false once more than
 * `limit` hits land inside `windowMs`, with the seconds to wait.
 */
export function ipRateLimit(
  key: string,
  limit: number,
  windowMs: number
): { allowed: boolean; retryAfterSeconds: number } {
  const now = Date.now();
  let bucket = buckets.get(key);
  if (!bucket || now - bucket.windowStart >= windowMs) {
    bucket = { windowStart: now, count: 0 };
    if (buckets.size >= MAX_BUCKETS) {
      // Drop expired windows so the map cannot grow without bound.
      for (const [k, b] of buckets) {
        if (now - b.windowStart >= windowMs) buckets.delete(k);
      }
    }
    buckets.set(key, bucket);
  }
  bucket.count += 1;
  if (bucket.count > limit) {
    return {
      allowed: false,
      retryAfterSeconds: Math.max(
        1,
        Math.ceil((bucket.windowStart + windowMs - now) / 1000)
      ),
    };
  }
  return { allowed: true, retryAfterSeconds: 0 };
}
