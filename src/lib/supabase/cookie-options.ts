// Zreela — hardened auth cookie options.
// Location: src/lib/supabase/cookie-options.ts
//
// Audit 2026-12-13 (M1): session cookies were JS-readable, not
// Secure, and lived 400 days. The app never needs the auth token in
// browser JS (every data call goes through server routes), so
// cookies are HttpOnly + Secure (production) + SameSite=Lax with a
// 30-day cap. Deletion cookies (maxAge 0, sign-out) pass through.

const MAX_AGE_CAP_SECONDS = 30 * 24 * 60 * 60;

export function hardenCookieOptions<T extends Record<string, unknown>>(
  options: T | undefined
): T {
  const opts = { ...(options ?? {}) } as Record<string, unknown>;
  const requested = typeof opts.maxAge === 'number' ? opts.maxAge : undefined;
  return {
    ...opts,
    path: '/',
    sameSite: 'lax',
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    maxAge:
      requested === 0
        ? 0
        : Math.min(requested ?? MAX_AGE_CAP_SECONDS, MAX_AGE_CAP_SECONDS),
  } as unknown as T;
}
