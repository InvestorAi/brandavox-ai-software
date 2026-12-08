// Shared backend-configuration check
// Location: src/lib/supabase/config.ts
//
// Zreela's account backend is Supabase. When it is not configured the app
// must never pretend accounts work: production fails closed (see
// src/proxy.ts and the auth/story routes). The permissive local mode —
// mock sign-in, local file stores — is available only while developing
// locally (NODE_ENV !== 'production').

export function isSupabaseConfigured(): boolean {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  return Boolean(url && url.trim() !== '' && !url.includes('your-project'));
}

export function isProduction(): boolean {
  return process.env.NODE_ENV === 'production';
}

/** Plain refusal shown wherever sign-in is unavailable because accounts are not live yet. */
export const AUTH_UNAVAILABLE_MESSAGE =
  'Sign-in is not available yet — Zreela accounts are launching soon.';
