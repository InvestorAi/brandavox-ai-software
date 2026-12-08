'use client';

// RotatingPhrase — the hero headline's highlighted phrase cycles through
// the story kinds Zreela makes and back: "finished story video" →
// "folktale video" → "mystery story" → "history lesson" →
// "business story" → "faceless video" → …
//
// All phrases are stacked in one inline-grid cell, so the box is always
// sized by the longest phrase and the layout never jumps. Only the
// active phrase is visible; a crossfade with a slight rise swaps them
// every ~2.8s. The server/no-JS render has phrase one active, so the
// static headline reads "finished story video". Rotation is JS-driven
// and never starts under prefers-reduced-motion. The whole rotator is
// aria-hidden — the h1 carries the original sentence as its label.

import { useEffect, useState } from 'react';

const PHRASES = [
  'finished story video',
  'folktale video',
  'mystery story',
  'history lesson',
  'business story',
  'faceless video',
];

const ROTATE_MS = 2800;

export default function RotatingPhrase() {
  const [index, setIndex] = useState(0);

  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const id = window.setInterval(() => {
      setIndex((i) => (i + 1) % PHRASES.length);
    }, ROTATE_MS);
    return () => window.clearInterval(id);
  }, []);

  return (
    <span className="rotator" aria-hidden="true">
      {PHRASES.map((phrase, i) => (
        <span
          key={phrase}
          className={`rotator-phrase bg-gradient-to-r from-[#2262FF] via-[#00B6FF] to-[#5EE3FF] bg-clip-text text-transparent ${
            i === index ? 'is-active' : ''
          }`}
        >
          {phrase}
        </span>
      ))}
    </span>
  );
}
