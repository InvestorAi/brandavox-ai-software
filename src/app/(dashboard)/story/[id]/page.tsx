'use client';

import React, { use, useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import {
  ArrowLeft, Check, Download, FileJson, FileText, Film, Image as ImageIcon,
  ListVideo, Mic, Pause, Play, RefreshCw, Save, ScrollText, Sparkles, Square,
} from 'lucide-react';
import { STORY_VOICES, type StoryProject, type StoryScene } from '@/lib/story/types';
import { resolveVoice } from '@/lib/voice/catalog';
import { COSTS } from '@/lib/credits/credits';
import { canAfford, useServerBalance, type ServerBalance } from '@/lib/credits/useServerBalance';

const STEPS = [
  { key: 'script', label: 'Script', icon: ScrollText },
  { key: 'storyboard', label: 'Storyboard', icon: ImageIcon },
  { key: 'voice', label: 'Voice', icon: Mic },
  { key: 'timeline', label: 'Timeline', icon: ListVideo },
  { key: 'export', label: 'Export', icon: Film },
] as const;

type StepKey = (typeof STEPS)[number]['key'];

const MOTIONS: StoryScene['motion'][] = ['zoom-in', 'zoom-out', 'pan-left', 'pan-right', 'static'];

export default function StoryWorkspacePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const [story, setStory] = useState<StoryProject | null>(null);
  const [step, setStep] = useState<StepKey>('script');
  const { balance: credits, refresh } = useServerBalance();
  const [busy, setBusy] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    const res = await fetch(`/api/story/${id}`);
    const json = await res.json();
    if (json.success) setStory(json.data);
    else setError(json.error || 'Story not found');
  }, [id]);

  useEffect(() => { load(); }, [load]);

  const patch = async (fields: Partial<StoryProject>) => {
    const res = await fetch(`/api/story/${id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(fields),
    });
    const json = await res.json();
    if (json.success) setStory(json.data);
    return json;
  };

  // Pre-check against the server balance only — the API routes check
  // and charge server-side after success, so nothing is deducted here.
  const spend = (cost: Parameters<typeof canAfford>[1], feature: Parameters<typeof canAfford>[2]): boolean =>
    canAfford(credits, cost, feature);

  if (!story) {
    return (
      <div className="text-text-muted text-sm flex items-center gap-2">
        <Sparkles className="w-4 h-4 animate-pulse text-accent" /> {error || 'Loading your story…'}
      </div>
    );
  }

  const totalDuration = story.scenes.reduce((a, s) => a + s.duration, 0);

  return (
    <div className="space-y-8">
      <style>{`
        @keyframes kb-zoom-in { from { transform: scale(1); } to { transform: scale(1.3); } }
        @keyframes kb-zoom-out { from { transform: scale(1.3); } to { transform: scale(1); } }
        @keyframes kb-pan-left { from { transform: scale(1.22) translateX(4%); } to { transform: scale(1.22) translateX(-4%); } }
        @keyframes kb-pan-right { from { transform: scale(1.22) translateX(-4%); } to { transform: scale(1.22) translateX(4%); } }
        .kb-zoom-in { animation: kb-zoom-in linear forwards; }
        .kb-zoom-out { animation: kb-zoom-out linear forwards; }
        .kb-pan-left { animation: kb-pan-left linear forwards; }
        .kb-pan-right { animation: kb-pan-right linear forwards; }
        .kb-static { }
      `}</style>

      {/* Header */}
      <div className="space-y-2">
        <Link href="/story" className="text-xs font-mono text-text-muted hover:text-accent flex items-center gap-1.5">
          <ArrowLeft className="w-3.5 h-3.5" /> All stories
        </Link>
        <h1 className="font-display text-2xl font-bold text-text-primary leading-tight">{story.title}</h1>
        <p className="text-text-muted text-sm max-w-2xl">{story.logline}</p>
        <p className="text-xs font-mono text-text-muted">
          {story.scenes.length} scenes · {totalDuration}s · {story.aspectRatio} · {story.platform} · Music: {story.music}
        </p>
      </div>

      {/* Stepper */}
      <div className="flex flex-wrap gap-2">
        {STEPS.map((s, i) => {
          const Icon = s.icon;
          const active = step === s.key;
          return (
            <button
              key={s.key}
              onClick={() => setStep(s.key)}
              className={`flex items-center gap-2 px-4 py-2 rounded-full border text-sm transition-colors cursor-pointer ${
                active
                  ? 'bg-accent text-slate-950 font-semibold border-accent'
                  : 'border-border-custom text-text-muted hover:text-text-primary hover:border-accent/60'
              }`}
            >
              <Icon className="w-4 h-4" /> {i + 1}. {s.label}
            </button>
          );
        })}
      </div>

      {notice && <div className="bg-emerald-500/10 border border-emerald-500/30 text-emerald-300 text-sm rounded-card px-4 py-3 flex items-center gap-2"><Check className="w-4 h-4" /> {notice}</div>}
      {error && <div className="bg-red-500/10 border border-red-500/30 text-red-300 text-sm rounded-card px-4 py-3">{error}</div>}

      {step === 'script' && (
        <ScriptStep story={story} setStory={setStory} patch={patch} goNext={() => setStep('storyboard')} setNotice={setNotice} />
      )}
      {step === 'storyboard' && (
        <StoryboardStep story={story} setStory={setStory} busy={busy} setBusy={setBusy} spend={spend} credits={credits} refresh={refresh} setNotice={setNotice} setError={setError} goNext={() => setStep('voice')} />
      )}
      {step === 'voice' && (
        <VoiceStep story={story} patch={patch} setNotice={setNotice} goNext={() => setStep('timeline')} />
      )}
      {step === 'timeline' && (
        <TimelineStep story={story} goNext={() => setStep('export')} />
      )}
      {step === 'export' && (
        <ExportStep story={story} setStory={setStory} busy={busy} setBusy={setBusy} spend={spend} credits={credits} refresh={refresh} setNotice={setNotice} setError={setError} />
      )}
    </div>
  );
}

/* ---------------- Script step ---------------- */

function ScriptStep({ story, setStory, patch, goNext, setNotice }: {
  story: StoryProject;
  setStory: (s: StoryProject) => void;
  patch: (f: Partial<StoryProject>) => Promise<any>;
  goNext: () => void;
  setNotice: (n: string | null) => void;
}) {
  const [scenes, setScenes] = useState<StoryScene[]>(story.scenes);
  useEffect(() => { setScenes(story.scenes); }, [story.scenes]);

  const update = (n: number, field: keyof StoryScene, value: string | number) => {
    setScenes((prev) => prev.map((s) => (s.sceneNumber === n ? { ...s, [field]: value } : s)));
  };

  const save = async (approve: boolean) => {
    await patch({ scenes });
    setNotice(approve ? 'Script approved. Now give every scene its picture.' : 'Script saved.');
    if (approve) goNext();
  };

  return (
    <section className="space-y-5">
      <div className="bg-surface border border-border-custom rounded-card p-5 space-y-2">
        <span className="text-[10px] font-mono uppercase tracking-widest text-accent">The hook</span>
        <p className="text-text-primary">{story.hook}</p>
        <span className="text-[10px] font-mono uppercase tracking-widest text-accent block pt-2">Closing call to action</span>
        <p className="text-text-muted text-sm">{story.cta}</p>
      </div>

      {scenes.map((scene) => (
        <div key={scene.sceneNumber} className="bg-surface border border-border-custom rounded-card p-5 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="font-display font-semibold text-text-primary">Scene {scene.sceneNumber} <span className="text-text-muted font-mono text-xs font-normal">· Act {scene.act}</span></h3>
            <div className="flex items-center gap-2 text-xs">
              <label className="text-text-muted font-mono">Seconds</label>
              <input
                type="number" min={2} max={30} value={scene.duration}
                onChange={(e) => update(scene.sceneNumber, 'duration', Number(e.target.value))}
                className="w-16 bg-background border border-border-custom rounded-badge px-2 py-1 text-text-primary focus:outline-none focus:border-accent"
              />
              <select
                value={scene.motion}
                onChange={(e) => update(scene.sceneNumber, 'motion', e.target.value)}
                className="bg-background border border-border-custom rounded-badge px-2 py-1 text-text-primary focus:outline-none focus:border-accent"
              >
                {MOTIONS.map((m) => (<option key={m} value={m}>{m}</option>))}
              </select>
            </div>
          </div>
          <p className="text-sm text-text-muted"><span className="text-accent font-mono text-[10px] uppercase tracking-wider block">On screen</span>{scene.visual}</p>
          <div className="space-y-1">
            <span className="text-accent font-mono text-[10px] uppercase tracking-wider block">Narration</span>
            <textarea
              value={scene.voiceover} rows={2}
              onChange={(e) => update(scene.sceneNumber, 'voiceover', e.target.value)}
              className="w-full bg-background border border-border-custom rounded-badge px-3 py-2 text-sm text-text-primary focus:outline-none focus:border-accent resize-none"
            />
          </div>
          <div className="space-y-1">
            <span className="text-accent font-mono text-[10px] uppercase tracking-wider block">Caption</span>
            <input
              value={scene.caption}
              onChange={(e) => update(scene.sceneNumber, 'caption', e.target.value)}
              className="w-full bg-background border border-border-custom rounded-badge px-3 py-2 text-sm text-text-primary focus:outline-none focus:border-accent"
            />
          </div>
        </div>
      ))}

      <div className="flex gap-3">
        <button onClick={() => save(false)} className="flex items-center gap-2 border border-border-custom text-text-primary text-sm px-4 py-2.5 rounded-badge hover:border-accent transition-colors cursor-pointer">
          <Save className="w-4 h-4" /> Save edits
        </button>
        <button onClick={() => save(true)} className="flex items-center gap-2 bg-accent text-slate-950 font-semibold text-sm px-5 py-2.5 rounded-badge hover:bg-accent-hover transition-colors cursor-pointer">
          <Check className="w-4 h-4" /> Approve script
        </button>
      </div>
    </section>
  );
}

/* ---------------- Storyboard step ---------------- */

function StoryboardStep({ story, setStory, busy, setBusy, spend, credits, refresh, setNotice, setError, goNext }: {
  story: StoryProject;
  setStory: (s: StoryProject) => void;
  busy: string | null;
  setBusy: (b: string | null) => void;
  spend: (cost: any, feature: any) => boolean;
  credits: ServerBalance | null | undefined;
  refresh: () => Promise<void>;
  setNotice: (n: string | null) => void;
  setError: (n: string | null) => void;
  goNext: () => void;
}) {
  const missing = story.scenes.filter((s) => !s.imageUrl).length;

  const generate = async (all: boolean, sceneNumber?: number) => {
    if (!canAfford(credits, {}, 'storyboardImages')) {
      setError('Your plan does not include storyboard images. Upgrade in Settings.');
      return;
    }
    const count = sceneNumber ? 1 : all ? story.scenes.length : missing;
    if (count === 0) { setNotice('Every scene already has its picture.'); return; }
    if (!spend({ images: count * COSTS.image }, 'storyboardImages')) {
      setError('Not enough image credits for this storyboard. Upgrade in Settings.');
      return;
    }
    setBusy('storyboard');
    setError(null);
    try {
      const res = await fetch(`/api/story/${story.id}/storyboard`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ all, sceneNumber }),
      });
      const json = await res.json();
      if (!json.success) throw new Error(json.error || 'Storyboard failed');
      setStory(json.data);
      void refresh();
      setNotice('Storyboard ready — one picture per scene.');
    } catch (err: any) {
      setError(err.message);
    } finally {
      setBusy(null);
    }
  };

  return (
    <section className="space-y-5">
      <div className="flex flex-wrap items-center gap-3">
        <button onClick={() => generate(false)} disabled={busy === 'storyboard'} className="flex items-center gap-2 bg-accent text-slate-950 font-semibold text-sm px-5 py-2.5 rounded-badge hover:bg-accent-hover transition-colors disabled:opacity-40 cursor-pointer">
          <Sparkles className="w-4 h-4" /> {missing > 0 ? `Draw ${missing} missing scene${missing === 1 ? '' : 's'}` : 'Storyboard complete'}
        </button>
        <button onClick={() => generate(true)} disabled={busy === 'storyboard'} className="flex items-center gap-2 border border-border-custom text-text-primary text-sm px-4 py-2.5 rounded-badge hover:border-accent transition-colors disabled:opacity-40 cursor-pointer">
          <RefreshCw className="w-4 h-4" /> Redraw all
        </button>
        <span className="text-xs font-mono text-text-muted">{COSTS.image} image credit per scene</span>
      </div>

      <div className="grid md:grid-cols-2 xl:grid-cols-3 gap-4">
        {story.scenes.map((scene) => (
          <div key={scene.sceneNumber} className="bg-surface border border-border-custom rounded-card overflow-hidden">
            <div className={`relative bg-background ${story.aspectRatio === '9:16' || story.aspectRatio === '4:5' ? 'aspect-[4/3]' : 'aspect-video'}`}>
              {scene.imageUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={scene.imageUrl} alt={scene.visual} className="absolute inset-0 w-full h-full object-cover" />
              ) : (
                <div className="absolute inset-0 flex items-center justify-center text-text-muted text-xs font-mono">No picture yet</div>
              )}
              <span className="absolute top-2 left-2 text-[10px] font-mono bg-black/60 text-white rounded-full px-2 py-0.5">Scene {scene.sceneNumber} · {scene.duration}s · {scene.motion}</span>
            </div>
            <div className="p-4 space-y-2">
              <p className="text-xs text-text-muted leading-relaxed">{scene.imagePrompt}</p>
              <button onClick={() => generate(false, scene.sceneNumber)} disabled={busy === 'storyboard'} className="text-xs text-accent hover:text-accent-hover flex items-center gap-1.5 cursor-pointer disabled:opacity-40">
                <RefreshCw className="w-3.5 h-3.5" /> Redraw this scene
              </button>
            </div>
          </div>
        ))}
      </div>

      <button onClick={goNext} disabled={missing > 0} className="flex items-center gap-2 bg-accent text-slate-950 font-semibold text-sm px-5 py-2.5 rounded-badge hover:bg-accent-hover transition-colors disabled:opacity-40 cursor-pointer">
        <Check className="w-4 h-4" /> Continue to voice
      </button>
    </section>
  );
}

/* ---------------- Voice step ---------------- */

function VoiceStep({ story, patch, setNotice, goNext }: {
  story: StoryProject;
  patch: (f: Partial<StoryProject>) => Promise<any>;
  setNotice: (n: string | null) => void;
  goNext: () => void;
}) {
  const initial = resolveVoice(story.voiceId);
  const [voiceId, setVoiceId] = useState<string>(initial.voice.id);
  const [country, setCountry] = useState<string>('All');
  const [gender, setGender] = useState<string>('All');
  const [previewing, setPreviewing] = useState<string | null>(null);
  const [previewError, setPreviewError] = useState<string | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);

  const countries = ['All', ...Array.from(new Set(STORY_VOICES.map((v) => v.country)))];
  const shown = STORY_VOICES.filter(
    (v) => (country === 'All' || v.country === country) && (gender === 'All' || v.gender === gender)
  );

  const previewVoice = async (id: string) => {
    setPreviewError(null);
    setPreviewing(id);
    try {
      const sample = story.scenes[0]?.voiceover?.slice(0, 220) || 'Welcome to Zreela. This is my voice.';
      const res = await fetch('/api/voice/synthesize', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text: sample, voiceId: id, age: 'adult' }),
      });
      if (!res.ok) {
        const json = await res.json().catch(() => null);
        throw new Error(json?.error || 'Voice preview failed. Try again.');
      }
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      audioRef.current?.pause();
      const audio = new Audio(url);
      audioRef.current = audio;
      audio.onended = () => { setPreviewing(null); URL.revokeObjectURL(url); };
      await audio.play();
    } catch (err) {
      setPreviewing(null);
      setPreviewError(err instanceof Error ? err.message : 'Voice preview failed. Try again.');
    }
  };

  const save = async () => {
    await patch({ voiceId, status: 'voice_ready' });
    setNotice('Voice set. Hear the whole film in the timeline preview.');
    goNext();
  };

  return (
    <section className="space-y-5">
      <div className="flex flex-wrap gap-3 items-center">
        <select value={country} onChange={(e) => setCountry(e.target.value)}
          className="px-3 py-2 bg-surface border border-border-custom text-text-primary text-sm rounded-badge focus:outline-none focus:border-accent">
          {countries.map((c) => <option key={c} value={c}>{c === 'All' ? 'All countries' : c}</option>)}
        </select>
        <select value={gender} onChange={(e) => setGender(e.target.value)}
          className="px-3 py-2 bg-surface border border-border-custom text-text-primary text-sm rounded-badge focus:outline-none focus:border-accent">
          <option value="All">Male and female</option>
          <option value="female">Female</option>
          <option value="male">Male</option>
        </select>
        <span className="text-xs text-text-muted">{shown.length} native voices</span>
      </div>
      {previewError && <p className="text-sm text-red-400">{previewError}</p>}
      <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-4 max-h-[520px] overflow-y-auto pr-1">
        {shown.map((v) => (
          <div key={v.id}
            className={`text-left bg-surface border rounded-card p-5 transition-colors ${voiceId === v.id ? 'border-accent' : 'border-border-custom'}`}>
            <button onClick={() => setVoiceId(v.id)} className="w-full text-left cursor-pointer">
              <div className="flex items-center justify-between">
                <h3 className="font-display font-semibold text-text-primary">{v.name}</h3>
                {voiceId === v.id && <Check className="w-4 h-4 text-accent" />}
              </div>
              <p className="text-text-muted text-sm mt-1">{v.note}</p>
              <p className="text-[11px] text-text-muted mt-2 font-mono uppercase">
                {v.gender} · {v.language} · {v.country}
              </p>
            </button>
            <button onClick={() => previewVoice(v.id)} disabled={previewing === v.id}
              className="mt-3 flex items-center gap-1.5 text-xs border border-border-custom text-text-primary px-3 py-1.5 rounded-badge hover:border-accent disabled:opacity-50 cursor-pointer">
              <Play className="w-3 h-3" /> {previewing === v.id ? 'Generating…' : 'Hear voice'}
            </button>
          </div>
        ))}
      </div>
      <p className="text-xs text-text-muted max-w-2xl">
        These are real native neural voices, Nigeria first, then Kenya, Tanzania, South Africa and
        more of Africa. Hear voice generates the actual audio on Zreela servers. In the rendered
        film, each character is cast by gender, age and region, and narration uses the voice you pick here.
      </p>
      <button onClick={save} className="flex items-center gap-2 bg-accent text-slate-950 font-semibold text-sm px-5 py-2.5 rounded-badge hover:bg-accent-hover transition-colors cursor-pointer">
        <Check className="w-4 h-4" /> Use this voice
      </button>
    </section>
  );
}
/* ---------------- Timeline step ---------------- */

function TimelineStep({ story, goNext }: { story: StoryProject; goNext: () => void }) {
  const [playing, setPlaying] = useState(false);
  const [sceneIdx, setSceneIdx] = useState(0);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const total = story.scenes.reduce((a, s) => a + s.duration, 0);
  const scene = story.scenes[sceneIdx];

  useEffect(() => {
    if (!playing) return;
    if (sceneIdx >= story.scenes.length) { setPlaying(false); setSceneIdx(0); return; }
    timer.current = setTimeout(() => setSceneIdx((i) => i + 1), story.scenes[sceneIdx].duration * 1000);
    return () => { if (timer.current) clearTimeout(timer.current); };
  }, [playing, sceneIdx, story.scenes]);

  const aspectClass = story.aspectRatio === '16:9' ? 'aspect-video' : story.aspectRatio === '9:16' ? 'aspect-[9/16] max-w-[360px] mx-auto w-full' : story.aspectRatio === '1:1' ? 'aspect-square max-w-[520px] mx-auto w-full' : 'aspect-[4/5] max-w-[440px] mx-auto w-full';

  return (
    <section className="space-y-5">
      <div className={`relative bg-black rounded-card overflow-hidden border border-border-custom ${aspectClass}`}>
        {scene?.imageUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            key={sceneIdx}
            src={scene.imageUrl}
            alt={scene.visual}
            className={`absolute inset-0 w-full h-full object-cover ${playing ? `kb-${scene.motion}` : ''}`}
            style={playing ? { animationDuration: `${scene.duration}s` } : undefined}
          />
        ) : (
          <div className="absolute inset-0 flex items-center justify-center text-text-muted text-sm">Generate the storyboard to preview the film.</div>
        )}
        {scene && (
          <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/85 to-transparent p-5 pt-14">
            <p className="text-white text-center font-medium text-base md:text-lg leading-snug">{scene.caption || scene.voiceover}</p>
          </div>
        )}
        <span className="absolute top-3 right-3 text-[10px] font-mono bg-black/60 text-white rounded-full px-2 py-0.5">
          {Math.min(sceneIdx + 1, story.scenes.length)} / {story.scenes.length}
        </span>
      </div>

      <div className="flex items-center gap-3">
        <button
          onClick={() => { if (!playing) setSceneIdx(0); setPlaying(!playing); }}
          className="flex items-center gap-2 bg-accent text-slate-950 font-semibold text-sm px-5 py-2.5 rounded-badge hover:bg-accent-hover transition-colors cursor-pointer"
        >
          {playing ? (<><Pause className="w-4 h-4" /> Pause preview</>) : (<><Play className="w-4 h-4" /> Play preview</>)}
        </button>
        <span className="text-xs font-mono text-text-muted">Total runtime {total}s</span>
      </div>

      {/* Scene strip */}
      <div className="flex gap-1.5">
        {story.scenes.map((s, i) => (
          <button
            key={s.sceneNumber}
            onClick={() => { setPlaying(false); setSceneIdx(i); }}
            className={`h-14 rounded-badge overflow-hidden relative border ${i === sceneIdx ? 'border-accent' : 'border-border-custom opacity-70 hover:opacity-100'} cursor-pointer`}
            style={{ flexGrow: s.duration }}
            title={`Scene ${s.sceneNumber} — ${s.duration}s`}
          >
            {s.imageUrl && (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={s.imageUrl} alt="" className="absolute inset-0 w-full h-full object-cover" />
            )}
            <span className="absolute bottom-0.5 left-1 text-[9px] font-mono text-white bg-black/60 rounded px-1">{s.duration}s</span>
          </button>
        ))}
      </div>

      <button onClick={goNext} className="flex items-center gap-2 bg-accent text-slate-950 font-semibold text-sm px-5 py-2.5 rounded-badge hover:bg-accent-hover transition-colors cursor-pointer">
        <Check className="w-4 h-4" /> Continue to export
      </button>
    </section>
  );
}

/* ---------------- Export step ---------------- */

function ExportStep({ story, setStory, busy, setBusy, spend, credits, refresh, setNotice, setError }: {
  story: StoryProject;
  setStory: (s: StoryProject) => void;
  busy: string | null;
  setBusy: (b: string | null) => void;
  spend: (cost: any, feature: any) => boolean;
  credits: ServerBalance | null | undefined;
  refresh: () => Promise<void>;
  setNotice: (n: string | null) => void;
  setError: (n: string | null) => void;
}) {
  const [renderInfo, setRenderInfo] = useState<{ durationSeconds: number; captionsBurned: boolean } | null>(null);

  const render = async () => {
    if (!canAfford(credits, {}, 'renders')) {
      setError('Your plan does not include video renders. Upgrade in Settings.');
      return;
    }
    if (!spend({ renders: COSTS.render }, 'renders')) {
      setError('No render credits left on this plan. Upgrade in Settings.');
      return;
    }
    setBusy('render');
    setError(null);
    try {
      const res = await fetch(`/api/story/${story.id}/render`, { method: 'POST' });
      const json = await res.json();
      if (!json.success) throw new Error(json.error || 'Render failed');
      setStory(json.data.story);
      void refresh();
      if (json.data.queued) {
        setRenderInfo(null);
        setNotice('Your film is queued for rendering — the studio renderer picks it up shortly, voices the dialogue and assembles the MP4. Refresh in a few minutes to download it.');
      } else {
        setRenderInfo({ durationSeconds: json.data.durationSeconds, captionsBurned: json.data.captionsBurned });
        setNotice('Your film is rendered and ready to download.');
      }
    } catch (err: any) {
      setError(err.message);
    } finally {
      setBusy(null);
    }
  };

  return (
    <section className="space-y-5">
      <div className="bg-surface border border-border-custom rounded-card p-6 space-y-4">
        <h3 className="font-display font-semibold text-text-primary">Render the finished film</h3>
        <p className="text-text-muted text-sm max-w-2xl">
          The studio assembles your storyboard into an MP4 — every scene with its camera move and captions, at {story.aspectRatio}. One render costs {COSTS.render} render credit.
        </p>
        <div className="flex flex-wrap gap-3">
          <button onClick={render} disabled={busy === 'render'} className="flex items-center gap-2 bg-accent text-slate-950 font-semibold text-sm px-5 py-2.5 rounded-badge hover:bg-accent-hover transition-colors disabled:opacity-40 cursor-pointer">
            <Film className="w-4 h-4" /> {busy === 'render' ? 'Rendering…' : story.renderedFile ? 'Render again' : 'Render MP4'}
          </button>
          {story.renderedFile && (
            <a href={`/api/story/${story.id}/export?kind=video`} className="flex items-center gap-2 border border-accent text-accent text-sm px-4 py-2.5 rounded-badge hover:bg-accent hover:text-slate-950 transition-colors">
              <Download className="w-4 h-4" /> Download MP4
            </a>
          )}
        </div>
        {renderInfo && (
          <p className="text-xs font-mono text-text-muted">
            Rendered {renderInfo.durationSeconds}s · captions {renderInfo.captionsBurned ? 'burned in' : 'available as SRT (burn-in unavailable on this machine)'} · dialogue audio is voiced per character and muxed into the render.
          </p>
        )}
      </div>

      <div className="grid md:grid-cols-2 gap-4">
        <a href={`/api/story/${story.id}/export?kind=package`} className="bg-surface border border-border-custom rounded-card p-5 hover:border-accent/60 transition-colors block">
          <FileJson className="w-5 h-5 text-accent" />
          <h4 className="font-display font-semibold text-text-primary mt-2">Production package</h4>
          <p className="text-text-muted text-sm mt-1">The full render plan, captions and publish pack as one file — finish the film in any editor.</p>
        </a>
        <a href={`/api/story/${story.id}/export?kind=srt`} className="bg-surface border border-border-custom rounded-card p-5 hover:border-accent/60 transition-colors block">
          <FileText className="w-5 h-5 text-accent" />
          <h4 className="font-display font-semibold text-text-primary mt-2">Captions (SRT)</h4>
          <p className="text-text-muted text-sm mt-1">Timed captions for this story, ready for any platform's subtitle upload.</p>
        </a>
      </div>

      <div className="bg-surface border border-border-custom rounded-card p-6 space-y-2">
        <h3 className="font-display font-semibold text-text-primary">Publish pack</h3>
        <p className="text-sm text-text-primary"><span className="text-text-muted font-mono text-[10px] uppercase tracking-wider block">Title</span>{story.title}</p>
        <p className="text-sm text-text-primary"><span className="text-text-muted font-mono text-[10px] uppercase tracking-wider block">Description</span>{story.logline} {story.hook}</p>
        <p className="text-sm text-text-primary"><span className="text-text-muted font-mono text-[10px] uppercase tracking-wider block">Closing line</span>{story.cta}</p>
      </div>
    </section>
  );
}
