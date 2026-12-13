// Zreela public developer API — key auth, rate limits, usage metering.
// Location: src/lib/api/public.ts
//
// Every /api/v1 route runs through withPublicApi():
//   1. API key auth (Authorization: Bearer <key> or X-Api-Key header).
//      Keys are stored only as SHA-256 hashes in the api_keys table;
//      the raw key is shown once at creation in the dashboard.
//   2. Scope check for the endpoint.
//   3. Per-key rate limit (requests/minute by plan) and per-workspace
//      monthly request quota (by plan) — 429 + Retry-After + headers.
//   4. Usage counting and last-used stamping.
//
// Rate/usage state is counted atomically in Postgres
// (zreela_api_hit, migration 20261213000001) once that migration is
// applied; until then it falls back to the legacy platform
// feature_flags document. Invalid-key guessing is throttled per IP.
//
// Errors are plain and neutral: no provider names, no internal detail.

import crypto from 'crypto';
import { NextRequest, NextResponse } from 'next/server';
import { createServiceClient } from '@/lib/supabase/service';
import { isSupabaseConfigured, isProduction } from '@/lib/supabase/config';
import { getOrgPlan, isMissingRpc } from '@/lib/credits/server';
import { clientIp, ipRateLimit } from '@/lib/security/rate-limit';
import type { PlanTier } from '@/config/pricing';
import {
  apiLimitsForPlan,
  hasScope,
  looksLikeApiKey,
  secondsToNextMonth,
  type ApiPlanLimits,
  type ApiScope,
} from './public-core';

export const runtime = 'nodejs';

const PLATFORM_ORG_SLUG = 'zreela-platform'; // same org as credits/server.ts
const RATE_KEY = 'public_api_rate_v1';
const USAGE_KEY = 'public_api_usage_v1';

export function hashApiKey(rawKey: string): string {
  return crypto.createHash('sha256').update(rawKey.trim()).digest('hex');
}

// ---------------------------------------------------------------------
// Responses
// ---------------------------------------------------------------------

const CORS_HEADERS: Record<string, string> = {
  // Bearer-key API: no cookies are read, so any origin may call it.
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, POST, PATCH, DELETE, OPTIONS',
  'Access-Control-Allow-Headers': 'Authorization, Content-Type, X-Api-Key',
  'Access-Control-Expose-Headers':
    'X-RateLimit-Limit, X-RateLimit-Remaining, X-RateLimit-Reset, Retry-After',
  'Access-Control-Max-Age': '86400',
};

export function corsPreflight(): NextResponse {
  return new NextResponse(null, { status: 204, headers: CORS_HEADERS });
}

export function apiError(
  status: number,
  code: string,
  message: string,
  headers: Record<string, string> = {}
): NextResponse {
  return NextResponse.json(
    { success: false, data: null, error: message, code },
    { status, headers: { ...CORS_HEADERS, ...headers } }
  );
}

export function apiOk(data: unknown, status = 200, meta?: Record<string, unknown>): NextResponse {
  return NextResponse.json(
    { success: true, data, ...(meta ? { meta } : {}), error: null },
    { status, headers: CORS_HEADERS }
  );
}

// ---------------------------------------------------------------------
// Platform document (rate + usage state)
// ---------------------------------------------------------------------

async function platformOrgId(): Promise<string> {
  const supabase = createServiceClient();
  const { data: existing } = await supabase
    .from('organizations')
    .select('id')
    .eq('slug', PLATFORM_ORG_SLUG)
    .maybeSingle();
  if (existing?.id) return existing.id as string;
  const { data: created, error } = await supabase
    .from('organizations')
    .insert({ name: 'Zreela Platform', slug: PLATFORM_ORG_SLUG })
    .select('id')
    .single();
  if (error || !created) throw new Error('platform store unavailable');
  return created.id as string;
}

