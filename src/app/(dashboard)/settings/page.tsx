'use client';

import React from 'react';
import { Check, Coins, Settings as SettingsIcon, X } from 'lucide-react';
import { PLANS, formatNgn } from '@/config/pricing';
import { useServerBalance } from '@/lib/credits/useServerBalance';

const FEATURE_LABELS: Record<string, string> = {
  storyArchitect: 'Story Architect scripts',
  storyboardImages: 'Storyboard images',
  voiceStudio: 'Voice studio',
  voiceCloning: 'Voice cloning',
  renders: 'Finished-video renders',
  translation: 'Script translation',
  nicheLibrary: 'Niche library',
  noWatermark: 'No watermark on images & videos',
};

// Excluded features carry an honest negative label, not just an ✕ icon.
const EXCLUDED_LABELS: Record<string, string> = {
  voiceCloning: 'Voice cloning — coming soon, not included yet',
  translation: 'Script translation — paid plans only',
  noWatermark: 'Zreela watermark on images & videos',
};

function PoolBar({ label, used, total }: { label: string; used: number; total: number }) {
  const pct = total > 0 ? Math.min(100, Math.round((used / total) * 100)) : 0;
  return (
    <div className="space-y-1">
      <div className="flex justify-between text-[11px] font-mono text-text-muted">
        <span className="uppercase tracking-wider">{label}</span>
        <span>{used.toLocaleString()} / {total.toLocaleString()}</span>
      </div>
      <div className="w-full h-1.5 bg-background rounded-full overflow-hidden">
        <div className="h-full bg-accent" style={{ width: `${pct}%` }} />
      </div>
    </div>
  );
}

export default function SettingsPage() {
  // Server ledger only — plan and balance come from GET /api/credits.
  // There is no local plan switch: billing is not connected yet, so
  // plans below are shown for reference with an honest state.
  const { balance, plan } = useServerBalance();
  const credits = balance;

  return (
    <div className="space-y-10">
      <div>
        <h1 className="font-display text-2xl font-bold text-text-primary flex items-center gap-3">
          <SettingsIcon className="w-6 h-6 text-accent" /> Settings
        </h1>
        <p className="text-text-muted text-sm mt-1">Your plan, your credits, and how the studio meters your work.</p>
      </div>

      {credits && plan && (
        <section className="bg-surface border border-border-custom rounded-card p-6 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="font-display text-lg font-semibold text-text-primary flex items-center gap-2">
              <Coins className="w-5 h-5 text-accent" /> Current plan — {plan.name}
            </h2>
            <span className="text-xs font-mono text-text-muted">{formatNgn(plan.priceNgnMonthly)}/month · current plan pricing</span>
          </div>
          <div className="grid md:grid-cols-3 gap-6">
            <PoolBar label="Text credits" used={credits.used.text} total={credits.allowance.text} />
            <PoolBar label="Image credits" used={credits.used.images} total={credits.allowance.images} />
            <PoolBar label="Render credits" used={credits.used.renders} total={credits.allowance.renders} />
          </div>
          <p className="text-xs text-text-muted max-w-2xl">
            These are Zreela's current plan prices. Billing is not connected yet, so plans cannot be switched here — your plan above is the one on your account.
          </p>
        </section>
      )}

      <section className="space-y-4">
        <h2 className="font-display text-lg font-semibold text-text-primary">Plans</h2>
        <div className="grid md:grid-cols-2 xl:grid-cols-3 gap-4">
          {PLANS.map((p) => {
            const active = balance?.planId === p.id;
            return (
              <div key={p.id} className={`bg-surface border rounded-card p-5 space-y-4 ${active ? 'border-accent' : 'border-border-custom'}`}>
                <div className="flex items-start justify-between">
                  <h3 className="font-display font-semibold text-text-primary">{p.name}</h3>
                  {active && <span className="text-[10px] font-mono uppercase tracking-wider bg-accent/10 text-accent border border-accent/20 rounded-full px-2 py-0.5">Current</span>}
                </div>
                <p className="font-display text-xl text-text-primary">{formatNgn(p.priceNgnMonthly)}<span className="text-sm text-text-muted">/mo</span></p>
                <p className="text-text-muted text-sm">{p.blurb}</p>
                <div className="text-xs font-mono text-text-muted space-y-1">
                  <p>{p.credits.text.toLocaleString()} text credits</p>
                  <p>{p.credits.images} image credits</p>
                  <p>{p.credits.renders} render credits</p>
                </div>
                <ul className="space-y-1.5 text-sm">
                  {Object.entries(p.features).map(([key, on]) => (
                    <li key={key} className={`flex items-center gap-2 ${on ? 'text-text-primary' : 'text-text-muted/60'}`}>
                      {on ? <Check className="w-3.5 h-3.5 text-accent" /> : <X className="w-3.5 h-3.5" />}
                      {on ? FEATURE_LABELS[key] : (EXCLUDED_LABELS[key] ?? `${FEATURE_LABELS[key]} — not included`)}
                    </li>
                  ))}
                </ul>
                {!active && (
                  <p className="text-xs font-mono text-text-muted border border-border-custom rounded-badge px-3 py-2 text-center">
                    Billing not connected yet
                  </p>
                )}
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
}
