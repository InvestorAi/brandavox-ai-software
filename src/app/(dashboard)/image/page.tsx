'use client';

import React, { useEffect, useRef, useState } from 'react';
import { PageHeader } from '@/components/ui/PageHeader';
import {
  Image as ImageIcon,
  Sparkles,
  RefreshCw,
  AlertCircle,
  Download,
  Maximize2,
  Trash2,
  X,
} from 'lucide-react';

type Aspect = '16:9' | '9:16' | '1:1';
type Source = 'ai' | 'stock-openverse' | 'stock-wikimedia';

interface GeneratedImage {
  id: string;
  url: string;
  prompt: string;
  source: Source;
  aspect: Aspect;
  createdAt: string;
  broken?: boolean;
}

const STYLES: Array<{ name: string; value: string; directive: string }> = [
  { name: 'Photorealistic', value: 'photo', directive: 'photorealistic, natural light, sharp detail' },
  { name: 'Cinematic film still', value: 'cinematic', directive: 'cinematic film still, dramatic lighting, shallow depth of field' },
  { name: 'Illustration', value: 'illustration', directive: 'rich digital illustration, painterly detail' },
  { name: 'Minimalist product shot', value: 'minimalist', directive: 'minimalist product photography, clean background, soft shadows' },
  { name: 'No style added', value: 'none', directive: '' },
];

const SOURCE_LABEL: Record<Source, string> = {
  ai: 'AI generated',
  'stock-openverse': 'Stock photo',
  'stock-wikimedia': 'Stock photo',
};

