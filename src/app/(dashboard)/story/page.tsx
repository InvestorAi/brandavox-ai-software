'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Clapperboard, Clock, Coins, Film, Layers, Plus, Sparkles, TrendingUp } from 'lucide-react';
import { NICHES, TEMPLATES } from '@/lib/story/niches';
import type { StoryProject } from '@/lib/story/types';
import { COSTS, canUseFeature, consume, getPlan, loadCreditState, remaining, saveCreditState, type CreditState } from '@/lib/credits/credits';

const STATUS_LABEL: Record<StoryProject['status'], string> = {
  draft: 'Draft',
  script_ready: 'Script ready',
  storyboard_ready: 'Storyboard ready',
  voice_ready: 'Voice set',
  timeline_ready: 'Timeline ready',
  exported: 'Rendered',
};

export default function StoryStudioPage() {
  const router = useRouter();
  const [stories, setStories] = useState<StoryProject[]>([]);
  const [credits, setCredits] = useState<CreditState | null>(null);
  const [idea, setIdea] = useState('');
  const [niche, setNiche] = useState('folktales');
  const [platform, setPlatform] = useState('youtube');
  const [aspectRatio, setAspectRatio] = useState('16:9');
  const [creating, setCreating] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setCredits(loadCreditState());
    fetch('/api/story')
      .then((r) => r.json())
      .then((j) => { if (j.success) setStories(j.data); })
      .catch(() => {});
    // Prefill from marketing-site composer / template Recreate links
    const params = new URLSearchParams(window.location.search);
    const ideaParam = params.get('idea');
    if (ideaParam) setIdea(ideaParam);
    const templateSlug = params.get('template');
    if (templateSlug) {
      const t = TEMPLATES.find((x) => x.slug === templateSlug);
      if (t) {
        setIdea(t.seedIdea);
        setNiche(t.niche);
        setPlatform(t.platform);
        setAspectRatio(t.platform === 'youtube' ? '16:9' : '9:16');
      }
    }
  }, []);

  const plan = credits ? getPlan(credits.planId) : null;
  const left = credits ? remaining(credits) : null;

  const handleCreate = async () => {
    if (!idea.trim() || !credits) return;
    setError(null);
    if (!canUseFeature(credits, 'storyArchitect')) {
      setError(`The ${plan?.name} plan does not include Story Architect generation. Upgrade in Settings to write scripts.`);
      return;
    }
    setCreating(true);
    try {
      const res = await fetch('/api/story', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ idea, niche, platform, aspectRatio }),
      });
      const json = await res.json();
      if (!json.success) throw new Error(json.error || 'Script generation failed');
      const next = consume(credits, { text: COSTS.storyScript }, 'storyArchitect');
      if (next) {
        saveCreditState(next);
        setCredits(next);
      }
      router.push(`/story/${json.data.id}`);
    } catch (err: any) {
      setError(err.message || 'Something went wrong while writing your script');
      setCreating(false);
    }
  };

  return (
    <div className="space-y-10">
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-text-primary flex items-center gap-3">
            <Clapperboard className="w-6 h-6 text-accent" /> Story Studio
          </h1>
          <p className="text-text-muted text-sm mt-1 max-w-xl">
            Describe an idea. The Story Architect writes the script, the storyboard draws the scenes, and the studio renders a finished video.
          </p>
        </div>
        {credits && plan && left && (
          <div className="flex items-center gap-4 bg-surface border border-border-custom rounded-card px-4 py-3 text-xs font-mono text-text-muted">
            <span className="flex items-center gap-1.5"><Coins className="w-3.5 h-3.5 text-accent" /> {plan.name} plan</span>
            <span>{left.text.toLocaleString()} text</span>
            <span>{left.images} images</span>
            <span>{left.renders} renders</span>
          </div>
        )}
      </div>

      {error && (
        <div className="bg-red-500/10 border border-red-500/30 text-red-300 text-sm rounded-card px-4 py-3">{error}</div>
      )}

      {/* Create */}
      <section className="bg-surface border border-border-custom rounded-card p-6 space-y-4">
        <label className="block text-xs font-mono uppercase tracking-widest text-text-muted">Start a new story</label>
        <textarea
          value={idea}
          onChange={(e) => setIdea(e.target.value)}
          rows={3}
          placeholder="Describe the story you want to make…"
          className="w-full bg-background border border-border-custom rounded-card px-4 py-3 text-text-primary placeholder:text-text-muted/60 focus:outline-none focus:border-accent resize-none"
        />
        <div className="flex flex-wrap gap-2">
          {TEMPLATES.map((t) => (
            <button
              key={t.slug}
              onClick={() => { setIdea(t.seedIdea); setNiche(t.niche); setPlatform(t.platform); }}
              className="text-xs px-3 py-1.5 rounded-full border border-border-custom text-text-muted hover:text-text-primary hover:border-accent transition-colors cursor-pointer"
            >
              {t.name}
            </button>
          ))}
        </div>
        <div className="flex flex-wrap items-end gap-4">
          <div className="space-y-1">
            <label className="block text-[10px] font-mono uppercase tracking-widest text-text-muted">Niche</label>
            <select value={niche} onChange={(e) => setNiche(e.target.value)} className="bg-background border border-border-custom rounded-badge px-3 py-2 text-sm text-text-primary focus:outline-none focus:border-accent">
              {NICHES.map((n) => (<option key={n.slug} value={n.slug}>{n.name}</option>))}
              <option value="general">General storytelling</option>
            </select>
          </div>
          <div className="space-y-1">
            <label className="block text-[10px] font-mono uppercase tracking-widest text-text-muted">Platform</label>
            <select value={platform} onChange={(e) => setPlatform(e.target.value)} className="bg-background border border-border-custom rounded-badge px-3 py-2 text-sm text-text-primary focus:outline-none focus:border-accent">
              <option value="youtube">YouTube</option>
              <option value="tiktok">TikTok</option>
              <option value="reels">Reels</option>
              <option value="shorts">Shorts</option>
            </select>
          </div>
          <div className="space-y-1">
            <label className="block text-[10px] font-mono uppercase tracking-widest text-text-muted">Shape</label>
            <select value={aspectRatio} onChange={(e) => setAspectRatio(e.target.value)} className="bg-background border border-border-custom rounded-badge px-3 py-2 text-sm text-text-primary focus:outline-none focus:border-accent">
              <option value="16:9">16:9 — widescreen</option>
              <option value="9:16">9:16 — vertical</option>
              <option value="1:1">1:1 — square</option>
              <option value="4:5">4:5 — portrait</option>
            </select>
          </div>
          <button
            onClick={handleCreate}
            disabled={creating || !idea.trim()}
            className="flex items-center gap-2 bg-accent text-slate-950 font-semibold text-sm px-5 py-2.5 rounded-badge hover:bg-accent-hover transition-colors disabled:opacity-40 cursor-pointer"
          >
            {creating ? (<><Sparkles className="w-4 h-4 animate-pulse" /> Writing your script…</>) : (<><Plus className="w-4 h-4" /> Write the story</>)}
          </button>
        </div>
        <p className="text-[11px] text-text-muted font-mono">Script generation costs {COSTS.storyScript.toLocaleString()} text credits on generation plans.</p>
      </section>

      {/* Projects */}
      <section className="space-y-4">
        <h2 className="font-display text-lg font-semibold text-text-primary flex items-center gap-2"><Film className="w-5 h-5 text-accent" /> Your stories</h2>
        {stories.length === 0 ? (
          <p className="text-text-muted text-sm border border-dashed border-border-custom rounded-card p-8 text-center">No stories yet. Describe your first idea above.</p>
        ) : (
          <div className="grid md:grid-cols-2 xl:grid-cols-3 gap-4">
            {stories.map((s) => (
              <Link key={s.id} href={`/story/${s.id}`} className="block bg-surface border border-border-custom rounded-card p-5 hover:border-accent/60 transition-colors group">
                <div className="flex items-start justify-between gap-3">
                  <h3 className="font-display font-semibold text-text-primary group-hover:text-accent transition-colors leading-snug">{s.title}</h3>
                  <span className="shrink-0 text-[10px] font-mono uppercase tracking-wider bg-accent/10 text-accent border border-accent/20 rounded-full px-2 py-0.5">{STATUS_LABEL[s.status]}</span>
                </div>
                <p className="text-text-muted text-sm mt-2 line-clamp-2">{s.logline || s.idea}</p>
                <div className="flex items-center gap-4 mt-4 text-[11px] font-mono text-text-muted">
                  <span className="flex items-center gap-1"><Layers className="w-3.5 h-3.5" /> {s.scenes.length} scenes</span>
                  <span className="flex items-center gap-1"><Clock className="w-3.5 h-3.5" /> {s.scenes.reduce((a, sc) => a + sc.duration, 0)}s</span>
                  <span>{s.aspectRatio}</span>
                  <span className="capitalize">{s.platform}</span>
                </div>
              </Link>
            ))}
          </div>
        )}
      </section>

      {/* Niche library */}
      <section className="space-y-4">
        <div>
          <h2 className="font-display text-lg font-semibold text-text-primary flex items-center gap-2"><TrendingUp className="w-5 h-5 text-accent" /> Niche library</h2>
          <p className="text-text-muted text-sm mt-1">Curated story niches with the hook formula that opens each one. Pick an angle to start a story.</p>
        </div>
        <div className="grid md:grid-cols-2 gap-4">
          {NICHES.map((n) => (
            <div key={n.slug} className="bg-surface border border-border-custom rounded-card p-5 space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="font-display font-semibold text-text-primary">{n.name}</h3>
                <span className="text-[10px] font-mono text-text-muted">{n.typicalLength}</span>
              </div>
              <p className="text-text-muted text-sm">{n.description}</p>
              <p className="text-xs text-text-muted"><span className="text-accent font-mono uppercase tracking-wider text-[10px] block mb-1">Hook formula</span>{n.hookFormula}</p>
              <div className="flex flex-wrap gap-2 pt-1">
                {n.storyAngles.map((angle) => (
                  <button
                    key={angle}
                    onClick={() => { setIdea(angle); setNiche(n.slug); window.scrollTo({ top: 0, behavior: 'smooth' }); }}
                    className="text-[11px] px-2.5 py-1 rounded-full bg-background border border-border-custom text-text-muted hover:text-text-primary hover:border-accent transition-colors cursor-pointer"
                  >
                    {angle}
                  </button>
                ))}
              </div>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
