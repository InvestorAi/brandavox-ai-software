'use client';

// Script Translation — real translation via /api/translation (platform AI
// provider). Rebuilt 2026-12-11: the previous page returned hardcoded
// canned text whatever was typed.

import React, { useState } from 'react';
import { PageHeader } from '@/components/ui/PageHeader';
import {
  Languages,
  Globe,
  Sparkles,
  Copy,
  Check,
  RefreshCw,
  AlertCircle,
  Volume2,
} from 'lucide-react';
import Link from 'next/link';

const LANGUAGES = [
  { value: 'swahili', label: 'Swahili (Kiswahili)' },
  { value: 'yoruba', label: 'Yoruba (Yorùbá)' },
  { value: 'pidgin', label: 'Naija Pidgin' },
  { value: 'igbo', label: 'Igbo' },
  { value: 'hausa', label: 'Hausa' },
  { value: 'french', label: 'French (Français)' },
  { value: 'spanish', label: 'Spanish (Español)' },
  { value: 'japanese', label: 'Japanese (日本語)' },
  { value: 'swedish', label: 'Swedish (Svenska)' },
];

export default function ScriptTranslationPage() {
  const [sourceText, setSourceText] = useState('');
  const [targetLang, setTargetLang] = useState('swahili');
  const [useSlang, setUseSlang] = useState(true);
  const [isTranslating, setIsTranslating] = useState(false);
  const [translatedText, setTranslatedText] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  const handleTranslate = async () => {
    setIsTranslating(true);
    setError(null);
    try {
      const res = await fetch('/api/translation', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text: sourceText, language: targetLang, slang: useSlang }),
      });
      const json = await res.json().catch(() => null);
      if (!res.ok || !json?.success) {
        setError(json?.error || 'Translation could not be completed just now. Please try again.');
        return;
      }
      setTranslatedText(json.data.translation);
    } catch {
      setError('Network error — check your connection and try again. Nothing was charged.');
    } finally {
      setIsTranslating(false);
    }
  };

  const handleCopy = () => {
    navigator.clipboard.writeText(translatedText);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="space-y-8 font-sans text-xs">
      <PageHeader
        title="Script Translation"
        description="Translate your script into another language, adapted the way people actually speak it. Free for every signed-in user, up to 20 translations a day."
      />

      {error && (
        <div className="p-4 bg-red-500/10 border border-red-500/20 text-red-400 rounded-card flex items-start gap-3 text-sm">
          <AlertCircle className="w-4 h-4 mt-0.5 shrink-0" />
          <div className="space-y-2">
            <p>{error}</p>
            <button
              onClick={handleTranslate}
              disabled={isTranslating || !sourceText.trim()}
              className="py-1.5 px-3 border border-red-500/40 hover:border-red-400 text-red-300 rounded-sm font-mono text-[10px] uppercase font-bold disabled:opacity-50 cursor-pointer"
            >
              Try again
            </button>
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
        <div className="bg-surface border border-border-custom p-6 rounded-card space-y-5">
          <div className="flex items-center gap-2 pb-3 border-b border-border-custom">
            <Globe className="w-4 h-4 text-accent" />
            <h3 className="font-display font-bold text-xs uppercase tracking-wider text-text-primary font-mono">
              Your Script
            </h3>
          </div>

          <div className="space-y-4">
            <textarea
              value={sourceText}
              onChange={(e) => setSourceText(e.target.value)}
              rows={6}
              maxLength={4000}
              className="w-full p-4 bg-background border border-border-custom text-text-primary font-mono text-xs focus:outline-none focus:border-accent rounded resize-none leading-relaxed"
              placeholder="Type or paste the script you want translated…"
            />
            <div className="text-right text-[9px] text-text-muted font-mono">
              {sourceText.length} / 4,000 characters
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <label className="text-[10px] text-text-muted font-semibold uppercase tracking-wider block">
                  Target Language
                </label>
                <select
                  value={targetLang}
                  onChange={(e) => setTargetLang(e.target.value)}
                  className="w-full px-3 py-2 bg-background border border-border-custom text-text-primary rounded-sm focus:outline-none focus:border-accent"
                >
                  {LANGUAGES.map((l) => (
                    <option key={l.value} value={l.value}>
                      {l.label}
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-1.5 flex flex-col justify-end">
                <label className="flex items-center gap-2 cursor-pointer py-2 px-3 bg-background border border-border-custom rounded-sm select-none">
                  <input
                    type="checkbox"
                    checked={useSlang}
                    onChange={(e) => setUseSlang(e.target.checked)}
                    className="accent-accent cursor-pointer"
                  />
                  <div className="flex flex-col">
                    <span className="font-mono text-[9px] uppercase font-bold text-text-primary">
                      Natural spoken style
                    </span>
                    <span className="text-[8px] text-text-muted leading-tight">
                      Everyday idiom instead of stiff dictionary phrasing
                    </span>
                  </div>
                </label>
              </div>
            </div>

            <button
              onClick={handleTranslate}
              disabled={isTranslating || !sourceText.trim()}
              className="w-full py-2.5 bg-accent hover:bg-accent-hover disabled:opacity-50 text-white font-mono text-xs uppercase tracking-wider font-bold rounded flex items-center justify-center gap-2 cursor-pointer transition-colors"
            >
              {isTranslating ? (
                <>
                  <RefreshCw className="w-4 h-4 animate-spin" />
                  <span>Translating…</span>
                </>
              ) : (
                <>
                  <Sparkles className="w-4 h-4" />
                  <span>Translate Script</span>
                </>
              )}
            </button>
          </div>
        </div>

        <div className="bg-surface border border-border-custom p-6 rounded-card space-y-5">
          <div className="flex items-center justify-between pb-3 border-b border-border-custom">
            <div className="flex items-center gap-2">
              <Languages className="w-4 h-4 text-accent" />
              <h3 className="font-display font-bold text-xs uppercase tracking-wider text-text-primary font-mono">
                Translation
              </h3>
            </div>
            {translatedText && (
              <button
                onClick={handleCopy}
                className="py-1 px-2 border border-border-custom hover:border-accent text-text-primary rounded-sm font-mono text-[9px] uppercase flex items-center gap-1 cursor-pointer transition-all"
              >
                {copied ? <Check className="w-3 h-3 text-emerald-400" /> : <Copy className="w-3 h-3" />}
                <span>{copied ? 'Copied' : 'Copy'}</span>
              </button>
            )}
          </div>

          <div className="space-y-4">
            {translatedText ? (
              <div className="w-full min-h-[130px] p-4 bg-background border border-border-custom rounded text-text-primary font-mono text-xs leading-relaxed whitespace-pre-wrap select-all">
                {translatedText}
              </div>
            ) : (
              <div className="w-full min-h-[130px] border border-dashed border-border-custom/80 rounded flex flex-col items-center justify-center text-text-muted italic text-[10px] px-4 text-center">
                <span>Your translation will appear here.</span>
                <span>AI translation can make mistakes — review names and numbers before you publish.</span>
              </div>
            )}

            {translatedText && (
              <div className="pt-4 border-t border-border-custom/60 flex items-center justify-between">
                <span className="text-[9px] text-text-muted font-mono uppercase">
                  {useSlang ? 'Natural spoken style' : 'Standard written style'}
                </span>
                <Link
                  href={`/voice?script=${encodeURIComponent(translatedText)}`}
                  className="py-1.5 px-3 bg-zinc-900 border border-border-custom hover:border-accent text-text-primary text-[10px] font-mono font-bold uppercase rounded-sm flex items-center gap-1.5 cursor-pointer transition-all"
                >
                  <Volume2 className="w-3.5 h-3.5" />
                  <span>Hear it in Voice Studio</span>
                </Link>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
