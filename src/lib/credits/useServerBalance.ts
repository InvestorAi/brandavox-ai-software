'use client';

// Zreela — server credit balance hook (GET /api/credits).
// Overview/Settings/Story previously read a browser-localStorage ledger
// that drifted from the real server balance and let Settings "switch
// plan" locally. Every surface now reads the same server ledger the
// API enforces (src/lib/credits/server.ts). Balance is undefined while
// loading and null when unavailable — never an invented figure.

import { useCallback, useEffect, useState } from 'react';
import { getPlan, type CreditPools, type PlanId, type PlanTier } from '@/config/pricing';

export interface ServerBalance {
  planId: string;
  planName: string;
  period: string;
  allowance: CreditPools;
  used: CreditPools;
  remaining: CreditPools;
}

export function useServerBalance() {
  const [balance, setBalance] = useState<ServerBalance | null | undefined>(undefined);

  const refresh = useCallback(async () => {
    try {
      const res = await fetch('/api/credits');
      const json = await res.json().catch(() => null);
      setBalance(res.ok && json?.success && json.data ? (json.data as ServerBalance) : null);
    } catch {
      setBalance(null);
    }
  }, []);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  const plan: PlanTier | null = balance ? getPlan(balance.planId as PlanId) : null;

  return { balance, plan, refresh };
}

export type FeatureKey = keyof PlanTier['features'];

/** Client-side pre-check against the server balance. When the balance
 *  could not be loaded, returns true and lets the server enforce. */
export function canAfford(
  balance: ServerBalance | null | undefined,
  cost: Partial<CreditPools>,
  feature?: FeatureKey,
): boolean {
  if (!balance) return true;
  if (feature && !getPlan(balance.planId as PlanId).features[feature]) return false;
  return (
    (cost.text ?? 0) <= balance.remaining.text &&
    (cost.images ?? 0) <= balance.remaining.images &&
    (cost.renders ?? 0) <= balance.remaining.renders
  );
}
