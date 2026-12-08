'use client';

// ScrollReveal — progressive-enhancement scroll animations for the public
// marketing pages. Elements opt in with a data-reveal="left|right|up|wipe"
// attribute. This component is the only thing that ever hides them: it adds
// the .rv-init class (initial hidden/offset state) from JS, then an
// IntersectionObserver adds .rv-in as each element enters the viewport.
// If JS fails, the observer is unavailable, or the visitor prefers reduced
// motion, nothing is ever hidden and the page reads normally.
//
// Fail-visible contract (added after the 2026-12-08 FAQ stranding, where a
// clip-path in the wipe hidden state made elements unobservable): the
// setup is wrapped so any error strips the hidden state from every
// element, and a watchdog re-checks stranded elements once a second —
// anything sitting in the viewport without .rv-in is force-revealed.
// Revealing a card also reveals the [data-reveal] elements inside it:
// inner lines are clipped by the card while its wipe plays, so their own
// observer entries can be missed on a fast scroll — the cascade means a
// landed card never leaves its text behind. The watchdog runs until no
// hidden elements remain at all, so a late stranding is caught too.
// Content can never be left invisible by this system.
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

    const stripHidden = (el: HTMLElement) => {
      el.classList.remove('rv-init', 'rv-in');
      el.style.transitionDelay = '';
      el.style.animationDelay = '';
    };

    let io: IntersectionObserver | null = null;
    let watchdog: number | null = null;

    try {
      const reveal = (el: HTMLElement) => {
        if (!el.classList.contains('rv-init') || el.classList.contains('rv-in')) return;
        io?.unobserve(el);
        el.classList.add('rv-in');
        // Cascade: a landed card takes its inner [data-reveal] lines with
        // it. Their own stagger delays still apply, so the lines keep
        // their reveal-in sequence as the card lands.
        el.querySelectorAll<HTMLElement>('[data-reveal]').forEach((child) => reveal(child));
        // Once the reveal has played, hand the element back to its
        // natural styles so hover transitions are never delayed.
        const timer = window.setTimeout(() => stripHidden(el), 1600);
        el.addEventListener(
          'transitionend',
          () => {
            window.clearTimeout(timer);
            stripHidden(el);
          },
          { once: true },
        );
      };

      // Gentle stagger for elements that share a parent (card grids, lists).
      const seen = new Map<Element, number>();
      els.forEach((el) => {
        const parent = el.parentElement;
        const index = parent ? (seen.get(parent) ?? 0) : 0;
        if (parent) seen.set(parent, index + 1);
        if (!el.hasAttribute('data-reveal-sync')) {
          // Wipe items (the FAQ list, the studio grid) cascade more
          // slowly so they read as a sequence arriving one after another.
          const step = el.dataset.reveal === 'wipe' ? 150 : 80;
          const cap = el.dataset.reveal === 'wipe' ? 750 : 400;
          const delay = `${Math.min(index * step, cap)}ms`;
          el.style.transitionDelay = delay;
          // The wipe reveal is a keyframe animation, which honours
          // animation-delay, not transition-delay — keep them in step.
          if (el.dataset.reveal === 'wipe') el.style.animationDelay = delay;
        }
        el.classList.add('rv-init');
      });

      io = new IntersectionObserver(
        (entries) => {
          entries.forEach((entry) => {
            if (entry.isIntersecting) reveal(entry.target as HTMLElement);
          });
        },
        { threshold: 0.12, rootMargin: '0px 0px -6% 0px' },
      );
      els.forEach((el) => io?.observe(el));

      // Watchdog: if the observer ever fails to fire for an element that
      // is sitting in the viewport (browser quirk, missed entry, error
      // elsewhere), force-reveal it within a second or so. Below-fold
      // elements are left alone — their normal reveal still applies.
      // The watchdog keeps running until every element has revealed:
      // retiring it on a timer would reopen the stranding window for
      // anything the visitor reaches later in the page.
      watchdog = window.setInterval(() => {
        let stranded = 0;
        els.forEach((el) => {
          if (!el.classList.contains('rv-init') || el.classList.contains('rv-in')) return;
          stranded += 1;
          const rect = el.getBoundingClientRect();
          if (rect.bottom > 0 && rect.top < window.innerHeight) reveal(el);
        });
        if (stranded === 0) {
          if (watchdog) window.clearInterval(watchdog);
          watchdog = null;
        }
      }, 1000);
    } catch {
      // Fail visible: a broken reveal setup must never hide content.
      els.forEach(stripHidden);
    }

    return () => {
      io?.disconnect();
      if (watchdog) window.clearInterval(watchdog);
    };
  }, []);

  return null;
}
