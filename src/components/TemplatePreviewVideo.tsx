'use client';

// TemplatePreviewVideo — muted looping stock-footage preview inside a
// landing-page template card. Plays only while the card is on screen
// (its own IntersectionObserver pauses it off-screen) and never
// autoplays for reduced-motion visitors — the card's gradient behind
// it is the poster/fallback, so a failed or unloaded video never
// leaves a hole. The clip is decorative: the card's text carries the
// meaning, so the video is hidden from assistive tech.

import { useEffect, useRef, useState } from 'react';

export default function TemplatePreviewVideo({ src }: { src: string }) {
  const ref = useRef<HTMLVideoElement>(null);
  const [failed, setFailed] = useState(false);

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
      { threshold: 0.2 },
    );
    io.observe(video);
    return () => io.disconnect();
  }, []);

  if (failed) return null;

  return (
    <video
      ref={ref}
      className="pointer-events-none absolute inset-0 w-full h-full object-cover"
      src={src}
      muted
      loop
      playsInline
      preload="metadata"
      aria-hidden="true"
      tabIndex={-1}
      onError={() => setFailed(true)}
    />
  );
}
