'use client';

// Striloop Dashboard — replaces the base's agency-operations overview.
// Everything shown here is the user's own data: their stories (from the
// story store), their credit balance (local ledger) and studio shortcuts.
// No invented metrics.

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import {
  ArrowRight, Clapperboard, Coins, Film, Image as ImageIcon, Languages,
  LayoutDashboard, Mic, Palette, Sparkles, Video, Volume2,
} from 'lucide-react';
import type { StoryProject } from '@/lib/story/types';
import { getPlan, loadCreditState, remaining, type CreditState } from '@/lib/credits/credits';
import { TEMPLATES } from '@/lib/story/niches';

const STUDIOS = [
  { name: 'Image', href: '/image', icon: ImageIcon, note: 'Scene art, covers and thumbnails' },
  { name: 'Voice', href: '/voice', icon: Volume2, note: 'Narration voices for your stories' },
  { name: 'Voice Cloning', href: '/voice-cloning', icon: Mic, note: 'Narrate in your own voice' },
  { name: 'Viral Reels', href: '/viral-reels', icon: Video, note: 'Short-form fast lane' },
  { name: 'Motion', href: '/motion', icon: Film, note: 'Movement and launch films' },
  { name: 'Translation', href: '/translation', icon: Languages, note: 'Your scripts in other languages' },
  { name: 'Design', href: '/design', icon: Palette, note: 'Titles, covers and channel art' },
];

export default function DashboardPage() {
  const [stories, setStories] = useState<StoryProject[]>([]);
  const [credits, setCredits] = useState<CreditState | null>(null);

  useEffect(() => {
    setCredits(loadCreditState());
    fetch('/api/story')
      .then((r) => r.json())
      .then((j) => { if (j.success) setStories(j.data); })
      .catch(() => {});
  }, []);

  const plan = credits ? getPlan(credits.planId) : null;
  const left = credits ? remaining(credits) : null;
  const rendered = stories.filter((s) => s.status === 'exported').length;

  return (
    <div className="space-y-10">
      <div>
        <h1 className="font-display text-2xl font-bold text-text-primary flex items-center gap-3">
          <LayoutDashboard className="w-6 h-6 text-accent" /> Dashboard
        </h1>
        <p className="text-text-muted text-sm mt-1">Your stories, your credits, and every studio one click away.</p>
      </div>

      {/* Quick start */}
      <section className="bg-surface border border-border-custom rounded-card p-6 flex flex-wrap items-center justify-between gap-4">
        <div className="max-w-lg">
          <h2 className="font-display text-lg font-semibold text-text-primary">Start a new story</h2>
          <p className="text-text-muted text-sm mt-1">One idea is enough. The Story Architect writes the script; you approve it; the studio builds the film.</p>
        </div>
        <Link href="/story" className="flex items-center gap-2 bg-accent text-slate-950 font-semibold text-sm px-5 py-2.5 rounded-badge hover:bg-accent-hover transition-colors">
          <Clapperboard className="w-4 h-4" /> Open Story Studio <ArrowRight className="w-4 h-4" />
        </Link>
      </section>

      {/* Real counts from the user's own workspace */}
      <section className="grid grid-cols-2 xl:grid-cols-4 gap-4">
        <div className="bg-surface border border-border-custom rounded-card p-5">
          <p className="text-[10px] font-mono uppercase tracking-widest text-text-muted">Stories in progress</p>
          <p className="font-display text-3xl font-bold text-text-primary mt-2">{stories.length}</p>
        </div>
        <div className="bg-surface border border-border-custom rounded-card p-5">
          <p className="text-[10px] font-mono uppercase tracking-widest text-text-muted">Films rendered</p>
          <p className="font-display text-3xl font-bold text-text-primary mt-2">{rendered}</p>
        </div>
        <div className="bg-surface border border-border-custom rounded-card p-5">
          <p className="text-[10px] font-mono uppercase tracking-widest text-text-muted">Plan</p>
          <p className="font-display text-3xl font-bold text-text-primary mt-2">{plan?.name ?? '—'}</p>
        </div>
        <div className="bg-surface border border-border-custom rounded-card p-5">
          <p className="text-[10px] font-mono uppercase tracking-widest text-text-muted flex items-center gap-1.5"><Coins className="w-3.5 h-3.5 text-accent" /> Renders left</p>
          <p className="font-display text-3xl font-bold text-text-primary mt-2">{left?.renders ?? '—'}</p>
        </div>
      </section>

      {/* Recent stories */}
      <section className="space-y-4">
        <h2 className="font-display text-lg font-semibold text-text-primary">Recent stories</h2>
        {stories.length === 0 ? (
          <div className="border border-dashed border-border-custom rounded-card p-8 text-center space-y-3">
            <p className="text-text-muted text-sm">Nothing here yet — your first story is one idea away.</p>
            <div className="flex flex-wrap justify-center gap-2">
              {TEMPLATES.slice(0, 3).map((t) => (
                <Link key={t.slug} href={`/story?template=${t.slug}`} className="text-xs px-3 py-1.5 rounded-full border border-border-custom text-text-muted hover:text-text-primary hover:border-accent transition-colors">
                  Start from: {t.name}
                </Link>
              ))}
            </div>
          </div>
        ) : (
          <div className="grid md:grid-cols-2 xl:grid-cols-3 gap-4">
            {stories.slice(0, 6).map((s) => (
              <Link key={s.id} href={`/story/${s.id}`} className="block bg-surface border border-border-custom rounded-card p-5 hover:border-accent/60 transition-colors group">
                <h3 className="font-display font-semibold text-text-primary group-hover:text-accent transition-colors leading-snug">{s.title}</h3>
                <p className="text-text-muted text-sm mt-2 line-clamp-2">{s.logline || s.idea}</p>
                <p className="text-[11px] font-mono text-text-muted mt-3">{s.scenes.length} scenes · {s.aspectRatio} · {s.platform}</p>
              </Link>
            ))}
          </div>
        )}
      </section>

      {/* Studios */}
      <section className="space-y-4">
        <h2 className="font-display text-lg font-semibold text-text-primary flex items-center gap-2"><Sparkles className="w-5 h-5 text-accent" /> Studios</h2>
        <div className="grid md:grid-cols-2 xl:grid-cols-3 gap-4">
          {STUDIOS.map((s) => {
            const Icon = s.icon;
            return (
              <Link key={s.href} href={s.href} className="bg-surface border border-border-custom rounded-card p-5 hover:border-accent/60 transition-colors group block">
                <Icon className="w-5 h-5 text-accent" />
                <h3 className="font-display font-semibold text-text-primary mt-2 group-hover:text-accent transition-colors">{s.name}</h3>
                <p className="text-text-muted text-sm mt-1">{s.note}</p>
              </Link>
            );
          })}
        </div>
      </section>
    </div>
  );
}
