// Zreela public API v1 — API usage against the plan allowance.
import { NextRequest } from 'next/server';
import { apiOk, corsPreflight, getApiUsage, withPublicApi } from '@/lib/api/public';
import { getCreditBalance } from '@/lib/credits/server';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export async function OPTIONS() { return corsPreflight(); }

export async function GET(request: NextRequest) {
  return withPublicApi(request, { scope: 'credits:read', route: 'GET /v1/usage' }, async (ctx) => {
    const [usage, balance] = await Promise.all([
      getApiUsage(ctx.organizationId),
      getCreditBalance(ctx.organizationId),
    ]);
    return apiOk({
      plan: { id: ctx.plan.id, name: ctx.plan.name },
      period: usage.period,
      apiRequests: {
        usedThisMonth: usage.requestsThisMonth,
        monthlyAllowance: ctx.limits.requestsPerMonth,
        remainingThisMonth: Math.max(0, ctx.limits.requestsPerMonth - usage.requestsThisMonth),
        requestsPerMinutePerKey: ctx.limits.requestsPerMinute,
        maxKeys: ctx.limits.maxKeys,
        byRoute: usage.byRoute,
      },
      credits: balance,
    });
  });
}
