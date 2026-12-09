// ONE-OFF maintenance route — password reset for the two healed
// orphan test accounts (A/B), 2026-12-09.
// Location: src/app/api/admin/reset-orphan-passwords/route.ts
//
// Temporary. Not linked from any UI. It refuses (404) unless the
// ORPHAN_PW_RESET_SECRET environment variable is set AND the caller
// presents the same value in the x-reset-secret header. It sets new
// passwords (supplied in the request body) for exactly the two named
// test accounts via the Supabase admin API and reports per-account
// success booleans only — no passwords are echoed or logged.
// REMOVE THIS ROUTE once the verification run is done.

import { NextRequest, NextResponse } from 'next/server';
import { timingSafeEqual } from 'node:crypto';
import { createServiceClient } from '@/lib/supabase/service';
import { isSupabaseConfigured } from '@/lib/supabase/config';

const TARGETS = [
  'forexwithgodswill+zreela-iso-a-20261209@gmail.com',
  'forexwithgodswill+zreela-iso-b-20261209@gmail.com',
] as const;

function notFound() {
  return NextResponse.json({ success: false, data: null, error: 'Not found' }, { status: 404 });
}

export async function POST(request: NextRequest) {
  const secret = process.env.ORPHAN_PW_RESET_SECRET;
  if (!secret || !isSupabaseConfigured()) {
    return notFound();
  }
  const presented = Buffer.from(request.headers.get('x-reset-secret') ?? '');
  const expected = Buffer.from(secret);
  if (presented.length !== expected.length || !timingSafeEqual(presented, expected)) {
    return notFound();
  }

  const body = await request.json().catch(() => null);
  const passwords: Record<string, string> = body?.passwords ?? {};
  for (const email of TARGETS) {
    const pw = passwords[email];
    if (typeof pw !== 'string' || pw.length < 8) {
      return NextResponse.json(
        { success: false, data: null, error: 'Missing or invalid password for a target account' },
        { status: 400 }
      );
    }
  }

  const service = createServiceClient();
  const results: Record<string, boolean> = {};

  let page = 1;
  const byEmail = new Map<string, string>();
  for (;;) {
    const { data, error } = await service.auth.admin.listUsers({ page, perPage: 200 });
    if (error) {
      return NextResponse.json(
        { success: false, data: null, error: 'Could not list accounts' },
        { status: 500 }
      );
    }
    for (const u of data.users) {
      if (u.email && (TARGETS as readonly string[]).includes(u.email)) {
        byEmail.set(u.email, u.id);
      }
    }
    if (data.users.length < 200) break;
    page += 1;
  }

  for (const email of TARGETS) {
    const id = byEmail.get(email);
    if (!id) {
      results[email] = false;
      continue;
    }
    const newValue = passwords[email];
    const { error } = await service.auth.admin.updateUserById(id, { password: newValue });
    results[email] = !error;
  }

  return NextResponse.json({ success: true, data: { updated: results }, error: null });
}
