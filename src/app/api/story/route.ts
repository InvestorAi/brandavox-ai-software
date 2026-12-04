// Striloop API — Story projects: list & create (Story Architect generation)
// Location: src/app/api/story/route.ts

import { NextRequest, NextResponse } from 'next/server';
import { runAgent } from '@/lib/ai/agentRouter';
import type { StoryAgentOutput } from '@/types/ai.types';
import { LOCAL_ORG_ID, listStories, newStoryId, saveStory } from '@/lib/story/store';
import type { AspectRatio, StoryPlatform, StoryProject } from '@/lib/story/types';

export async function GET() {
  const stories = listStories(LOCAL_ORG_ID);
  return NextResponse.json({ success: true, data: stories, error: null });
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { idea, niche, platform, aspectRatio } = body as {
      idea?: string;
      niche?: string;
      platform?: StoryPlatform;
      aspectRatio?: AspectRatio;
    };

    if (!idea || !idea.trim()) {
      return NextResponse.json(
        { success: false, data: null, error: 'A story idea is required' },
        { status: 400 }
      );
    }

    const aiResult = await runAgent<StoryAgentOutput>({
      organizationId: LOCAL_ORG_ID,
      agent: 'story',
      userInput: {
        idea: idea.trim(),
        niche: niche || 'general storytelling',
        platform: platform || 'youtube',
        aspectRatio: aspectRatio || '16:9',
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
      organization_id: LOCAL_ORG_ID,
      title: draft.title,
      idea: idea.trim(),
      niche: niche || 'general',
      platform: platform || 'youtube',
      aspectRatio: aspectRatio || '16:9',
      status: 'script_ready',
      hook: draft.hook,
      logline: draft.logline,
      scenes: draft.scenes.map((s) => ({ ...s, imageUrl: null })),
      music: draft.music,
      cta: draft.cta,
      editingDirections: draft.editingDirections,
      voiceId: null,
      renderedFile: null,
      created_at: now,
      updated_at: now,
    };

    const saved = saveStory(project);
    return NextResponse.json({ success: true, data: saved, meta: aiResult.meta, error: null });
  } catch (err: any) {
    console.error('Error creating story project:', err);
    return NextResponse.json(
      { success: false, data: null, error: err.message || 'Server error' },
      { status: 500 }
    );
  }
}
