// ONE-OFF diagnostic route — registration regression, 2026-12-09.
// Location: src/app/api/admin/diag-register/route.ts
//
// Temporary. Not linked from any UI. It refuses (404) unless the
// caller presents the one-off secret in the x-diag-secret header —
// only the SHA-256 hash of that secret is stored here, never the
// secret itself.
//
// Actions (POST body { action, email? }):
//  - "probe-plans": attempt the exact organisations insert the
//    registration route performs, once per plan id, and report the
//    full database error per plan. Any row that does get created is
//    deleted again inside the same request.
//  - "inspect-user": for the named account, report whether the auth
//    user, profile row, organisation row and feature-flag row exist.
//  - "heal-user": run ensureAccountSetup() (the same function the
//    gated story routes invoke after sign-in) for the named account,
//    then inspect and report the resulting state.
// REMOVE THIS ROUTE once the diagnostic run is done.

import { NextRequest, NextResponse } from 'next/server';
import { createHash, timingSafeEqual } from 'node:crypto';
import { createServiceClient } from '@/lib/supabase/service';
import { isSupabaseConfigured } from '@/lib/supabase/config';
import { ensureAccountSetup } from '@/lib/account-setup';
import type { User } from '@supabase/supabase-js';

function notFound() {
  return NextResponse.json({ success: false, data: null, error: 'Not found' }, { status: 404 });
}

const SECRET_SHA256 = '244fd6d5534c82f14cea0f1cc14f6bf27c1c9fe38e5244be3b85e8754e5b2bae';

const PLANS = ['free', 'starter', 'creator', 'studio', 'agency', 'professional'] as const;

async function findUserByEmail(
  service: ReturnType<typeof createServiceClient>,
  email: string
): Promise<User | null> {
  let page = 1;
  for (;;) {
    const { data, error } = await service.auth.admin.listUsers({ page, perPage: 200 });
    if (error || !data) return null;
    for (const u of data.users) {
      if (u.email?.toLowerCase() === email.toLowerCase()) return u;
    }
    if (data.users.length < 200) return null;
    page += 1;
  }
}

async function inspectUser(
  service: ReturnType<typeof createServiceClient>,
  user: User
) {
  const { data: profile } = await service
    .from('users')
    .select('id, email, full_name, role, organization_id')
    .eq('id', user.id)
    .maybeSingle();

  let organization: Record<string, unknown> | null = null;
  let featureFlags: Record<string, unknown> | null = null;
  if (profile?.organization_id) {
    const { data: org } = await service
      .from('organizations')
      .select('id, name, slug, plan, owner_id')
      .eq('id', profile.organization_id)
      .maybeSingle();
    organization = org ?? null;
    const { data: flags } = await service
      .from('feature_flags')
      .select('organization_id, flags')
      .eq('organization_id', profile.organization_id)
      .maybeSingle();
    featureFlags = flags ?? null;
  }

  return {
    authUser: {
      id: user.id,
      email: user.email ?? null,
      emailConfirmedAt: user.email_confirmed_at ?? null,
      createdAt: user.created_at,
    },
    profile: profile ?? null,
    organization,
    featureFlags,
  };
}

export async function POST(request: NextRequest) {
  if (!isSupabaseConfigured()) {
    return notFound();
  }
  const presented = createHash('sha256')
    .update(request.headers.get('x-diag-secret') ?? '')
    .digest();
  const expected = Buffer.from(SECRET_SHA256, 'hex');
  if (presented.length !== expected.length || !timingSafeEqual(presented, expected)) {
    return notFound();
  }

  const body = await request.json().catch(() => null);
  const action = body?.action as string | undefined;
  const service = createServiceClient();

  if (action === 'probe-plans') {
    const results: Record<string, unknown> = {};
    for (const plan of PLANS) {
      const slug = `diag-probe-${plan}-${Math.random().toString(36).substring(2, 8)}`;
      const { data: org, error } = await service
        .from('organizations')
        .insert({ name: 'Diag Probe', slug, plan })
        .select('id')
        .single();
      if (error) {
        results[plan] = {
          ok: false,
          error: {
            code: error.code ?? null,
            message: error.message ?? null,
            details: error.details ?? null,
            hint: error.hint ?? null,
          },
        };
      } else {
        // Remove the probe row again — diagnostics leave nothing behind.
        await service.from('organizations').delete().eq('id', org.id);
        results[plan] = { ok: true, cleanedUp: true };
      }
    }
    return NextResponse.json({ success: true, data: { plans: results }, error: null });
  }

  if (action === 'plan-counts') {
    const { data: rows, error } = await service.from('organizations').select('plan');
    if (error) {
      return NextResponse.json(
        { success: false, data: null, error: error.message },
        { status: 500 }
      );
    }
    const counts: Record<string, number> = {};
    for (const r of rows ?? []) {
      const p = (r as { plan: string }).plan;
      counts[p] = (counts[p] ?? 0) + 1;
    }
    return NextResponse.json({
      success: true,
      data: { totalOrganizations: rows?.length ?? 0, counts },
      error: null,
    });
  }

  if (action === 'inspect-user' || action === 'heal-user') {
    const email = body?.email as string | undefined;
    if (!email) {
      return NextResponse.json(
        { success: false, data: null, error: 'email is required' },
        { status: 400 }
      );
    }
    const user = await findUserByEmail(service, email);
    if (!user) {
      return NextResponse.json({ success: true, data: { found: false }, error: null });
    }
    let healedOrgId: string | null | undefined;
    if (action === 'heal-user') {
      healedOrgId = await ensureAccountSetup(user);
    }
    const state = await inspectUser(service, user);
    return NextResponse.json({
      success: true,
      data: { found: true, ...(healedOrgId !== undefined ? { healedOrgId } : {}), ...state },
      error: null,
    });
  }

  return NextResponse.json(
    { success: false, data: null, error: 'Unknown action' },
    { status: 400 }
  );
}
