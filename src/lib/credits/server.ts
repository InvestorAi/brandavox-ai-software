// Zreela — server-side credit metering & rate limiting for the story
// pipeline (story create, storyboard generation, render enqueue).
// Location: src/lib/credits/server.ts
//
// Until now the only credit ledger lived in the browser (localStorage —
// see src/lib/credits/credits.ts), so the API enforced nothing: any
// signed-in account could create, generate and queue renders without a
// ceiling (security sweep 2026-12-09, finding N2). This module is the
// server-side counterpart: same plan ladder and costs as
// src/config/pricing.ts, with balances held server-side and checked
// before cost-bearing work runs.
//
// Storage: usage and rate-limit state live in the platform
// organisation's feature_flags document (the same memberless org that
// holds the platform secrets — see src/lib/platform/secrets.ts), under
// reserved keys. No end user can read or reset them: row-level security
// scopes feature_flags to the caller's own organisation, and the
// platform org has no members. All access here goes through the
// service-role client from server code only.
//
// Periods are calendar months (UTC). Paid plans roll their unused
// allowance into the next month once, capped at one month of allowance,
// per the pricing config; the Free plan does not roll over.
//
// Route contract (audit 2026-12-13, H2): reserve before expensive
// work, refund on failure. Reservation is atomic in Postgres
// (migration 20261213000001_security_lockdown.sql: row-locked
// zreela_credit_reserve / zreela_rate_hit / zreela_free_cap_reserve),
// so parallel requests can no longer lose each other's usage or
// slip past the free cap. Until that migration is applied the RPCs
// do not exist and this module falls back to the legacy platform
// document — functional, but with the old race window. Applying the
// migration is what switches metering to atomic.
//
// Local development posture mirrors src/lib/story/access.ts: with no
// backend configured, metering is a no-op and every action is allowed.

import { createServiceClient } from '@/lib/supabase/service';
import { isSupabaseConfigured } from '@/lib/supabase/config';
import {
  getPlan,
  type CreditPools,
  type PlanId,
  type PlanTier,
} from '@/config/pricing';

const PLATFORM_ORG_SLUG = 'zreela-platform'; // same org as src/lib/platform/secrets.ts
const USAGE_KEY = 'credit_usage_v1';
const RATE_KEY = 'rate_limits_v1';

const zeroPools = (): CreditPools => ({ text: 0, images: 0, renders: 0 });
const POOL_NAMES: (keyof CreditPools)[] = ['text', 'images', 'renders'];

// ---------------------------------------------------------------------
// Platform document access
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
  if (error || !created) {
    throw new Error(`platform org setup failed: ${error?.message ?? 'unknown'}`);
  }
  return created.id as string;
}

async function readPlatformFlags(): Promise<Record<string, unknown>> {
  const supabase = createServiceClient();
  const orgId = await platformOrgId();
  const { data } = await supabase
    .from('feature_flags')
    .select('flags')
    .eq('organization_id', orgId)
    .maybeSingle();
  return (data?.flags ?? {}) as Record<string, unknown>;
}

async function writePlatformFlagsKey(key: string, value: unknown): Promise<void> {
  const supabase = createServiceClient();
  const orgId = await platformOrgId();
  // Atomic single-key merge under a row lock (post-migration), so a
  // ledger write can never clobber the encrypted provider keys that
  // share this document, or vice versa.
  const { error: rpcError } = await supabase.rpc('zreela_platform_flags_set', {
    p_org: orgId,
    p_key: key,
    p_value: value,
  });
  if (!rpcError) return;
  if (!isMissingRpc(rpcError)) {
    console.error('zreela_platform_flags_set failed, using direct upsert:', rpcError.code, rpcError.message);
  }
  const { data } = await supabase
    .from('feature_flags')
    .select('flags')
    .eq('organization_id', orgId)
    .maybeSingle();
  const flags = { ...((data?.flags ?? {}) as Record<string, unknown>), [key]: value };
  const { error } = await supabase
    .from('feature_flags')
    .upsert({ organization_id: orgId, flags }, { onConflict: 'organization_id' });
  if (error) throw new Error('credit store write failed');
}

/** True when the atomic-metering migration has not been applied yet. */
export function isMissingRpc(error: { code?: string; message?: string } | null): boolean {
  if (!error) return false;
  return (
    error.code === 'PGRST202' ||
    error.code === '42883' ||
    /could not find the function|function .* does not exist/i.test(error.message ?? '')
  );
}

