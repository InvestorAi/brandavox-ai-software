// Zreela API — signed-in workspace's API usage + plan limits, for the
// Developer dashboard page. Session auth; own workspace only.
import { NextResponse } from 'next/server';
import { requireStoryAccess } from '@/lib/story/access';
import { getOrgPlan, getCreditBalance } from '@/lib/credits/server';
import { getApiUsage } from '@/lib/api/public';
import { apiLimitsForPlan } from '@/lib/api/public-core';
import { isSupabaseConfigured } from '@/lib/supabase/config';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET() {
  const access = await requireStoryAccess();
  if (!access.ok) return access.response;
  if (!isSupabaseConfigured()) {
    return NextResponse.json({
      success: true,
      data: { plan: { id: 'free', name: 'Free' }, limits: apiLimitsForPlan('free'), usage: null, credits: null },
      error: null,
    });
  }
  try {
    const plan = await getOrgPlan(access.organizationId);
    const [usage, credits] = await Promise.all([
      getApiUsage(access.organizationId),
      getCreditBalance(access.organizationId),
    ]);
    return NextResponse.json({
      success: true,
      data: {
        plan: { id: plan.id, name: plan.name },
        limits: apiLimitsForPlan(plan.id),
        usage,
        credits,
      },
      error: null,
    });
  } catch (err) {
    console.error('Error loading API usage:', err);
    return NextResponse.json(
      { success: false, data: null, error: 'Could not load API usage right now.' },
      { status: 500 }
    );
  }
}
