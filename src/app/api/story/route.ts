// Zreela API — Story projects: list & create (Story Architect generation)
// Location: src/app/api/story/route.ts

import { NextRequest, NextResponse } from 'next/server';
import { runAgent } from '@/lib/ai/agentRouter';
import type { StoryAgentOutput } from '@/types/ai.types';
import { listStories, newStoryId, saveStory } from '@/lib/story/store';
import { requireStoryAccess } from '@/lib/story/access';
import { CREDIT_COSTS } from '@/config/pricing';
import { chargeCredits, checkCredits, checkRateLimit } from '@/lib/credits/server';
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
    return NextResponse.json({ success: true, data: stories, error: null });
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

    if (!idea || !idea.trim()) {
      return NextResponse.json(
        { success: false, data: null, error: 'A story idea is required' },
        { status: 400 }
      );
    }

    const creditCheck = await checkCredits(access.organizationId, {
      text: CREDIT_COSTS.storyScript,
    });
    if (creditCheck && !creditCheck.sufficient) return creditsUsedUp();

    const aiResult = await runAgent<StoryAgentOutput>({
      organizationId: access.organizationId,
      agent: 'story',
      userInput: {
        idea: idea.trim(),
        niche: niche || 'general storytelling',
        platform: platform || 'youtube',
        aspectRatio: aspectRatio || '16:9',
        ...(format === 'dialogue' ? { format: 'dialogue' } : {}),
      },
    });

    if (!aiResult.success || !aiResult.data) {
      return NextResponse.json(
        { success: false, data: null, error: aiResult.error || 'The Story Architect could not write this script' },
        { status: 500 }
      );
    }

    const draft = aiResult.data;
    const now = new Date().toISOString();
    const project: StoryProject = {
      id: newStoryId(),
      organization_id: access.organizationId,
      title: draft.title,
      idea: idea.trim(),
      niche: niche || 'general',
      platform: platform || 'youtube',
      aspectRatio: aspectRatio || '16:9',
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
    const balance = await chargeCredits(access.organizationId, {
      text: CREDIT_COSTS.storyScript,
    });
    return NextResponse.json({
      success: true,
      data: saved,
      meta: { ...(aiResult.meta ?? {}), ...(balance ? { credits: balance } : {}) },
      error: null,
    });
  } catch (err) {
    console.error('Error creating story project:', err);
    return NextResponse.json(
      { success: false, data: null, error: 'Server error' },
      { status: 500 }
    );
  }
}