function poolsFrom(raw: unknown): CreditPools {
  const r = (raw ?? {}) as Record<string, unknown>;
  return {
    text: Math.max(0, Number(r.text) || 0),
    images: Math.max(0, Number(r.images) || 0),
    renders: Math.max(0, Number(r.renders) || 0),
  };
}

// ---------------------------------------------------------------------
// Plans
// ---------------------------------------------------------------------

/** Plan ids used by the pre-2026-12 registration ladder. */
const LEGACY_PLAN_ALIASES: Record<string, PlanId> = {
  professional: 'creator',
};

export async function getOrgPlan(organizationId: string): Promise<PlanTier> {
  const supabase = createServiceClient();
  const { data } = await supabase
    .from('organizations')
    .select('plan')
    .eq('id', organizationId)
    .maybeSingle();
  const raw = String(data?.plan ?? 'free').toLowerCase();
  return getPlan(LEGACY_PLAN_ALIASES[raw] ?? (raw as PlanId));
}

// ---------------------------------------------------------------------
// Usage periods
// ---------------------------------------------------------------------

interface OrgUsage {
  period: string; // 'YYYY-MM' (UTC)
  carried: CreditPools; // rollover allowance carried into this period
  used: CreditPools;
  updatedAt: string;
}

type UsageDoc = Record<string, OrgUsage>;

function periodOf(d = new Date()): string {
  return d.toISOString().slice(0, 7);
}

function previousPeriod(period: string): string {
  const [y, m] = period.split('-').map(Number);
  return new Date(Date.UTC(y, m - 2, 1)).toISOString().slice(0, 7);
}

/** Bring a stored record into the current period, applying rollover. */
function rollRecord(plan: PlanTier, rec: OrgUsage | undefined, now = new Date()): OrgUsage {
  const period = periodOf(now);
  if (!rec) {
    return { period, carried: zeroPools(), used: zeroPools(), updatedAt: now.toISOString() };
  }
  if (rec.period === period) return rec;
  const carried = zeroPools();
  if (plan.priceNgnMonthly > 0 && rec.period === previousPeriod(period)) {
    for (const pool of POOL_NAMES) {
      const unused = Math.max(
        0,
        plan.credits[pool] + (rec.carried?.[pool] ?? 0) - (rec.used?.[pool] ?? 0)
      );
      carried[pool] = Math.min(unused, plan.credits[pool]);
    }
  }
  return { period, carried, used: zeroPools(), updatedAt: now.toISOString() };
}

export interface CreditBalance {
  planId: PlanId;
  planName: string;
  period: string;
  allowance: CreditPools;
  used: CreditPools;
  remaining: CreditPools;
}

function toBalance(plan: PlanTier, rec: OrgUsage): CreditBalance {
  const allowance: CreditPools = {
    text: plan.credits.text + rec.carried.text,
    images: plan.credits.images + rec.carried.images,
    renders: plan.credits.renders + rec.carried.renders,
  };
  return {
    planId: plan.id,
    planName: plan.name,
    period: rec.period,
    allowance,
    used: { ...rec.used },
    remaining: {
      text: Math.max(0, allowance.text - rec.used.text),
      images: Math.max(0, allowance.images - rec.used.images),
      renders: Math.max(0, allowance.renders - rec.used.renders),
    },
  };
}

async function rpcCreditStatus(
  organizationId: string,
  period: string
): Promise<{ used: CreditPools; carried: CreditPools } | null | 'unavailable'> {
  const supabase = createServiceClient();
  const { data, error } = await supabase.rpc('zreela_credit_status', {
    p_org: organizationId,
    p_period: period,
  });
  if (error) {
    if (!isMissingRpc(error)) {
      console.error('zreela_credit_status failed, using legacy metering:', error.code, error.message);
    }
    return 'unavailable';
  }
  const row = Array.isArray(data) ? data[0] : data;
  if (!row) return null;
  return { used: poolsFrom(row.used), carried: poolsFrom(row.carried) };
}

