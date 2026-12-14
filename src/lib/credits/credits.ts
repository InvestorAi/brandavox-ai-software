// Credit metering & plan gating — Phase 1 (client-side ledger)
// Location: src/lib/credits/credits.ts
//
// Phase 1 scope, stated honestly: balances live in the browser (localStorage)
// and are seeded from the placeholder plan config in src/config/pricing.ts.
// This gives the product real metering behaviour — actions check and deduct
// before they run — but it is NOT billing enforcement. Server-side balances
// and payment collection arrive with the payments phase (PRD §8/§10), at
// which point this module's interface (getState/consume/canUseFeature)
// is kept and only the storage backend changes.

'use client';

import { CREDIT_COSTS, PLANS, getPlan, type CreditPools, type PlanId, type PlanTier } from '@/config/pricing';

const STORAGE_KEY = 'zreela.credits.v1';

/** Live default: a fresh account starts on Free. Paid plans come from
 * real billing state, never from a sandbox default (2026-12-14). */
export const DEFAULT_PLAN: PlanId = 'free';

export interface CreditState {
  planId: PlanId;
  used: CreditPools;
  updatedAt: string;
}

const zeroUsage = (): CreditPools => ({ text: 0, images: 0, renders: 0 });

export function loadCreditState(): CreditState {
  if (typeof window === 'undefined') {
    return { planId: DEFAULT_PLAN, used: zeroUsage(), updatedAt: new Date().toISOString() };
  }
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as CreditState;
      if (parsed && typeof parsed.planId === 'string' && parsed.used) return parsed;
    }
  } catch {
    // corrupted storage falls through to a fresh state
  }
  return { planId: DEFAULT_PLAN, used: zeroUsage(), updatedAt: new Date().toISOString() };
}

export function saveCreditState(state: CreditState): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // storage unavailable (private mode) — metering becomes session-only
  }
}

export function remaining(state: CreditState): CreditPools {
  const allowance = getPlan(state.planId).credits;
  return {
    text: Math.max(0, allowance.text - state.used.text),
    images: Math.max(0, allowance.images - state.used.images),
    renders: Math.max(0, allowance.renders - state.used.renders),
  };
}

export type FeatureKey = keyof PlanTier['features'];

export function canUseFeature(state: CreditState, feature: FeatureKey): boolean {
  return getPlan(state.planId).features[feature];
}

/**
 * Attempt to deduct a metered action. Returns the updated state on success,
 * or null when the plan gate or the pool balance refuses the action.
 * Callers must persist the returned state with saveCreditState().
 */
export function consume(
  state: CreditState,
  cost: Partial<CreditPools>,
  feature?: FeatureKey
): CreditState | null {
  if (feature && !canUseFeature(state, feature)) return null;
  const left = remaining(state);
  if (
    (cost.text ?? 0) > left.text ||
    (cost.images ?? 0) > left.images ||
    (cost.renders ?? 0) > left.renders
  ) {
    return null;
  }
  return {
    ...state,
    used: {
      text: state.used.text + (cost.text ?? 0),
      images: state.used.images + (cost.images ?? 0),
      renders: state.used.renders + (cost.renders ?? 0),
    },
    updatedAt: new Date().toISOString(),
  };
}

export const COSTS = CREDIT_COSTS;
export { PLANS, getPlan };
export type { CreditPools, PlanId, PlanTier };
