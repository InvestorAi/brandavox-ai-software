// ONE-OFF maintenance route — orphan-account backfill, 2026-12-09.
// Location: src/app/api/admin/heal-orphans/route.ts
//
// Temporary. Not linked from any UI. It refuses (404) unless the
// ORPHAN_HEAL_SECRET environment variable is set AND the caller
// presents the same value in the x-heal-secret header. It lists the
// auth users, completes account setup for any who are missing their
// profile row (via ensureAccountSetup — the same writes registration
// performs), and reports COUNTS ONLY: no emails, no ids.
// REMOVE THIS ROUTE once the backfill run is done.

import { NextRequest, NextResponse } from 'next/server';
import { timingSafeEqual } from 'node:crypto';
import { createServiceClient } from '@/lib/supabase/service';
import { ensureAccountSetup } from '@/lib/account-setup';
import { isSupabaseConfigured } from '@/lib/supabase/config';

function notFound() {
  return NextResponse.json({ success: false, data: null, error: 'Not found' }, { status: 404 });
}

export async function POST(request: NextRequest) {
  const secret = process.env.ORPHAN_HEAL_SECRET;
  if (!secret || !isSupabaseConfigured()) {
    return notFound();
  }
  const presented = Buffer.from(request.headers.get('x-heal-secret') ?? '');
  const expected = Buffer.from(secret);
  if (presented.length !== expected.length || !timingSafeEqual(presented, expected)) {
    return notFound();
  }

  const service = createServiceClient();
  let scanned = 0;
  let orphans = 0;
  let healed = 0;
  let failed = 0;

  let page = 1;
  for (;;) {
    const { data, error } = await service.auth.admin.listUsers({ page, perPage: 200 });
    if (error) {
      return NextResponse.json(
        { success: false, data: null, error: 'Could not list accounts' },
        { status: 500 }
      );
    }
    const users = data.users;
    if (users.length === 0) break;

    for (const u of users) {
      scanned += 1;
      const { data: profile } = await service
        .from('users')
        .select('id')
        .eq('id', u.id)
        .maybeSingle();
      if (profile) continue;
      orphans += 1;
      const orgId = await ensureAccountSetup(u).catch(() => null);
      if (orgId) healed += 1;
      else failed += 1;
    }

    if (users.length < 200) break;
    page += 1;
  }

  return NextResponse.json({
    success: true,
    data: { scanned, orphans, healed, failed },
    error: null,
  });
}