async function loadUsage(
  organizationId: string
): Promise<{ plan: PlanTier; doc: UsageDoc; rec: OrgUsage; atomic: boolean }> {
  const plan = await getOrgPlan(organizationId);
  const period = periodOf();
  const status = await rpcCreditStatus(organizationId, period);
  if (status && status !== 'unavailable') {
    return {
      plan,
      doc: {},
      atomic: true,
      rec: { period, carried: status.carried, used: status.used, updatedAt: new Date().toISOString() },
    };
  }
  const flags = await readPlatformFlags();
  const doc = { ...((flags[USAGE_KEY] as UsageDoc) ?? {}) };
  if (status === null) {
    // Atomic store exists but has no row for this period yet. Carry
    // rollover from last period's atomic row when there is one;
    // otherwise the legacy record seeds carried + initial usage.
    const prev = await rpcCreditStatus(organizationId, previousPeriod(period));
    if (prev && prev !== 'unavailable') {
      const carried = zeroPools();
      if (plan.priceNgnMonthly > 0) {
        for (const pool of POOL_NAMES) {
          const unused = Math.max(0, plan.credits[pool] + prev.carried[pool] - prev.used[pool]);
          carried[pool] = Math.min(unused, plan.credits[pool]);
        }
      }
      return {
        plan, doc, atomic: true,
        rec: { period, carried, used: zeroPools(), updatedAt: new Date().toISOString() },
      };
    }
    return { plan, doc, rec: rollRecord(plan, doc[organizationId]), atomic: true };
  }
  return { plan, doc, rec: rollRecord(plan, doc[organizationId]), atomic: false };
}

/** Current server-side balance, or null in local (unconfigured) mode. */
export async function getCreditBalance(
  organizationId: string
): Promise<CreditBalance | null> {
  if (!isSupabaseConfigured()) return null;
  const { plan, rec } = await loadUsage(organizationId);
  return toBalance(plan, rec);
}

/**
 * Pre-flight check: does the organisation's remaining balance cover the
 * cost? Returns null in local mode (always allowed) and otherwise
 * whether the action may proceed, with the balance either way.
 */
export async function checkCredits(
  organizationId: string,
  cost: Partial<CreditPools>
): Promise<{ sufficient: boolean; balance: CreditBalance } | null> {
  if (!isSupabaseConfigured()) return null;
  const { plan, rec } = await loadUsage(organizationId);
  const balance = toBalance(plan, rec);
  const sufficient = POOL_NAMES.every(
    (pool) => (cost[pool] ?? 0) <= balance.remaining[pool]
  );
  return { sufficient, balance };
}

/**
 * Reserve credits BEFORE cost-bearing work (audit H2). Atomic in
 * Postgres once the lock-down migration is applied: parallel
 * requests serialise on the usage row, so the balance can never be
 * overspent by racing check-then-charge calls. Callers refund with
 * refundCredits() when the work fails. Returns null in local mode
 * (always allowed).
 */
export async function reserveCredits(
  organizationId: string,
  cost: Partial<CreditPools>
): Promise<{ sufficient: boolean; balance: CreditBalance } | null> {
  if (!isSupabaseConfigured()) return null;
  const { plan, doc, rec, atomic } = await loadUsage(organizationId);
  if (atomic) {
    const supabase = createServiceClient();
    const { data, error } = await supabase.rpc('zreela_credit_reserve', {
      p_org: organizationId,
      p_period: rec.period,
      p_allowance: plan.credits,
      p_carried: rec.carried,
      p_cost: { text: cost.text ?? 0, images: cost.images ?? 0, renders: cost.renders ?? 0 },
      p_initial_used: rec.used,
    });
    if (!error) {
      const row = Array.isArray(data) ? data[0] : data;
      const next: OrgUsage = {
        period: rec.period,
        carried: poolsFrom(row?.carried ?? rec.carried),
        used: poolsFrom(row?.used ?? rec.used),
        updatedAt: new Date().toISOString(),
      };
      return { sufficient: Boolean(row?.sufficient), balance: toBalance(plan, next) };
    }
    if (!isMissingRpc(error)) {
      console.error('zreela_credit_reserve failed, using legacy metering:', error.code, error.message);
    }
    // Atomic RPC unavailable or erroring: legacy path below.
  }
  const balance = toBalance(plan, rec);
  const sufficient = POOL_NAMES.every((pool) => (cost[pool] ?? 0) <= balance.remaining[pool]);
  if (!sufficient) return { sufficient, balance };
  rec.used = {
    text: rec.used.text + (cost.text ?? 0),
    images: rec.used.images + (cost.images ?? 0),
    renders: rec.used.renders + (cost.renders ?? 0),
  };
  rec.updatedAt = new Date().toISOString();
  doc[organizationId] = rec;
  await writePlatformFlagsKey(USAGE_KEY, doc);
  return { sufficient, balance: toBalance(plan, rec) };
}

