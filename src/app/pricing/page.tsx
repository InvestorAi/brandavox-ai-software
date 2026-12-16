// Zreela — public pricing page
// Location: src/app/pricing/page.tsx
//
// Renders PLANS from src/config/pricing.ts — the single source of plan
// names, prices and credit allowances. No figures are hardcoded here.

import type { Metadata } from 'next';
import React from 'react';
import Link from 'next/link';

export const metadata: Metadata = {
  title: 'Pricing — Pay for What You Create',
  description:
    'Zreela plans are set by how much you create: one monthly pot of credits covers scripts, storyboard pictures, AI voice and finished story videos. Paid plans roll over unused credits for an extra month.',
  alternates: { canonical: '/pricing' },
  openGraph: {
    title: 'Zreela Pricing — Pay for What You Create',
    description:
      'Zreela plans are set by how much you create: one monthly pot of credits covers scripts, storyboard pictures, AI voice and finished story videos.',
    url: '/pricing',
  },
};
import { ArrowRight, Check, X } from 'lucide-react';
import { PRODUCT } from '@/lib/brand';
import { PLANS, formatNgn, type PlanTier } from '@/config/pricing';
import ScrollReveal from '@/components/ScrollReveal';
import ThemeToggle from '@/components/ThemeToggle';

// Excluded features carry an honest negative label, not just an ✕ icon —
// the words alone must never read as included (Free is watermarked, and
// voice cloning has no backend yet on any plan).
const FEATURE_ROWS: { key: keyof PlanTier['features']; label: string; excludedLabel: string }[] = [
  { key: 'storyArchitect', label: 'Story scripts & scene breakdowns', excludedLabel: 'Story scripts & scene breakdowns — not included' },
  { key: 'storyboardImages', label: 'Storyboard images', excludedLabel: 'Storyboard images — not included' },
  { key: 'voiceStudio', label: 'Voice Studio narration', excludedLabel: 'Voice Studio narration — not included' },
  { key: 'voiceCloning', label: 'Voice cloning', excludedLabel: 'Voice cloning — coming soon, not included yet' },
  { key: 'renders', label: 'Finished video renders', excludedLabel: 'Finished video renders — not included' },
  { key: 'translation', label: 'Script translation', excludedLabel: 'Script translation — paid plans only' },
  { key: 'nicheLibrary', label: 'Niche & template library', excludedLabel: 'Niche & template library — not included' },
  { key: 'noWatermark', label: 'No watermark on images & videos', excludedLabel: 'Zreela watermark on images & videos' },
];

const formatCredits = (n: number): string =>
  n >= 1_000_000 ? `${(n / 1_000_000).toLocaleString('en-NG')}M` : n.toLocaleString('en-NG');

