'use client';

// Voice Studio — native African voiceover (2026-12-13).
// Real server-side neural voices: Nigeria (Abeo, Ezinne), Kenya,
// Tanzania, South Africa, Ethiopia, Somalia and North Africa, male
// and female, with child/young/adult/elder prosody styling. Generate
// returns a real MP3 you can play and download. No device speech,
// no fake models: if generation fails, the page says so.

import React, { useEffect, useMemo, useRef, useState } from 'react';
import { PageHeader } from '@/components/ui/PageHeader';
import { Volume2, Play, Download, AlertCircle, Info, Check } from 'lucide-react';
import { NATIVE_VOICES, VOICE_AGE_STYLES, type VoiceAgeStyle } from '@/lib/voice/catalog';

export default function VoiceStudioPage() {
  const [scriptText, setScriptText] = useState('');
  const [voiceId, setVoiceId] = useState('en-NG-EzinneNeural');
  const [age, setAge] = useState<VoiceAgeStyle>('adult');
  const [country, setCountry] = useState('All');
  const [gender, setGender] = useState('All');
  const [rate, setRate] = useState(1.0);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [audioUrl, setAudioUrl] = useState<string | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);

  useEffect(() => {
    const scriptParam = new URLSearchParams(window.location.search).get('script');
    if (scriptParam) setScriptText(scriptParam.slice(0, 1200));
  }, []);

  const countries = useMemo(
    () => ['All', ...Array.from(new Set(NATIVE_VOICES.map((v) => v.country)))],
    []
  );
  const shown = NATIVE_VOICES.filter(
    (v) => (country === 'All' || v.country === country) && (gender === 'All' || v.gender === gender)
  );
  const selected = NATIVE_VOICES.find((v) => v.id === voiceId);

  const generate = async () => {
    setError(null);
    setBusy(true);
    try {
      const res = await fetch('/api/voice/synthesize', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text: scriptText.trim(), voiceId, age, rate }),
      });
      if (!res.ok) {
        const json = await res.json().catch(() => null);
        throw new Error(json?.error || 'Voice generation failed. Try again.');
      }
      const blob = await res.blob();
      setAudioUrl((prev) => {
        if (prev) URL.revokeObjectURL(prev);
        return URL.createObjectURL(blob);
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Voice generation failed. Try again.');
    } finally {
      setBusy(false);
    }
  };

  useEffect(() => {
    if (audioUrl && audioRef.current) audioRef.current.play().catch(() => {});
  }, [audioUrl]);

  return (
    <div className="space-y-8 font-sans text-xs">
      <PageHeader
        title="Voice Studio"
        description="Native African voiceover: Nigerian, Kenyan, Tanzanian, South African and more, male and female. Generate real MP3 audio for your films and adverts."
      />
      <div className="p-4 bg-surface border border-border-custom rounded-card flex items-start gap-3 text-text-muted leading-relaxed">
        <Info className="w-4 h-4 mt-0.5 shrink-0 text-accent" />
        <p>
          {NATIVE_VOICES.length} native neural voices, generated on Zreela servers, not your device.
          Age choices are honest styling of the same native voice: child and young lift the pitch,
          elder lowers and slows it. One generation holds up to 1,200 characters.
        </p>
      </div>
      {error && (
        <div className="p-4 bg-red-500/10 border border-red-500/20 text-red-400 rounded-card flex items-start gap-3 text-sm">
          <AlertCircle className="w-4 h-4 mt-0.5 shrink-0" />
          <p>{error}</p>
        </div>
      )}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8 items-start">
        <div className="bg-surface border border-border-custom p-6 rounded-card space-y-5 lg:col-span-1">
          <div className="flex items-center gap-2 pb-3 border-b border-border-custom">
            <Volume2 className="w-4 h-4 text-accent" />
            <h3 className="font-display font-bold text-xs uppercase tracking-wider text-text-primary font-mono">Native Voice</h3>
          </div>
          <div className="flex gap-2">
            <select value={country} onChange={(e) => setCountry(e.target.value)}
              className="flex-1 px-2 py-2 bg-background border border-border-custom text-text-primary rounded-sm focus:outline-none focus:border-accent">
              {countries.map((c) => <option key={c} value={c}>{c === 'All' ? 'All countries' : c}</option>)}
            </select>
            <select value={gender} onChange={(e) => setGender(e.target.value)}
              className="flex-1 px-2 py-2 bg-background border border-border-custom text-text-primary rounded-sm focus:outline-none focus:border-accent">
              <option value="All">Male + female</option>
              <option value="female">Female</option>
              <option value="male">Male</option>
            </select>
          </div>
          <div className="space-y-2 max-h-[380px] overflow-y-auto pr-1">
            {shown.map((v) => (
              <button key={v.id} onClick={() => setVoiceId(v.id)}
                className={`w-full text-left p-3 border rounded-card cursor-pointer transition-colors ${voiceId === v.id ? 'border-accent bg-accent/5' : 'border-border-custom hover:border-accent/50'}`}>
                <span className="flex items-center justify-between">
                  <span className="font-semibold text-text-primary text-sm">{v.name}</span>
                  {voiceId === v.id && <Check className="w-4 h-4 text-accent" />}
                </span>
                <span className="block text-text-muted mt-0.5">{v.note}</span>
                <span className="block text-[10px] font-mono uppercase text-text-muted mt-1">
                  {v.gender} · {v.language} · {v.country}
                </span>
              </button>
            ))}
          </div>
          <div className="space-y-1.5">
            <label className="text-[10px] text-text-muted font-semibold uppercase tracking-wider block">Age styling</label>
            <div className="grid grid-cols-4 gap-1">
              {(Object.keys(VOICE_AGE_STYLES) as VoiceAgeStyle[]).map((a) => (
                <button key={a} onClick={() => setAge(a)}
                  className={`py-1.5 px-1 border rounded-sm capitalize cursor-pointer ${age === a ? 'border-accent text-accent' : 'border-border-custom text-text-muted'}`}>
                  {a}
                </button>
              ))}
            </div>
          </div>
          <div className="space-y-1.5">
            <label className="text-[10px] text-text-muted font-semibold uppercase tracking-wider block">
              Speaking speed: {rate.toFixed(2)}x
            </label>
            <input type="range" min="0.5" max="1.75" step="0.05" value={rate}
              onChange={(e) => setRate(Number(e.target.value))}
              className="w-full h-1 bg-border-custom rounded-lg appearance-none cursor-pointer accent-accent" />
          </div>
        </div>
        <div className="lg:col-span-2 space-y-4">
          <div className="bg-surface border border-border-custom p-6 rounded-card space-y-4">
            <span className="text-[10px] text-text-muted font-bold font-mono uppercase tracking-wider block">
              Script{selected ? ` · ${selected.name}, ${selected.country}, ${age}` : ''}
            </span>
            <textarea
              value={scriptText}
              onChange={(e) => setScriptText(e.target.value.slice(0, 1200))}
              rows={10}
              className="w-full p-4 bg-background border border-border-custom text-text-primary text-xs font-mono focus:outline-none focus:border-accent rounded-sm resize-none leading-relaxed"
              placeholder="Type the words you want spoken, in the voice language you picked…"
            />
            <p className="text-[10px] text-text-muted font-mono">{scriptText.length} / 1,200 characters</p>
            <button onClick={generate} disabled={busy || !scriptText.trim()}
              className="w-full py-2.5 px-4 bg-accent hover:bg-accent-hover disabled:opacity-50 text-white font-semibold rounded-sm flex items-center justify-center gap-2 cursor-pointer transition-colors">
              <Play className="w-3.5 h-3.5 fill-current" />
              <span>{busy ? 'Generating voice…' : 'Generate Voiceover'}</span>
            </button>
            {audioUrl && (
              <div className="space-y-3 pt-2 border-t border-border-custom/60">
                <audio ref={audioRef} controls src={audioUrl} className="w-full" />
                <a href={audioUrl} download={`zreela-voice-${selected?.name.toLowerCase() ?? 'voiceover'}.mp3`}
                  className="inline-flex items-center gap-1.5 py-2 px-3 border border-border-custom hover:border-accent text-text-primary text-[10px] font-mono font-bold uppercase rounded-sm transition-all">
                  <Download className="w-3.5 h-3.5" /> Download MP3
                </a>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