export default function ImageGeneratorPage() {
  const [prompt, setPrompt] = useState('');
  const [aspect, setAspect] = useState<Aspect>('16:9');
  const [style, setStyle] = useState('photo');
  const [isGenerating, setIsGenerating] = useState(false);
  const [elapsed, setElapsed] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [gallery, setGallery] = useState<GeneratedImage[]>([]);
  const [preview, setPreview] = useState<GeneratedImage | null>(null);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);

  useEffect(() => () => {
    if (timerRef.current) clearInterval(timerRef.current);
  }, []);

  const handleGenerate = async () => {
    const trimmed = prompt.trim();
    if (!trimmed || isGenerating) return;
    setError(null);
    setIsGenerating(true);
    setElapsed(0);
    const started = Date.now();
    timerRef.current = setInterval(() => {
      setElapsed(Math.floor((Date.now() - started) / 1000));
    }, 1000);

    const directive = STYLES.find((s) => s.value === style)?.directive ?? '';
    const fullPrompt = directive ? `${trimmed}, ${directive}` : trimmed;

    try {
      const res = await fetch('/api/image/generate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ prompt: fullPrompt, aspect }),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok || !data?.success || !data?.data?.url) {
        setError(
          data?.error ||
            'Image generation could not be completed just now. Nothing was charged — please try again.'
        );
        return;
      }
      setGallery((prev) => [
        {
          id: `img-${Date.now()}`,
          url: data.data.url,
          prompt: trimmed,
          source: data.data.source as Source,
          aspect,
          createdAt: new Date().toISOString().replace('T', ' ').substring(0, 16),
        },
        ...prev,
      ]);
    } catch {
      setError('Connection problem — the image could not be generated. Nothing was charged — please try again.');
    } finally {
      if (timerRef.current) clearInterval(timerRef.current);
      setIsGenerating(false);
    }
  };

  const markBroken = (id: string) => {
    setGallery((prev) => prev.map((img) => (img.id === id ? { ...img, broken: true } : img)));
  };

  const downloadHref = (img: GeneratedImage) =>
    `/api/image/download?url=${encodeURIComponent(img.url)}`;

  return (
    <div className="space-y-8 font-sans text-xs">
      <PageHeader
        title="AI Image Generator"
        description="Describe an image and Zreela generates it for you. Each generation uses 1 image credit; you are only charged when an image is delivered."
      />

      {error && (
        <div className="p-4 bg-red-500/10 border border-red-500/20 text-red-400 rounded-card flex items-start gap-3 text-sm font-sans">
          <AlertCircle className="w-4 h-4 mt-0.5 shrink-0" />
          <div className="flex-1">{error}</div>
          <button
            onClick={handleGenerate}
            disabled={isGenerating || !prompt.trim()}
            className="shrink-0 px-3 py-1.5 border border-red-500/40 text-red-300 font-semibold rounded-sm hover:bg-red-500/10 disabled:opacity-50 cursor-pointer"
          >
            Try again
          </button>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8 items-start">
        {/* Controls */}
        <div className="bg-surface border border-border-custom p-6 rounded-card space-y-5 lg:col-span-1">
          <div className="flex items-center gap-2 pb-3 border-b border-border-custom">
            <ImageIcon className="w-4 h-4 text-accent" />
            <h3 className="font-display font-bold text-xs uppercase tracking-wider text-text-primary font-mono">
              Image Parameters
            </h3>
          </div>

          <div className="space-y-4">
            <div className="space-y-1.5">
              <label className="text-[10px] text-text-muted font-semibold uppercase tracking-wider block">
                Aspect Ratio
              </label>
              <div className="grid grid-cols-3 gap-2">
                {(
                  [
                    { name: '16:9 Landscape', value: '16:9' },
                    { name: '9:16 Portrait', value: '9:16' },
                    { name: '1:1 Square', value: '1:1' },
                  ] as Array<{ name: string; value: Aspect }>
                ).map((ratio) => (
                  <button
                    key={ratio.value}
                    onClick={() => setAspect(ratio.value)}
                    className={`py-2 px-1 border font-mono text-[9px] uppercase rounded-sm cursor-pointer transition-colors ${
                      aspect === ratio.value
                        ? 'border-accent text-accent bg-accent/5'
                        : 'border-border-custom text-text-muted hover:text-text-primary'
                    }`}
                  >
                    {ratio.name}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-1.5">
              <label className="text-[10px] text-text-muted font-semibold uppercase tracking-wider block">
                Visual Style
              </label>
              <select
                value={style}
                onChange={(e) => setStyle(e.target.value)}
                className="w-full px-3 py-2 bg-background border border-border-custom text-text-primary focus:outline-none focus:border-accent rounded-sm"
              >
                {STYLES.map((s) => (
                  <option key={s.value} value={s.value}>
                    {s.name}
                  </option>
                ))}
              </select>
            </div>

            <div className="text-[9px] text-text-muted font-mono bg-background/50 border border-border-custom/40 p-2.5 rounded-sm leading-relaxed">
              Cost: 1 image credit, charged only when an image is delivered. Generation can take up to a minute.
              Free-plan images carry a Zreela watermark; paid plans remove it.
            </div>

            <button
              onClick={handleGenerate}
              disabled={isGenerating || !prompt.trim()}
              className="w-full py-2.5 px-4 bg-accent hover:bg-accent-hover disabled:opacity-50 text-white font-semibold rounded-sm flex items-center justify-center gap-2 cursor-pointer transition-colors"
            >
              {isGenerating ? (
                <>
                  <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                  <span>Generating… {elapsed}s</span>
                </>
              ) : (
                <>
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>Generate Image</span>
                </>
              )}
            </button>
          </div>
        </div>

        {/* Prompt + gallery */}
        <div className="lg:col-span-2 space-y-6">
          <div className="bg-surface border border-border-custom p-6 rounded-card space-y-4">
            <span className="text-[10px] text-text-muted font-bold font-mono uppercase tracking-wider block">
              Describe Your Image
            </span>
            <textarea
              value={prompt}
              onChange={(e) => setPrompt(e.target.value)}
              rows={4}
              maxLength={1000}
              className="w-full p-4 bg-background border border-border-custom text-text-primary text-xs font-mono focus:outline-none focus:border-accent rounded-sm resize-none leading-relaxed"
              placeholder="e.g. A Lagos market trader arranging bright fabrics at golden hour"
            />
          </div>

          {isGenerating && (
            <div className="bg-surface border border-border-custom p-5 rounded-card flex items-center gap-3 text-text-muted">
              <RefreshCw className="w-4 h-4 text-accent animate-spin shrink-0" />
              <span>
                Generating your image… {elapsed}s. AI generation can take up to a minute — keep this page open.
              </span>
            </div>
          )}

          <div className="space-y-4">
            <h4 className="font-display font-semibold text-sm text-text-primary uppercase tracking-wider">
              Your Images
            </h4>

            {gallery.length === 0 && !isGenerating ? (
              <div className="bg-surface border border-border-custom rounded-card p-8 text-center text-text-muted">
                No images yet. Describe one above and press Generate Image.
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {gallery.map((img) => (
                  <div
                    key={img.id}
                    className="bg-surface border border-border-custom rounded-card overflow-hidden group hover:border-accent/40 transition-colors relative"
                  >
                    <div
                      className={`relative bg-background overflow-hidden border-b border-border-custom ${
                        img.aspect === '9:16' ? 'aspect-[9/16]' : img.aspect === '1:1' ? 'aspect-square' : 'aspect-video'
                      }`}
                    >
                      {img.broken ? (
                        <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 p-6 text-center">
                          <AlertCircle className="w-6 h-6 text-red-400" />
                          <p className="text-text-muted">
                            This image could not be loaded. Generate it again to get a fresh copy.
                          </p>
                          <button
                            onClick={handleGenerate}
                            disabled={isGenerating}
                            className="px-3 py-1.5 border border-border-custom text-text-primary font-semibold rounded-sm hover:border-accent disabled:opacity-50 cursor-pointer"
                          >
                            Generate again
                          </button>
                        </div>
                      ) : (
                        <>
                          <img
                            src={img.url}
                            alt={img.prompt}
                            className="w-full h-full object-cover cursor-pointer"
                            loading="lazy"
                            onClick={() => setPreview(img)}
                            onError={() => markBroken(img.id)}
                          />
                          <div className="absolute inset-0 bg-background/80 opacity-0 group-hover:opacity-100 flex items-center justify-center transition-opacity gap-3 pointer-events-none">
                            <button
                              onClick={() => setPreview(img)}
                              className="p-2 bg-zinc-900 border border-border-custom rounded-sm text-text-primary hover:border-accent cursor-pointer pointer-events-auto"
                              title="Preview"
                            >
                              <Maximize2 className="w-4 h-4" />
                            </button>
                            <a
                              href={downloadHref(img)}
                              download
                              className="p-2 bg-zinc-900 border border-border-custom rounded-sm text-text-primary hover:border-accent cursor-pointer pointer-events-auto"
                              title="Download"
                            >
                              <Download className="w-4 h-4" />
                            </a>
                            <button
                              onClick={() => setGallery((prev) => prev.filter((g) => g.id !== img.id))}
                              className="p-2 bg-zinc-900 border border-border-custom rounded-sm text-red-400 hover:border-red-500 cursor-pointer pointer-events-auto"
                              title="Remove from list"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        </>
                      )}
                    </div>
                    <div className="p-4 space-y-2">
                      <p className="font-medium text-text-primary line-clamp-2 italic font-sans text-xs">
                        “{img.prompt}”
                      </p>
                      <div className="flex justify-between text-[9px] text-text-muted font-mono uppercase">
                        <span>{SOURCE_LABEL[img.source]}</span>
                        <span>{img.aspect}</span>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Fullscreen preview */}
      {preview && (
        <div
          onClick={() => setPreview(null)}
          className="fixed inset-0 z-50 bg-black/95 flex items-center justify-center p-6 cursor-zoom-out"
        >
          <div
            className="relative max-w-4xl max-h-[85vh] overflow-hidden border border-zinc-800 bg-zinc-950"
            onClick={(e) => e.stopPropagation()}
          >
            {preview.broken ? (
              <div className="p-10 flex flex-col items-center gap-3 text-center text-zinc-300">
                <AlertCircle className="w-8 h-8 text-red-400" />
                <p>This image could not be loaded. Generate it again to get a fresh copy.</p>
              </div>
            ) : (
              <img
                src={preview.url}
                alt={preview.prompt}
                className="max-w-full max-h-[80vh] object-contain"
                onError={() => {
                  markBroken(preview.id);
                  setPreview({ ...preview, broken: true });
                }}
              />
            )}
            <div className="p-4 bg-zinc-950 border-t border-zinc-800 flex justify-between items-center text-xs font-mono text-zinc-400">
              <span>{SOURCE_LABEL[preview.source]} · {preview.aspect}</span>
              <div className="flex items-center gap-4">
                {!preview.broken && (
                  <a
                    href={downloadHref(preview)}
                    download
                    className="text-accent hover:underline flex items-center gap-1 font-bold uppercase text-[10px]"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>Download</span>
                  </a>
                )}
                <button
                  onClick={() => setPreview(null)}
                  className="flex items-center gap-1 font-bold uppercase text-[10px] text-zinc-300 hover:text-white cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                  <span>Close</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
