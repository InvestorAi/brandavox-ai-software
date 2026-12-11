// Story route access control
// Location: src/lib/story/access.ts
//
// Every story route starts here. The result is one of:
//  - configured backend + verified session → the caller's organisation
//  - no backend + local development → the local demo organisation
//  - no backend + production → 503 refusal (fail closed, never open)
//  - configured backend + no session → 401
//  - session without a completed account profile → 403

import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { ensureAccountSetup } from '@/lib/account-setup';
import {
  AUTH_UNAVAILABLE_MESSAGE,
  isProduction,
  isSupabaseConfigured,
} from '@/lib/supabase/config';
import { LOCAL_ORG_ID } from './store';

export type StoryAccess =
  | { ok: true; organizationId: string; userId: string | null; email: string | null }
  | { ok: false; response: NextResponse };

function refuse(status: number, error: string): StoryAccess {
  return {
    ok: false,
    response: NextResponse.json({ success: false, data: null, error }, { status }),
  };
}

export async function requireStoryAccess(): Promise<StoryAccess> {
  if (!isSupabaseConfigured()) {
    if (isProduction()) {
      return refuse(503, AUTH_UNAVAILABLE_MESSAGE);
    }
    return { ok: true, organizationId: LOCAL_ORG_ID, userId: null, email: null };
  }

  const supabase = await createClient();
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    return refuse(401, 'Sign in required');
  }

  // Resolve the caller's organisation from their account profile.
  const { data: profile, error: profileError } = await supabase
    .from('users')
    .select('organization_id')
    .eq('id', user.id)
    .single();

  if (profileError || !profile) {
    // Accounts created during the registration outage fixed on
    // 2026-12-09 have an auth user but no profile/organisation rows.
    // Complete their setup exactly as registration would have, then
    // let them through; only refuse if the heal itself fails.
    const healedOrgId = await ensureAccountSetup(user).catch(() => null);
    if (healedOrgId) {
      return { ok: true, organizationId: healedOrgId, userId: user.id, email: user.email ?? null };
    }
    return refuse(403, 'Your account setup is incomplete — please contact support.');
  }

  return { ok: true, organizationId: profile.organization_id as string, userId: user.id, email: user.email ?? null };
}
