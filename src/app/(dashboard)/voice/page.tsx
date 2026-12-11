'use client';

// Voice Studio — honest rebuild (studio sweep 2026-12-11). The previous
// page dressed browser speech up as fake neural models, played fake
// thinking logs, silently showed a word ticker when no regional voice
// existed, and its "Export WAV" button only showed an alert. This page
// previews your script with a voice installed on your device. Finished
// story films are voiced by Zreela's server voices during rendering.

import React, { useCallback, useEffect, useState } from 'react';
import { PageHeader } from '@/components/ui/PageHeader';
import { Volume2, Play, Square, AlertCircle, Info } from 'lucide-react';

export default function VoiceStudioPage() {
  const [scriptText, setScriptText] = useState('');
  const [voices, setVoices] = useState<SpeechSynthesisVoice[]>([]);
  const [selectedVoiceURI, setSelectedVoiceURI] = useState('');
  const [rate, setRate] = useState(1.0);
  const [pitch, setPitch] = useState(1.0);
  const [isPlaying, setIsPlaying] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [supported, setSupported] = useState(true);

  useEffect(() => {
    const scriptParam = new URLSearchParams(window.location.search).get('script');
    if (scriptParam) setScriptText(scriptParam);
  }, []);

  const loadVoices = useCallback(() => {
    const list = window.speechSynthesis.getVoices();
    setVoices(list);
    setSelectedVoiceURI((prev) => {
      if (prev && list.some((v) => v.voiceURI === prev)) return prev;
      const preferred =
        list.find((v) => v.lang.toLowerCase().startsWith('en-ng')) ||
        list.find((v) => v.default) ||
        list[0];
      return preferred ? preferred.voiceURI : '';
    });
  }, []);

  useEffect(() => {
    if (!('speechSynthesis' in window)) {
      setSupported(false);
      return;
    }
    loadVoices();
    window.speechSynthesis.onvoiceschanged = loadVoices;
    return () => {
      window.speechSynthesis.onvoiceschanged = null;
      window.speechSynthesis.cancel();
    };
  }, [loadVoices]);

  const handlePlay = () => {
    if (!supported) return;
    setError(null);
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(scriptText.trim());
    const voice = voices.find((v) => v.voiceURI === selectedVoiceURI);
    if (voice) {
      utterance.voice = voice;
      utterance.lang = voice.lang;
    }
    utterance.rate = rate;
    utterance.pitch = pitch;
    utterance.onstart = () => setIsPlaying(true);
    utterance.onend = () => setIsPlaying(false);
    utterance.onerror = (e) => {
      setIsPlaying(false);
      if (e.error !== 'canceled' && e.error !== 'interrupted') {
        setError('Your browser could not speak this script. Try a different voice, or shorten the text.');
      }
    };
    window.speechSynthesis.speak(utterance);
  };

  const handleStop = () => {
    window.speechSynthesis.cancel();
    setIsPlaying(false);
  };

  return (
    <div className="space-y-8 font-sans text-xs">
      <PageHeader
        title="Voice Studio"
        description="Hear your script read aloud with a voice installed on your device — a quick preview before you build the film."
      />
      <div className="p-4 bg-surface border border-border-custom rounded-card flex items-start gap-3 text-text-muted leading-relaxed">
        <Info className="w-4 h-4 mt-0.5 shrink-0 text-accent" />
        <p>
          This preview uses your device&apos;s own voices, so what you hear depends on your phone or
          computer — and there is no audio file to download from a preview. When you render a story
          in Story Studio, Zreela voices each character with its server voices and bakes the audio
          into the finished film.
        </p>
      </div>
      {!supported && (
        <div className="p-4 bg-red-500/10 border border-red-500/20 text-red-400 rounded-card flex items-start gap-3 text-sm">
          <AlertCircle className="w-4 h-4 mt-0.5 shrink-0" />
          <p>This browser does not support spoken preview. Try Chrome or Edge.</p>
        </div>
      )}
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
            <h3 className="font-display font-bold text-xs uppercase tracking-wider text-text-primary font-mono">Preview Voice</h3>
          </div>
          <div className="space-y-4">
            <div className="space-y-1.5">
              <label className="text-[10px] text-text-muted font-semibold uppercase tracking-wider block">
                Voice on this device ({voices.length} found)
              </label>
              {voices.length === 0 ? (
                <p className="text-text-muted leading-relaxed">
                  No voices found yet. Some browsers load them after a moment — if this stays empty,
                  your device may have no speech voices installed.
                </p>
              ) : (
                <select
                  value={selectedVoiceURI}
                  onChange={(e) => setSelectedVoiceURI(e.target.value)}
                  className="w-full px-3 py-2 bg-background border border-border-custom text-text-primary rounded-sm focus:outline-none focus:border-accent"
                >
                  {voices.map((v) => (
                    <option key={v.voiceURI} value={v.voiceURI}>{v.name} ({v.lang})</option>
                  ))}
                </select>
              )}
            </div>
            <div className="space-y-1.5">
              <label className="text-[10px] text-text-muted font-semibold uppercase tracking-wider block">
                Speaking speed: {rate.toFixed(2)}x
              </label>
              <input type="range" min="0.5" max="1.75" step="0.05" value={rate}
                onChange={(e) => setRate(Number(e.target.value))}
                className="w-full h-1 bg-border-custom rounded-lg appearance-none cursor-pointer accent-accent" />
            </div>
            <div className="space-y-1.5">
              <label className="text-[10px] text-text-muted font-semibold uppercase tracking-wider block">
                Pitch: {pitch.toFixed(2)}
              </label>
              <input type="range" min="0.5" max="1.75" step="0.05" value={pitch}
                onChange={(e) => setPitch(Number(e.target.value))}
                className="w-full h-1 bg-border-custom rounded-lg appearance-none cursor-pointer accent-accent" />
            </div>
            {isPlaying ? (
              <button onClick={handleStop}
                className="w-full py-2.5 px-4 bg-red-600 hover:bg-red-700 text-white font-semibold rounded-sm flex items-center justify-center gap-2 cursor-pointer transition-colors">
                <Square className="w-3.5 h-3.5 fill-current" /><span>Stop</span>
              </button>
            ) : (
              <button onClick={handlePlay}
                disabled={!supported || !scriptText.trim() || voices.length === 0}
                className="w-full py-2.5 px-4 bg-accent hover:bg-accent-hover disabled:opacity-50 text-white font-semibold rounded-sm flex items-center justify-center gap-2 cursor-pointer transition-colors">
                <Play className="w-3.5 h-3.5 fill-current" /><span>Play Preview</span>
              </button>
            )}
          </div>
        </div>
        <div className="lg:col-span-2">
          <div className="bg-surface border border-border-custom p-6 rounded-card space-y-4">
            <span className="text-[10px] text-text-muted font-bold font-mono uppercase tracking-wider block">Script</span>
            <textarea
              value={scriptText}
              onChange={(e) => setScriptText(e.target.value)}
              rows={10}
              className="w-full p-4 bg-background border border-border-custom text-text-primary text-xs font-mono focus:outline-none focus:border-accent rounded-sm resize-none leading-relaxed"
              placeholder="Type or paste the script you want to hear…"
            />
            <p className="text-[10px] text-text-muted font-mono">
              {scriptText.trim() ? `${scriptText.trim().split(/\s+/).length} words` : 'No script yet'}
              {isPlaying ? ' · playing…' : ''}
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
