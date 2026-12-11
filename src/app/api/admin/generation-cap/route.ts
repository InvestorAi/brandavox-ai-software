// Zreela — Super Admin: free-generation guardrail status.
// Location: src/app/api/admin/generation-cap/route.ts
//
// Shows today's Free-plan image generations against the global daily
// cap (see src/lib/credits/server.ts). Super-Admin only; provider
// balance is not queried here (no key ever leaves the server) — the
// owner checks provider balance manually in the provider dashboard.

import { NextResponse } from 'next/server';
import { requirePlatformAdminAccess } from '@/lib/platform/admin-gate';
import { getFreeImageCapStatus } from '@/lib/credits/server';

export const runtime = 'nodejs';

export async function GET() {
  const denied = await requirePlatformAdminAccess();
  if (denied) return denied;
  const status = await getFreeImageCapStatus();
  return NextResponse.json({
    success: true,
    data: {
      ...status,
      lowBalance: status.remaining <= Math.max(2, Math.floor(status.cap * 0.2)),
      providerBalance: 'manual',
      capEnvVar: 'ZREELA_FREE_IMAGE_DAILY_CAP',
    },
    error: null,
  });
}
