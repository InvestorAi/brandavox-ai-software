// Zreela API — Story projects: list & create (Story Architect generation)
// Location: src/app/api/story/route.ts

import { NextRequest, NextResponse } from 'next/server';
import { runAgent } from '@/lib/ai/agentRouter';
import type { StoryAgentOutput } from '@/types/ai.types';
import { listStories, newStoryId, saveStory } from '@/lib/story/store';
import { requireStoryAccess } from '@/lib/story/access';
import { CREDIT_COSTS } from '@/config/pricing';
import { checkRateLimit, refundCredits, reserveCredits } from '@/lib/credits/server';
import { stripStoryInternals } from '@/lib/story/validate';
import type { AspectRatio, StoryPlatform, StoryProject } from '@/lib/story/types';

function tooManyRequests(retryAfterSeconds: number) {
  return NextResponse.json(
    { success: false, data: null, error: 'Too many requests — please wait a moment and try again' },
    { status: 429, headers: { 'Retry-After': String(retryAfterSeconds) } }
  );
}

function creditsUsedUp() {
  return NextResponse.json(
    { success: false, data: null, error: "Your plan's credits for this period are used up" },
    { status: 402 }
  );
}

export async function GET() {
  const access = await requireStoryAccess();
  if (!access.ok) return access.response;

  try {
    const stories = await listStories(access.organizationId);
    return NextResponse.json({ success: true, data: stories.map(stripStoryInternals), error: null });
  } catch (err) {
    console.error('Error listing story projects:', err);
    return NextResponse.json(
      { success: false, data: null, error: 'Server error' },
      { status: 500 }
    );
  }
}

export async function POST(request: NextRequest) {
  const access = await requireStoryAccess();
  if (!access.ok) return access.response;

  try {
    const rate = await checkRateLimit(access.organizationId, 'story-create');
    if (!rate.allowed) return tooManyRequests(rate.retryAfterSeconds);

    const body = await request.json();
    const { idea, niche, platform, aspectRatio, format } = body as {
      idea?: string;
      niche?: string;
      platform?: StoryPlatform;
      aspectRatio?: AspectRatio;
      /** 'dialogue' asks the Architect for a speaker-tagged dialogue
       *  script (Netify format); anything else keeps narration shape. */
      format?: string;
    };

    if (typeof idea !== 'string' || !idea.trim()) {
      return NextResponse.json(
        { success: false, data: null, error: 'A story idea is required' },
        { status: 400 }
      );
    }
    if (idea.trim().length > 2000) {
      return NextResponse.json(
        { success: false, data: null, error: 'Keep the idea under 2,000 characters' },
        { status: 400 }
      );
    }
    const nicheText = typeof niche === 'string' ? niche.trim().slice(0, 120) : '';
    const platformValue: StoryPlatform =
      platform === 'tiktok' || platform === 'reels' || platform === 'shorts' ? platform : 'youtube';
    const aspectValue: AspectRatio =
      aspectRatio === '9:16' || aspectRatio === '1:1' || aspectRatio === '4:5' ? aspectRatio : '16:9';

    // Reserve before generation; refunded below on any failure.
    const reservation = await reserveCredits(access.organizationId, {
      text: CREDIT_COSTS.storyScript,
    });
    if (reservation && !reservation.sufficient) return creditsUsedUp();
    const balance = reservation?.balance ?? null;
    try {

    const aiResult = await runAgent<StoryAgentOutput>({
      organizationId: access.organizationId,
      agent: 'story',
      userInput: {
        idea: idea.trim(),
        niche: nicheText || 'general storytelling',
        platform: platformValue,
        aspectRatio: aspectValue,
        ...(format === 'dialogue' ? { format: 'dialogue' } : {}),
      },
    });

    if (!aiResult.success || !aiResult.data) {
      await refundCredits(access.organizationId, { text: CREDIT_COSTS.storyScript });
      // Neutral wording only — provider/model detail stays server-side.
      return NextResponse.json(
        { success: false, data: null, error: 'The Story Architect could not write this script just now. Nothing was charged — please try again.' },
        { status: 502 }
      );
    }

    const draft = aiResult.data;
    const now = new Date().toISOString();
    const project: StoryProject = {
      id: newStoryId(),
      organization_id: access.organizationId,
      title: draft.title,
      idea: idea.trim(),
      niche: nicheText || 'general',
      platform: platformValue,
      aspectRatio: aspectValue,
      status: 'script_ready',
      hook: draft.hook,
      logline: draft.logline,
      scenes: draft.scenes.map((s) => ({ ...s, imageUrl: null })),
      ...(draft.characters?.length ? { characters: draft.characters } : {}),
      music: draft.music,
      cta: draft.cta,
      editingDirections: draft.editingDirections,
      voiceId: null,
      renderedFile: null,
      created_at: now,
      updated_at: now,
    };

    const saved = await saveStory(project);
    return NextResponse.json({
      success: true,
      data: stripStoryInternals(saved),
      meta: balance ? { credits: balance } : undefined,
      error: null,
    });
    } catch (innerErr) {
      await refundCredits(access.organizationId, { text: CREDIT_COSTS.storyScript });
      throw innerErr;
    }
  } catch (err) {
    console.error('Error creating story project:', err);
    return NextResponse.json(
      { success: false, data: null, error: 'Server error' },
      { status: 500 }
    );
  }
}