/**
 * Record usage unconditionally (kept for callers that meter after
 * the fact). Prefer reserveCredits() before work + refund on
 * failure. Returns the new balance, or null in local mode.
 */
export async function chargeCredits(
  organizationId: string,
  cost: Partial<CreditPools>
): Promise<CreditBalance | null> {
  if (!isSupabaseConfigured()) return null;
  const { plan, doc, rec, atomic } = await loadUsage(organizationId);
  if (atomic) {
    const supabase = createServiceClient();
    const huge = { text: 1e15, images: 1e15, renders: 1e15 };
    const { data, error } = await supabase.rpc('zreela_credit_reserve', {
      p_org: organizationId,
      p_period: rec.period,
      p_allowance: huge,
      p_carried: rec.carried,
      p_cost: { text: cost.text ?? 0, images: cost.images ?? 0, renders: cost.renders ?? 0 },
      p_initial_used: rec.used,
    });
    if (!error) {
      const row = Array.isArray(data) ? data[0] : data;
      return toBalance(plan, {
        period: rec.period,
        carried: poolsFrom(row?.carried ?? rec.carried),
        used: poolsFrom(row?.used ?? rec.used),
        updatedAt: new Date().toISOString(),
      });
    }
    if (!isMissingRpc(error)) {
      console.error('zreela_credit_reserve (charge) failed, using legacy metering:', error.code, error.message);
    }
  }
  rec.used = {
    text: rec.used.text + (cost.text ?? 0),
    images: rec.used.images + (cost.images ?? 0),
    renders: rec.used.renders + (cost.renders ?? 0),
  };
  rec.updatedAt = new Date().toISOString();
  doc[organizationId] = rec;
  await writePlatformFlagsKey(USAGE_KEY, doc);
  return toBalance(plan, rec);
}

/** Best-effort give-back (failed work after a reservation, failed renders). */
export async function refundCredits(
  organizationId: string,
  cost: Partial<CreditPools>
): Promise<void> {
  if (!isSupabaseConfigured()) return;
  try {
    const supabase = createServiceClient();
    const { error } = await supabase.rpc('zreela_credit_refund', {
      p_org: organizationId,
      p_period: periodOf(),
      p_cost: { text: cost.text ?? 0, images: cost.images ?? 0, renders: cost.renders ?? 0 },
    });
    if (!error) return;
    if (!isMissingRpc(error)) return;
    const { doc, rec } = await loadUsage(organizationId);
    if (rec.period !== periodOf()) return; // only same-period refunds
    rec.used = {
      text: Math.max(0, rec.used.text - (cost.text ?? 0)),
      images: Math.max(0, rec.used.images - (cost.images ?? 0)),
      renders: Math.max(0, rec.used.renders - (cost.renders ?? 0)),
    };
    rec.updatedAt = new Date().toISOString();
    doc[organizationId] = rec;
    await writePlatformFlagsKey(USAGE_KEY, doc);
  } catch {
    // Refunds never break the caller's flow.
  }
}

// ---------------------------------------------------------------------
// Rate limiting (fixed window, per organisation)
// ---------------------------------------------------------------------

export type MeteredAction = 'story-create' | 'storyboard' | 'render' | 'image-generate' | 'translation' | 'translation-daily' | 'voice';

const RATE_LIMITS: Record<MeteredAction, { limit: number; windowMs: number }> = {
  'story-create': { limit: 6, windowMs: 60_000 },
  storyboard: { limit: 4, windowMs: 60_000 },
  render: { limit: 6, windowMs: 60_000 },
  'image-generate': { limit: 4, windowMs: 60_000 },
  translation: { limit: 10, windowMs: 60_000 },
  'translation-daily': { limit: 20, windowMs: 86_400_000 },
  voice: { limit: 10, windowMs: 60_000 },
};

interface RateBucket {
  windowStart: number;
  count: number;
}

type RateDoc = Record<string, RateBucket>;