async function readFlags(): Promise<Record<string, unknown>> {
  const supabase = createServiceClient();
  const orgId = await platformOrgId();
  const { data } = await supabase
    .from('feature_flags')
    .select('flags')
    .eq('organization_id', orgId)
    .maybeSingle();
  return (data?.flags ?? {}) as Record<string, unknown>;
}

async function writeFlagsKey(key: string, value: unknown): Promise<void> {
  const supabase = createServiceClient();
  const orgId = await platformOrgId();
  const { error: rpcError } = await supabase.rpc('zreela_platform_flags_set', {
    p_org: orgId,
    p_key: key,
    p_value: value,
  });
  if (!rpcError) return;
  if (!isMissingRpc(rpcError)) throw new Error('platform store write failed');
  const { data } = await supabase
    .from('feature_flags')
    .select('flags')
    .eq('organization_id', orgId)
    .maybeSingle();
  const flags = { ...((data?.flags ?? {}) as Record<string, unknown>), [key]: value };
  const { error } = await supabase
    .from('feature_flags')
    .upsert({ organization_id: orgId, flags }, { onConflict: 'organization_id' });
  if (error) throw new Error('platform store write failed');
}

// ---------------------------------------------------------------------
// Auth + metering
// ---------------------------------------------------------------------

export interface ApiContext {
  organizationId: string;
  keyId: string;
  keyName: string;
  scopes: ApiScope[];
  plan: PlanTier;
  limits: ApiPlanLimits;
}

interface RateBucket {
  windowStart: number;
  count: number;
}

interface OrgUsage {
  period: string; // YYYY-MM (UTC)
  total: number;
  byKey: Record<string, number>;
  byRoute: Record<string, number>;
}

function periodOf(d = new Date()): string {
  return d.toISOString().slice(0, 7);
}

function extractKey(request: NextRequest): string | null {
  const auth = request.headers.get('authorization');
  if (auth && /^Bearer\s+/i.test(auth)) return auth.replace(/^Bearer\s+/i, '').trim();
  const header = request.headers.get('x-api-key');
  return header ? header.trim() : null;
}

export async function getApiUsage(organizationId: string): Promise<{
  period: string;
  requestsThisMonth: number;
  byRoute: Record<string, number>;
}> {
  const supabase = createServiceClient();
  const { data: rows, error } = await supabase
    .from('zreela_api_usage')
    .select('total, by_route')
    .eq('organization_id', organizationId)
    .eq('period', periodOf())
    .maybeSingle();
  if (!error && rows) {
    return {
      period: periodOf(),
      requestsThisMonth: Number(rows.total) || 0,
      byRoute: (rows.by_route as Record<string, number>) ?? {},
    };
  }
  const flags = await readFlags();
  const doc = (flags[USAGE_KEY] as Record<string, OrgUsage>) ?? {};
  const rec = doc[organizationId];
  if (!rec || rec.period !== periodOf()) {
    return { period: periodOf(), requestsThisMonth: 0, byRoute: {} };
  }
  return {
    period: rec.period,
    requestsThisMonth: rec.total,
    byRoute: rec.byRoute ?? {},
  };
}

/**
 * Run a public API handler behind key auth, scope, rate limit and the
 * monthly quota. `route` is a stable label for usage counting, e.g.
 * "POST /v1/stories".
 */
