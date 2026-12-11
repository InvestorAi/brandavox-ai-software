// Zreela API — caller's server-side credit balance
// Location: src/app/api/credits/route.ts
//
// The sidebar used to read a browser-localStorage ledger that could
// drift from the real server balance (follow-up sweep 2026-12-11).
// This endpoint returns the authenticated caller's actual balance
// from the server ledger (src/lib/credits/server.ts) — the same
// numbers the story/image/translation routes enforce and report in
// meta.credits. No other organisation's balance is reachable: the
// organisation is resolved from the caller's own session.

import { NextResponse } from 'next/server';
import { requireStoryAccess } from '@/lib/story/access';
import { getCreditBalance } from '@/lib/credits/server';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET() {
  const access = await requireStoryAccess();
  if (!access.ok) return access.response;

  try {
    const balance = await getCreditBalance(access.organizationId);
    if (!balance) {
      // Local (unconfigured) mode: no server ledger exists. Say so
      // plainly instead of inventing numbers.
      return NextResponse.json(
        { success: false, data: null, error: 'Credit balance is not available right now.' },
        { status: 503 }
      );
    }
    return NextResponse.json({ success: true, data: balance, error: null });
  } catch {
    return NextResponse.json(
      { success: false, data: null, error: 'Credit balance is not available right now.' },
      { status: 503 }
    );
  }
}
