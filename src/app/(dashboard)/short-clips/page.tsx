'use client';

// Shorts — honest state (studio sweep 2026-12-11). The previous page was
// pure theatre: mock uploads, invented daily tokens and plan tiers, a
// fake compile log, 8K export claims and an alert instead of a file.
// There is no long-video clipping backend in Zreela yet.

import React from 'react';
import Link from 'next/link';
import { PageHeader } from '@/components/ui/PageHeader';
import { Video, Clapperboard } from 'lucide-react';

export default function ShortClipsPage() {
  return (
    <div className="space-y-8 font-sans text-xs">
      <PageHeader
        title="Short Clips Studio"
        description="Short vertical films for TikTok, Reels and YouTube Shorts."
      />
      <div className="bg-surface border border-border-custom p-8 rounded-card max-w-2xl space-y-4">
        <div className="flex items-center gap-2">
          <Video className="w-5 h-5 text-accent" />
          <h3 className="font-display font-bold text-sm uppercase tracking-wider text-text-primary">
            Coming soon
          </h3>
        </div>
        <p className="text-text-muted leading-relaxed">
          Cutting a long video into short clips is not available in Zreela yet — no tool can promise
          a clip will blow up, and we will not pretend to. What works today: create a story in
          Story Studio and choose the 9:16 format to render a vertical short film with voices,
          captions and motion, ready to post.
        </p>
        <Link
          href="/story"
          className="inline-flex py-2.5 px-4 bg-accent hover:bg-accent-hover text-white font-semibold rounded-sm items-center gap-2 transition-colors"
        >
          <Clapperboard className="w-3.5 h-3.5" />
          <span>Create a 9:16 Story Film</span>
        </Link>
      </div>
    </div>
  );
}
