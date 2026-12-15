'use client';

// LogoIntro — Zreela opening intro (owner direction, 2026-12-15):
// the same standard as Strackpoint and Strimecut. A CLEAR full-bleed
// background video (the existing hero clip) at full strength from
// frame one — never blank, white, washed or faded. The original
// Zreela mark ALONE rises gently and settles first; only then do
// the original lockup and tagline reveal; then the intro transitions
// up to reveal the page. Skippable by click, Skip button or Escape;
// shown once per session; prefers-reduced-motion skips it entirely.

import { useCallback, useEffect, useRef, useState } from 'react';
import { ArrowRight } from 'lucide-react';

export default function LogoIntro() {
  const [phase, setPhase] = useState<'intro' | 'exit' | 'done'>('intro');
  const finishedRef = useRef(false);

  const finish = useCallback(() => {
    if (finishedRef.current) return;
    finishedRef.current = true;
    setPhase('done');
  }, []);

  useEffect(() => {
    if (
      window.matchMedia('(prefers-reduced-motion: reduce)').matches ||
      window.location.hash ||
      sessionStorage.getItem('zreela-intro-seen')
    ) {
      finish();
      return;
    }
    sessionStorage.setItem('zreela-intro-seen', '1');
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const exitTimer = setTimeout(() => setPhase('exit'), 2400);
    const doneTimer = setTimeout(finish, 3000);
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') finish();
    };
    window.addEventListener('keydown', onKey);
    return () => {
      clearTimeout(exitTimer);
      clearTimeout(doneTimer);
      window.removeEventListener('keydown', onKey);
      document.body.style.overflow = prevOverflow;
    };
  }, [finish]);

  if (phase === 'done') return null;

  return (
    <div
      role="presentation"
      onClick={finish}
      className={`zr-intro fixed inset-0 z-[9999] flex flex-col items-center justify-center overflow-hidden ${
        phase === 'exit' ? 'zr-intro-exit pointer-events-none' : ''
      }`}
    >
      {/* Background video at full strength, clear and visible from
          frame one. No overlay or fading wash over it; the poster
          (same scene) paints instantly while it loads, and the deep
          purple ground behind means it is never blank. */}
      <video
        aria-hidden="true"
        className="zr-intro-video"
        src="/videos/hero-bg.mp4"
        poster="/videos/hero-poster.jpg"
        autoPlay
        muted
        loop
        playsInline
        preload="auto"
      />

      <button
        type="button"
        onClick={finish}
        className="zr-intro-skip absolute right-6 top-6 z-50 flex cursor-pointer items-center gap-1.5 rounded-full border px-3.5 py-1.5 font-mono text-xs transition-all"
      >
        <span>Skip Intro</span>
        <ArrowRight className="h-3 w-3" />
      </button>

      <div className="relative flex select-none flex-col items-center justify-center p-8">
        <div className="relative flex h-36 w-[min(480px,86vw)] items-center justify-center sm:h-44">
          {/* Original mark alone, rising gently. Untouched, proportional. */}
          <img
            src="/brand/zreela-icon.png"
            alt=""
            aria-hidden="true"
            className="zr-intro-mark absolute inset-0 m-auto h-24 w-24 rounded-[26%] object-cover drop-shadow-[0_14px_40px_rgba(106,0,255,0.65)] sm:h-28 sm:w-28"
            draggable={false}
          />
          {/* Then the original lockup reveals in its place. */}
          <div className="zr-intro-reveal relative z-10 overflow-hidden">
            <img
              src="/brand/zreela-lockup-plain.png"
              alt="Zreela"
              className="h-16 w-auto object-contain sm:h-24"
              draggable={false}
            />
          </div>
        </div>

        <div className="zr-intro-tagline relative z-10 mt-2 flex items-center gap-2">
          <span className="zr-intro-tag font-mono text-xs font-bold uppercase tracking-[0.35em] sm:text-sm">
            Write • Create • Post
          </span>
        </div>
      </div>
    </div>
  );
}