export async function withPublicApi(
  request: NextRequest,
  options: { scope: ApiScope; route: string },
  handler: (ctx: ApiContext) => Promise<NextResponse>
): Promise<NextResponse> {
  if (!isSupabaseConfigured()) {
    if (isProduction()) {
      return apiError(503, 'api_unavailable', 'The API is not available right now. Please try again later.');
    }
    return apiError(503, 'api_unavailable', 'The API needs the account backend configured.');
  }

  const rawKey = extractKey(request);
  if (!rawKey || !looksLikeApiKey(rawKey)) {
    return apiError(
      401,
      'missing_api_key',
      'Send your API key as "Authorization: Bearer <key>". Create one in your dashboard under Developer.',
      { 'WWW-Authenticate': 'Bearer' }
    );
  }

  try {
    const supabase = createServiceClient();
    const { data: keyRow } = await supabase
      .from('api_keys')
      .select('id, organization_id, name, scopes')
      .eq('hashed_key', hashApiKey(rawKey))
      .maybeSingle();

    if (!keyRow) {
      // Throttle key guessing per IP (audit M2): after 30 invalid
      // keys a minute from one address, further attempts wait.
      const guess = ipRateLimit(`v1-invalid-key:${clientIp(request)}`, 30, 60_000);
      if (!guess.allowed) {
        return apiError(429, 'rate_limited', 'Too many invalid API keys from this address. Wait a minute and try again.', {
          'Retry-After': String(guess.retryAfterSeconds),
        });
      }
      return apiError(401, 'invalid_api_key', 'That API key is not valid. Check the key or create a new one in your dashboard under Developer.', {
        'WWW-Authenticate': 'Bearer',
      });
    }

    if (!hasScope(keyRow.scopes, options.scope)) {
      return apiError(
        403,
        'insufficient_scope',
        `This key does not have the "${options.scope}" scope. Create a key with that scope in your dashboard under Developer.`
      );
    }

    const organizationId = keyRow.organization_id as string;
    const plan = await getOrgPlan(organizationId);
    const limits = apiLimitsForPlan(plan.id);
    const now = Date.now();
    const windowMs = 60_000;

    // --- atomic per-key rate limit + monthly quota (post-migration) ---
    const { data: hitRows, error: hitError } = await supabase.rpc('zreela_api_hit', {
      p_key_id: String(keyRow.id),
      p_org: organizationId,
      p_period: periodOf(),
      p_route: options.route,
      p_rpm: limits.requestsPerMinute,
      p_monthly: limits.requestsPerMonth,
    });
    if (!hitError) {
      const hit = Array.isArray(hitRows) ? hitRows[0] : hitRows;
      const windowStartMs = hit?.window_start ? new Date(hit.window_start).getTime() : now;
      const resetSeconds = Math.max(1, Math.ceil((windowStartMs + windowMs - now) / 1000));
      const rateHeaders: Record<string, string> = {
        'X-RateLimit-Limit': String(limits.requestsPerMinute),
        'X-RateLimit-Remaining': String(
          Math.max(0, limits.requestsPerMinute - (Number(hit?.rate_count) || 0))
        ),
        'X-RateLimit-Reset': String(Math.ceil((windowStartMs + windowMs) / 1000)),
      };
      if (!hit?.allowed && hit?.reason === 'rate') {
        return apiError(
          429,
          'rate_limited',
          'Too many requests for this key. Wait for the rate-limit window to reset and try again.',
          { ...rateHeaders, 'Retry-After': String(resetSeconds) }
        );
      }
      if (!hit?.allowed) {
        return apiError(
          429,
          'monthly_quota_exceeded',
          `Your ${plan.name} plan includes ${limits.requestsPerMonth.toLocaleString('en-NG')} API requests a month and this month's allowance is used up. It resets next month, or upgrade your plan for a higher allowance.`,
          { ...rateHeaders, 'Retry-After': String(secondsToNextMonth()) }
        );
      }
      return await runHandler(supabase, keyRow, organizationId, plan, limits, handler, rateHeaders);
    }
    if (!isMissingRpc(hitError)) throw new Error('api metering failed');

    // --- legacy fallback until the lock-down migration is applied ---
    const flags = await readFlags();
    const rateDoc: Record<string, RateBucket> = {
      ...((flags[RATE_KEY] as Record<string, RateBucket>) ?? {}),
    };
    let bucket = rateDoc[keyRow.id as string];
    if (!bucket || now - bucket.windowStart >= windowMs) {
      bucket = { windowStart: now, count: 0 };
    }
    bucket.count += 1;
    rateDoc[keyRow.id as string] = bucket;
    for (const k of Object.keys(rateDoc)) {
      if (now - rateDoc[k].windowStart >= windowMs * 10) delete rateDoc[k];
    }
    await writeFlagsKey(RATE_KEY, rateDoc);

    const resetSeconds = Math.max(1, Math.ceil((bucket.windowStart + windowMs - now) / 1000));
    const rateHeaders: Record<string, string> = {
      'X-RateLimit-Limit': String(limits.requestsPerMinute),
      'X-RateLimit-Remaining': String(Math.max(0, limits.requestsPerMinute - bucket.count)),
      'X-RateLimit-Reset': String(Math.ceil((bucket.windowStart + windowMs) / 1000)),
    };

    if (bucket.count > limits.requestsPerMinute) {
      return apiError(
        429,
        'rate_limited',
        'Too many requests for this key. Wait for the rate-limit window to reset and try again.',
        { ...rateHeaders, 'Retry-After': String(resetSeconds) }
      );
    }

    const usageDoc: Record<string, OrgUsage> = {
      ...((flags[USAGE_KEY] as Record<string, OrgUsage>) ?? {}),
    };
    let usage = usageDoc[organizationId];
    if (!usage || usage.period !== periodOf()) {
      usage = { period: periodOf(), total: 0, byKey: {}, byRoute: {} };
    }
    if (usage.total >= limits.requestsPerMonth) {
      return apiError(
        429,
        'monthly_quota_exceeded',
        `Your ${plan.name} plan includes ${limits.requestsPerMonth.toLocaleString('en-NG')} API requests a month and this month's allowance is used up. It resets next month, or upgrade your plan for a higher allowance.`,
        { ...rateHeaders, 'Retry-After': String(secondsToNextMonth()) }
      );
    }
    usage.total += 1;
    usage.byKey[keyRow.id as string] = (usage.byKey[keyRow.id as string] ?? 0) + 1;
    usage.byRoute[options.route] = (usage.byRoute[options.route] ?? 0) + 1;
    usageDoc[organizationId] = usage;
    await writeFlagsKey(USAGE_KEY, usageDoc);

    return await runHandler(supabase, keyRow, organizationId, plan, limits, handler, rateHeaders);
  } catch (err) {
    console.error('Public API error:', err);
    return apiError(500, 'server_error', 'Something went wrong on our side. Please try again.');
  }
}

