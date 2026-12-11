'use client';

// Motion — honest state (studio sweep 2026-12-11). The previous page was
// a CSS-shape simulator that ran a fake render progress bar and alerted
// "Render complete! 4K MP4" without producing any file. There is no
// standalone motion-ads backend yet, so this page says so plainly.

import React from 'react';
import Link from 'next/link';
import { PageHeader } from '@/components/ui/PageHeader';
import { Film, Clapperboard } from 'lucide-react';

export default function MotionPage() {
  return (
    <div className="space-y-8 font-sans text-xs">
      <PageHeader
        title="Motion"
        description="Animated product and title motion for your films."
      />
      <div className="bg-surface border border-border-custom p-8 rounded-card max-w-2xl space-y-4">
        <div className="flex items-center gap-2">
          <Film className="w-5 h-5 text-accent" />
          <h3 className="font-display font-bold text-sm uppercase tracking-wider text-text-primary">
            Coming soon
          </h3>
        </div>
        <p className="text-text-muted leading-relaxed">
          A standalone motion studio is not available yet, and we would rather tell you that than
          show you a simulation. Motion is already part of every film you render today: Story
          Studio animates each scene image with camera movement, dissolves and captions, voiced
          and exported as a finished video.
        </p>
        <Link
          href="/story"
          className="inline-flex py-2.5 px-4 bg-accent hover:bg-accent-hover text-white font-semibold rounded-sm items-center gap-2 transition-colors"
        >
          <Clapperboard className="w-3.5 h-3.5" />
          <span>Open Story Studio</span>
        </Link>
      </div>
    </div>
  );
}
