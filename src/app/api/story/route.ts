// Zreela API — Story projects: list & create (Story Architect generation)
// Location: src/app/api/story/route.ts

import { NextRequest, NextResponse } from 'next/server';
import { runAgent } from '@/lib/ai/agentRouter';
import type { StoryAgentOutput } from '@/types/ai.types';
import { listStories, newStoryId, saveStory } from '@/lib/story/store';
import { requireStoryAccess } from '@/lib/story/access';
import type { AspectRatio, StoryPlatform, StoryProject } from '@/lib/story/types';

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
    return NextResponse.json({ success: true, data: saved, meta: aiResult.meta, error: null });
  } catch (err) {
    console.error('Error creating story project:', err);
    return NextResponse.json(
      { success: false, data: null, error: 'Server error' },
      { status: 500 }
    );
  }
}