async function runHandler(
  supabase: ReturnType<typeof createServiceClient>,
  keyRow: { id: unknown; name: unknown; scopes: unknown },
  organizationId: string,
  plan: PlanTier,
  limits: ApiPlanLimits,
  handler: (ctx: ApiContext) => Promise<NextResponse>,
  rateHeaders: Record<string, string>
): Promise<NextResponse> {
  // Last-used stamp (best effort; never blocks the request).
  await supabase
    .from('api_keys')
    .update({ last_used_at: new Date().toISOString() })
    .eq('id', keyRow.id as string)
    .then(() => undefined, () => undefined);

  const ctx: ApiContext = {
    organizationId,
    keyId: keyRow.id as string,
    keyName: keyRow.name as string,
    scopes: (keyRow.scopes as ApiScope[]) ?? [],
    plan,
    limits,
  };

  const response = await handler(ctx);
  for (const [name, value] of Object.entries({ ...CORS_HEADERS, ...rateHeaders })) {
    response.headers.set(name, value);
  }
  return response;
}

/** Plan-feature gate with an honest upgrade message. */
export function planGateError(ctx: ApiContext, featureLabel: string): NextResponse {
  return apiError(
    403,
    'plan_upgrade_required',
    `${featureLabel} is not included in your ${ctx.plan.name} plan. Upgrade your plan to use it through the API — see /pricing. Paid plans are activated after confirmed payment.`
  );
}

export function creditsError(poolLabel: string): NextResponse {
  return apiError(
    402,
    'insufficient_credits',
    `Your plan's ${poolLabel} credits for this period are used up. Nothing was charged. Credits reset next period, or upgrade your plan for a larger allowance — see /pricing.`
  );
}
