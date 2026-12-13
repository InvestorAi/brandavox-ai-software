// Zreela public API v1 — credit balance.
import { NextRequest } from 'next/server';
import { apiError, apiOk, corsPreflight, withPublicApi } from '@/lib/api/public';
import { getCreditBalance } from '@/lib/credits/server';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export async function OPTIONS() { return corsPreflight(); }

export async function GET(request: NextRequest) {
  return withPublicApi(request, { scope: 'credits:read', route: 'GET /v1/credits' }, async (ctx) => {
    const balance = await getCreditBalance(ctx.organizationId);
    if (!balance) return apiError(503, 'api_unavailable', 'Credit balance is not available right now.');
    return apiOk(balance);
  });
}
