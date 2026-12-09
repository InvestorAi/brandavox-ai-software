// Zreela — platform-admin gate for internal API families.
// Location: src/lib/platform/admin-gate.ts
//
// The developer API family carries platform internals (provider routing,
// seed/sync records, key and webhook administration). Those details are
// Super-Admin-only under the house rule, so every route in the family
// starts with this check — the proxy's session gate alone is not enough
// (security sweep 2026-12-09, finding N1). Refusals are plain and
// neutral: they confirm nothing about what the route holds.
//
// Local development posture mirrors src/lib/story/access.ts: with no
// backend configured the app runs as a local demo and the gate passes;
// production always has the backend configured and the gate enforces.

import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { isSupabaseConfigured } from '@/lib/supabase/config';
import { isPlatformAdmin } from './secrets';

/**
 * Returns null when the caller is a signed-in platform (Super) admin,
 * or the refusal response to return immediately.
 */
export async function requirePlatformAdminAccess(): Promise<NextResponse | null> {
  if (!isSupabaseConfigured()) return null;

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json(
      { success: false, data: null, error: 'Sign in required' },
      { status: 401 }
    );
  }
  if (!isPlatformAdmin(user.email)) {
    return NextResponse.json(
      { success: false, data: null, error: 'This area is not available for your account' },
      { status: 403 }
    );
  }
  return null;
}