export async function checkRateLimit(
  organizationId: string,
  action: MeteredAction
): Promise<{ allowed: boolean; retryAfterSeconds: number }> {
  if (!isSupabaseConfigured()) return { allowed: true, retryAfterSeconds: 0 };
  const { limit, windowMs } = RATE_LIMITS[action];
  // Atomic bucket (post-migration): one upsert, no lost increments.
  const supabase = createServiceClient();
  const { data, error } = await supabase.rpc('zreela_rate_hit', {
    p_key: `${organizationId}:${action}`,
    p_limit: limit,
    p_window_seconds: Math.round(windowMs / 1000),
  });
  if (!error) {
    const row = Array.isArray(data) ? data[0] : data;
    return {
      allowed: Boolean(row?.allowed),
      retryAfterSeconds: Number(row?.retry_after_seconds) || 60,
    };
  }
  if (!isMissingRpc(error)) {
    console.error('zreela_rate_hit failed, using legacy rate limiting:', error.code, error.message);
  }
  const now = Date.now();
  const flags = await readPlatformFlags();
  const doc: RateDoc = { ...((flags[RATE_KEY] as RateDoc) ?? {}) };
  const key = `${organizationId}:${action}`;
  let bucket = doc[key];
  if (!bucket || now - bucket.windowStart >= windowMs) {
    bucket = { windowStart: now, count: 0 };
  }
  bucket.count += 1;
  doc[key] = bucket;
  // Prune long-dead buckets so the shared document stays small.
  for (const k of Object.keys(doc)) {
    if (now - doc[k].windowStart >= windowMs * 10) delete doc[k];
  }
  await writePlatformFlagsKey(RATE_KEY, doc);
  if (bucket.count > limit) {
    return {
      allowed: false,
      retryAfterSeconds: Math.max(1, Math.ceil((bucket.windowStart + windowMs - now) / 1000)),
    };
  }
  return { allowed: true, retryAfterSeconds: 0 };
}

// ---------------------------------------------------------------------
// Free-plan image generation guardrail (owner-approved 2026-12-11)
// ---------------------------------------------------------------------
//
// The image provider balance behind Zreela is finite and shared across
// every workspace. Without a ceiling, a handful of new Free accounts
// could drain it in a day and every later user would meet a refusal.
// This guardrail caps FREE-plan image generation globally per day
// (Africa/Lagos), counted in the same platform document as the credit
// ledger — never in memory, so restarts and multiple instances share
// one count. Paid plans and Super-Admin accounts bypass it entirely.
// A cap-paused request is refused before any provider work and is
// never charged. The owner changes the limit with the
// ZREELA_FREE_IMAGE_DAILY_CAP environment variable (default 40;
// set 0 to pause free generation completely).

const FREE_CAP_KEY = 'free_image_daily_cap_v1';
export const FREE_IMAGE_PAUSED_MESSAGE =
  'Free image generation is paused for today — back tomorrow. Paid plans are unaffected.';

export function freeImageDailyCap(): number {
  const raw = Number(process.env.ZREELA_FREE_IMAGE_DAILY_CAP);
  return Number.isFinite(raw) && raw >= 0 ? Math.floor(raw) : 40;
}

/** Today's date in Africa/Lagos as YYYY-MM-DD (the cap's reset clock). */
function lagosDate(d = new Date()): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Africa/Lagos',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(d);
}

interface FreeCapDoc {
  date: string; // Africa/Lagos YYYY-MM-DD
  used: number;
  updatedAt: string;
}

async function loadFreeCap(): Promise<FreeCapDoc> {
  const flags = await readPlatformFlags();
  const stored = flags[FREE_CAP_KEY] as FreeCapDoc | undefined;
  const today = lagosDate();
  if (!stored || stored.date !== today) {
    return { date: today, used: 0, updatedAt: new Date().toISOString() };
  }
  return { date: today, used: Math.max(0, stored.used || 0), updatedAt: stored.updatedAt };
}

async function isCapExempt(organizationId: string, email?: string | null): Promise<boolean> {
  if (email) {
    const { isPlatformAdmin } = await import('@/lib/platform/secrets');
    if (isPlatformAdmin(email)) return true;
  }
  const plan = await getOrgPlan(organizationId);
  return plan.priceNgnMonthly > 0;
}

export interface FreeCapStatus {
  date: string;
  used: number;
  cap: number;
  remaining: number;
  paused: boolean;
}

