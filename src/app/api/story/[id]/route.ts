// Striloop API — Story project: read & update
// Location: src/app/api/story/[id]/route.ts

import { NextRequest, NextResponse } from 'next/server';
import { getStory, saveStory } from '@/lib/story/store';
import type { StoryProject } from '@/lib/story/types';

export async function GET(
  _request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const story = getStory(id);
  if (!story) {
    return NextResponse.json({ success: false, data: null, error: 'Story not found' }, { status: 404 });
  }
  return NextResponse.json({ success: true, data: story, error: null });
}

const EDITABLE: Array<keyof StoryProject> = [
  'title',
  'hook',
  'logline',
  'scenes',
  'music',
  'cta',
  'editingDirections',
  'voiceId',
  'status',
  'aspectRatio',
  'platform',
];

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const existing = getStory(id);
    if (!existing) {
      return NextResponse.json({ success: false, data: null, error: 'Story not found' }, { status: 404 });
    }
    const body = (await request.json()) as Partial<StoryProject>;
    const next: StoryProject = { ...existing };
    for (const key of EDITABLE) {
      if (body[key] !== undefined) {
        (next as any)[key] = body[key];
      }
    }
    // Any edit to scenes invalidates a previous render.
    if (body.scenes !== undefined) next.renderedFile = null;
    const saved = saveStory(next);
    return NextResponse.json({ success: true, data: saved, error: null });
  } catch (err: any) {
    console.error('Error updating story project:', err);
    return NextResponse.json(
      { success: false, data: null, error: err.message || 'Server error' },
      { status: 500 }
    );
  }
}