export default function PricingPage() {
  return (
    <div className="glow-bg min-h-screen bg-background text-text-primary flex flex-col font-sans selection:bg-accent selection:text-white">
      <ScrollReveal />
      {/* NAV */}
      <header className="border-b border-border-custom bg-background/80 backdrop-blur-sm sticky top-0 z-40">
        <div className="max-w-7xl mx-auto px-6 h-16 flex items-center justify-between">
          <Link href="/" className="logo-shine logo-chip flex items-center gap-3">
            <img src="/brand/zreela-lockup-plain.png" alt="Zreela" className="logo-animated h-10 w-auto" />
          </Link>

          <nav className="hidden md:flex items-center gap-8 text-xs font-mono uppercase tracking-wider text-text-muted">
            <Link href="/#studios" className="nav-link">Studios</Link>
            <Link href="/#how-it-works" className="nav-link">How it works</Link>
            <Link href="/#templates" className="nav-link">Templates</Link>
            <Link href="/pricing" className="nav-link is-active" aria-current="page">Pricing</Link>
          </nav>

          <div className="flex items-center gap-3">
            <ThemeToggle />
            <Link
              href="/login"
              className="nav-link text-xs font-mono uppercase tracking-wider text-text-primary px-4 py-2"
            >
              Sign in
            </Link>
            <Link
              href="/register"
              className="neon-btn bg-accent hover:bg-accent-hover text-white text-xs font-mono uppercase tracking-wider px-4 py-2.5 rounded-badge transition-colors flex items-center gap-1.5"
            >
              <span>Start creating</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-6 py-16 lg:py-20 w-full flex-1 space-y-14">
        {/* Heading */}
        <div className="max-w-2xl space-y-4" data-reveal="left">
          <span className="neon-label font-mono text-xs text-accent uppercase tracking-widest font-semibold block">
            Pricing
          </span>
          <h1 className="font-display text-4xl font-bold text-text-primary tracking-tight">
            Pay for what you create
          </h1>
          <p className="text-sm md:text-base text-text-muted leading-relaxed">
            Every plan includes the full workspace. What changes is how much you can
            make: each plan comes with a monthly pot of credits, and one finished
            story video of about 30 seconds costs roughly 15 of them — script,
            storyboard pictures, AI voice and the finished render included. Pick
            the plan that matches how often you publish.
          </p>
        </div>

        {/* Plan cards */}
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6">
          {PLANS.map((plan, pIdx) => (
            <div
              key={plan.id}
              data-reveal={pIdx % 3 === 0 ? 'left' : pIdx % 3 === 2 ? 'right' : 'up'}
              className="neon-card neon-glow bg-surface border border-border-custom rounded-card p-7 flex flex-col space-y-6"
            >
              <div className="space-y-2" data-reveal="up">
                <h2 className="font-display font-bold text-lg text-text-primary">{plan.name}</h2>
                <p className="text-xs text-text-muted leading-relaxed">{plan.blurb}</p>
              </div>

              <div className="pb-5 border-b border-border-custom/60 space-y-1.5" data-reveal="up">
                <div className="flex items-baseline gap-1.5">
                  <span className="font-display text-4xl font-bold text-text-primary">
                    {formatNgn(plan.priceNgnMonthly)}
                  </span>
                  <span className="font-mono text-xs text-text-muted">/month</span>
                </div>
                {plan.priceNgnAnnual > 0 && (
                  <p className="font-mono text-[11px] text-text-muted">
                    or {formatNgn(plan.priceNgnAnnual)}/year — two months free
                  </p>
                )}
              </div>

              {/* Credit pools */}
              <div className="space-y-2.5" data-reveal="up">
                <span className="text-[10px] font-mono uppercase tracking-widest text-text-muted block">
                  Monthly credits
                </span>
                <ul className="space-y-2 text-xs">
                  <li className="flex items-center justify-between bg-background border border-border-custom rounded-badge px-3.5 py-2.5">
                    <span className="text-text-muted">Credits / month</span>
                    <span className="font-mono font-semibold text-text-primary">
                      {formatCredits(plan.creditsPerMonth)}
                    </span>
                  </li>
                  <li className="flex items-center justify-between bg-background border border-border-custom rounded-badge px-3.5 py-2.5">
                    <span className="text-text-muted">Story videos / month</span>
                    <span className="font-mono font-semibold text-text-primary">
                      ~{plan.approxVideosPerMonth}
                    </span>
                  </li>
                </ul>
              </div>

              {/* Features */}
              <ul className="space-y-2.5 flex-1" data-reveal="up">
                {FEATURE_ROWS.map((row) => {
                  const included = plan.features[row.key];
                  return (
                    <li key={row.key} className="flex items-start gap-2 text-xs">
                      {included ? (
                        <Check className="w-3.5 h-3.5 text-accent shrink-0 mt-0.5" />
                      ) : (
                        <X className="w-3.5 h-3.5 text-text-muted shrink-0 mt-0.5" />
                      )}
                      <span className={included ? 'text-text-primary' : 'text-text-muted'}>
                        {included ? row.label : row.excludedLabel}
                      </span>
                    </li>
                  );
                })}
              </ul>

              <Link
                href={`/register?plan=${plan.id}`}
                data-reveal="up"
                className="w-full font-mono text-xs uppercase tracking-wider py-3 rounded-badge font-semibold text-center transition-colors bg-background hover:bg-surface border border-border-custom text-text-primary hover:border-accent/50"
              >
                Choose {plan.name}
              </Link>
            </div>
          ))}
        </div>

        <p className="text-xs md:text-sm text-text-muted leading-relaxed max-w-3xl" data-reveal="up">
          <span className="font-semibold text-text-primary">Where Zreela honestly is today:</span>{' '}
          the free route runs in limited mode — generated still pictures for each
          scene, gentle image-motion over those stills, voiceover and a finished
          render, with the Zreela watermark and for personal use. It is not actors
          truly moving and talking yet, and voice cloning is coming soon rather
          than included on any plan today. Paid plans remove the watermark.
        </p>

        <p className="text-xs text-text-muted leading-relaxed max-w-2xl" data-reveal="up">
          Credits are counted as you work: a finished story video of about 30
          seconds costs roughly 15 credits all-in — the script, the storyboard
          pictures, the AI voice, the motion and the export. On paid plans, unused
          credits roll over for one extra month, so a quiet month is never wasted.
          You can move to a bigger plan whenever your publishing grows.
        </p>
      </main>

      {/* FOOTER */}
      <footer className="footer-shell border-t border-border-custom bg-surface py-10 text-xs text-text-muted">
        <div className="max-w-7xl mx-auto px-6 flex flex-col sm:flex-row justify-between items-center gap-3 text-[10px] font-mono uppercase tracking-wider">
          <span>© 2026 {PRODUCT.name}. All rights reserved.</span>
          <span>
            {PRODUCT.name} — {PRODUCT.parent}
          </span>
        </div>
      </footer>
    </div>
  );
}