/** Today's free-generation usage vs cap (Super Admin display). */
export async function getFreeImageCapStatus(): Promise<FreeCapStatus> {
  const cap = freeImageDailyCap();
  if (!isSupabaseConfigured()) {
    return { date: lagosDate(), used: 0, cap, remaining: cap, paused: cap === 0 };
  }
  const today = lagosDate();
  const supabase = createServiceClient();
  const { data, error } = await supabase.rpc('zreela_free_cap_used', { p_day: today });
  if (!error && typeof data === 'number') {
    return { date: today, used: data, cap, remaining: Math.max(0, cap - data), paused: data >= cap };
  }
  const doc = await loadFreeCap();
  return {
    date: doc.date,
    used: doc.used,
    cap,
    remaining: Math.max(0, cap - doc.used),
    paused: doc.used >= cap,
  };
}

/**
 * Pre-flight: may this organisation generate `count` more free images
 * today? Paid plans and Super Admins always may. Returns the pause
 * message to show when refused.
 */
export async function checkFreeImageCap(
  organizationId: string,
  email: string | null | undefined,
  count = 1
): Promise<{ allowed: boolean; message?: string }> {
  if (!isSupabaseConfigured()) return { allowed: true };
  if (await isCapExempt(organizationId, email)) return { allowed: true };
  const status = await getFreeImageCapStatus();
  if (status.used + count > status.cap) {
    return { allowed: false, message: FREE_IMAGE_PAUSED_MESSAGE };
  }
  return { allowed: true };
}

/** Record successful free generations against today's cap. */
export async function recordFreeImageGeneration(
  organizationId: string,
  email: string | null | undefined,
  count = 1
): Promise<void> {
  if (!isSupabaseConfigured() || count <= 0) return;
  try {
    if (await isCapExempt(organizationId, email)) return;
    const doc = await loadFreeCap();
    doc.used += count;
    doc.updatedAt = new Date().toISOString();
    await writePlatformFlagsKey(FREE_CAP_KEY, doc);
  } catch {
    // Counting must never break a completed generation.
  }
}

/**
 * Reserve `count` free generations against today's cap BEFORE any
 * provider work (audit H2: check-then-record let parallel free
 * generations exceed the cap). Atomic once the lock-down migration
 * is applied; legacy document otherwise. Paid plans and Super
 * Admins are exempt and reserve nothing. Release unused slots with
 * releaseFreeImageCap() when generation fails.
 */
export async function reserveFreeImageCap(
  organizationId: string,
  email: string | null | undefined,
  count = 1
): Promise<{ allowed: boolean; reserved: boolean; message?: string }> {
  if (!isSupabaseConfigured() || count <= 0) return { allowed: true, reserved: false };
  if (await isCapExempt(organizationId, email)) return { allowed: true, reserved: false };
  const cap = freeImageDailyCap();
  const supabase = createServiceClient();
  const { data, error } = await supabase.rpc('zreela_free_cap_reserve', {
    p_day: lagosDate(),
    p_count: count,
    p_cap: cap,
  });
  if (!error) {
    return data === true
      ? { allowed: true, reserved: true }
      : { allowed: false, reserved: false, message: FREE_IMAGE_PAUSED_MESSAGE };
  }
  if (!isMissingRpc(error)) {
    console.error('zreela_free_cap_reserve failed, using legacy cap:', error.code, error.message);
  }
  // Legacy fallback: check and record in one document write.
  const doc = await loadFreeCap();
  if (doc.used + count > cap) {
    return { allowed: false, reserved: false, message: FREE_IMAGE_PAUSED_MESSAGE };
  }
  doc.used += count;
  doc.updatedAt = new Date().toISOString();
  await writePlatformFlagsKey(FREE_CAP_KEY, doc);
  return { allowed: true, reserved: true };
}

/** Give back reserved free-cap slots that went unused (failure paths). */
export async function releaseFreeImageCap(
  organizationId: string,
  email: string | null | undefined,
  count = 1
): Promise<void> {
  if (!isSupabaseConfigured() || count <= 0) return;
  try {
    if (await isCapExempt(organizationId, email)) return;
    const supabase = createServiceClient();
    const { error } = await supabase.rpc('zreela_free_cap_release', {
      p_day: lagosDate(),
      p_count: count,
    });
    if (!error) return;
    if (!isMissingRpc(error)) return;
    const doc = await loadFreeCap();
    doc.used = Math.max(0, doc.used - count);
    doc.updatedAt = new Date().toISOString();
    await writePlatformFlagsKey(FREE_CAP_KEY, doc);
  } catch {
    // Releasing must never break the caller's flow.
  }
}
