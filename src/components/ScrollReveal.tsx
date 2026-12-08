'use client';

// ScrollReveal — progressive-enhancement scroll animations for the public
// marketing pages. Elements opt in with a data-reveal="left|right|up"
// attribute. This component is the only thing that ever hides them: it adds
// the .rv-init class (initial hidden/offset state) from JS, then an
// IntersectionObserver adds .rv-in as each element enters the viewport.
// If JS fails, the observer is unavailable, or the visitor prefers reduced
// motion, nothing is ever hidden and the page reads normally.
//
// Elements that must move as a pair (a card and its text, the hero pair)
// carry data-reveal-sync: they skip the sibling stagger so both start at
// the same moment with the same duration and easing.

import { useEffect } from 'react';

export default function ScrollReveal() {
  useEffect(() => {
    const els = Array.from(
      document.querySelectorAll<HTMLElement>('[data-reveal]'),
    );
    if (els.length === 0) return;
    if (!('IntersectionObserver' in window)) return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

    // Gentle stagger for elements that share a parent (card grids, lists).
    const seen = new Map<Element, number>();
    els.forEach((el) => {
      const parent = el.parentElement;
      const index = parent ? (seen.get(parent) ?? 0) : 0;
      if (parent) seen.set(parent, index + 1);
      if (!el.hasAttribute('data-reveal-sync')) {
        // Wipe items (the FAQ list) cascade more slowly so they read
        // as a sequence arriving down the list.
        const step = el.dataset.reveal === 'wipe' ? 150 : 80;
        const cap = el.dataset.reveal === 'wipe' ? 750 : 400;
        el.style.transitionDelay = `${Math.min(index * step, cap)}ms`;
      }
      el.classList.add('rv-init');
    });

    const cleanup = (el: HTMLElement) => {
      el.classList.remove('rv-init', 'rv-in');
      el.style.transitionDelay = '';
    };

    const io = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (!entry.isIntersecting) return;
          const el = entry.target as HTMLElement;
          io.unobserve(el);
          el.classList.add('rv-in');
          // Once the reveal has played, hand the element back to its
          // natural styles so hover transitions are never delayed.
          const timer = window.setTimeout(() => cleanup(el), 1400);
          el.addEventListener(
            'transitionend',
            () => {
              window.clearTimeout(timer);
              cleanup(el);
            },
            { once: true },
          );
        });
      },
      { threshold: 0.12, rootMargin: '0px 0px -6% 0px' },
    );

    els.forEach((el) => io.observe(el));
    return () => io.disconnect();
  }, []);

  return null;
}
