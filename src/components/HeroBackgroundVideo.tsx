'use client';

// HeroBackgroundVideo — ambient stock-footage background for the home
// hero. Muted and looping; plays only while the hero is on screen
// (IntersectionObserver pauses it off-screen). Under
// prefers-reduced-motion it never autoplays — the poster frame (and
// the shade above it) is the whole treatment. Decorative: aria-hidden.

import { useEffect, useRef } from 'react';

export default function HeroBackgroundVideo() {
  const ref = useRef<HTMLVideoElement>(null);

  useEffect(() => {
    const video = ref.current;
    if (!video) return;
    // React's muted prop does not reliably set the property; autoplay
    // policies check the property, so set it imperatively.
    video.muted = true;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    if (!('IntersectionObserver' in window)) {
      video.play().catch(() => {});
      return;
    }
    const io = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            video.play().catch(() => {});
          } else {
            video.pause();
          }
        });
      },
      { threshold: 0.05 },
    );
    io.observe(video);
    return () => io.disconnect();
  }, []);

  return (
    <video
      ref={ref}
      className="hero-bg-video pointer-events-none absolute inset-0 w-full h-full object-cover"
      src="/videos/hero-bg.mp4"
      poster="/videos/hero-poster.jpg"
      muted
      loop
      playsInline
      preload="metadata"
      aria-hidden="true"
      tabIndex={-1}
    />
  );
}
