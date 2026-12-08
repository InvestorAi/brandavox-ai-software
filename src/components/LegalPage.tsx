// Shared shell for Zreela's legal pages (Privacy Policy, Terms of Service).
// Location: src/components/LegalPage.tsx
//
// Renders the public header and footer in the same design system as the
// home and pricing pages (token theme, dark + light), with a calm reading
// column: legal text stays readable, so the reveal/neon language is kept
// to the heading and the page furniture only.

import React from 'react';
import Link from 'next/link';
import { ArrowRight } from 'lucide-react';
import { PRODUCT } from '@/lib/brand';
import ScrollReveal from '@/components/ScrollReveal';
import ThemeToggle from '@/components/ThemeToggle';

export interface LegalSection {
  heading: string;
  paragraphs?: React.ReactNode[];
  bullets?: string[];
}

interface LegalPageProps {
  label: string;
  title: string;
  effectiveDate: string;
  intro: string[];
  sections: LegalSection[];
  otherPage: { href: string; label: string };
}

export default function LegalPage({
  label,
  title,
  effectiveDate,
  intro,
  sections,
  otherPage,
}: LegalPageProps) {
  return (
    <div className="glow-bg min-h-screen bg-background text-text-primary flex flex-col font-sans selection:bg-accent selection:text-white">
      <ScrollReveal />
      {/* NAV — mirrors the pricing page header */}
      <header className="border-b border-border-custom bg-background/80 backdrop-blur-sm sticky top-0 z-40">
        <div className="max-w-7xl mx-auto px-6 h-16 flex items-center justify-between">
          <Link href="/" className="logo-shine logo-chip flex items-center gap-3">
            <img src="/brand/zreela-lockup-plain.png" alt="Zreela" className="logo-animated h-10 w-auto" />
          </Link>

          <nav className="hidden md:flex items-center gap-8 text-xs font-mono uppercase tracking-wider text-text-muted">
            <Link href="/#studios" className="nav-link">Studios</Link>
            <Link href="/#how-it-works" className="nav-link">How it works</Link>
            <Link href="/#templates" className="nav-link">Templates</Link>
            <Link href="/pricing" className="nav-link">Pricing</Link>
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

      <main className="max-w-4xl mx-auto px-6 py-16 lg:py-20 w-full flex-1">
        {/* Heading */}
        <div className="space-y-4 border-b border-border-custom pb-10" data-reveal="up">
          <span className="neon-label font-mono text-xs text-accent uppercase tracking-widest font-semibold block">
            {label}
          </span>
          <h1 className="font-display text-4xl font-bold text-text-primary tracking-tight">
            {title}
          </h1>
          <p className="font-mono text-[11px] uppercase tracking-wider text-text-muted">
            Effective date: {effectiveDate}
          </p>
          {intro.map((paragraph, i) => (
            <p key={i} className="text-sm md:text-base text-text-muted leading-relaxed max-w-3xl">
              {paragraph}
            </p>
          ))}
        </div>

        {/* Sections */}
        <div className="py-10 space-y-10">
          {sections.map((section, i) => (
            <section key={section.heading} className="space-y-3">
              <h2 className="font-display font-semibold text-lg text-text-primary">
                {i + 1}. {section.heading}
              </h2>
              {section.paragraphs?.map((paragraph, j) => (
                <p key={j} className="text-sm leading-relaxed text-text-muted max-w-3xl">
                  {paragraph}
                </p>
              ))}
              {section.bullets && (
                <ul className="list-disc pl-5 space-y-1.5 text-sm leading-relaxed text-text-muted max-w-3xl">
                  {section.bullets.map((bullet) => (
                    <li key={bullet}>{bullet}</li>
                  ))}
                </ul>
              )}
            </section>
          ))}
        </div>

        <p className="text-sm text-text-muted border-t border-border-custom pt-8">
          See also our{' '}
          <Link href={otherPage.href} className="text-accent hover:text-accent-hover underline underline-offset-4">
            {otherPage.label}
          </Link>
          .
        </p>
      </main>

      {/* FOOTER — mirrors the pricing page footer */}
      <footer className="footer-shell border-t border-border-custom bg-surface py-10 text-xs text-text-muted">
        <div className="max-w-7xl mx-auto px-6 flex flex-col sm:flex-row justify-between items-center gap-3 text-[10px] font-mono uppercase tracking-wider">
          <span>© 2026 {PRODUCT.name}. All rights reserved.</span>
          <nav className="flex items-center gap-5">
            <Link href="/about" className="nav-link">About</Link>
            <Link href="/privacy" className="nav-link">Privacy</Link>
            <Link href="/terms" className="nav-link">Terms</Link>
          </nav>
          <span>
            {PRODUCT.name} — {PRODUCT.parent}
          </span>
        </div>
      </footer>
    </div>
  );
}
