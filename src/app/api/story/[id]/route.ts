// Zreela API — Story project: read & update
// Location: src/app/api/story/[id]/route.ts

import { NextRequest, NextResponse } from 'next/server';
import { getStory, saveStory } from '@/lib/story/store';
import { requireStoryAccess } from '@/lib/story/access';
import type { StoryProject, StoryScene } from '@/lib/story/types';

const NOT_FOUND = { success: false, data: null, error: 'Story not found' } as const;

export async function GET(
  _request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const access = await requireStoryAccess();
  if (!access.ok) return access.response;

  const { id } = await context.params;
  // Scoped lookup: a story owned by another organisation is
  // indistinguishable from one that does not exist.
  const story = await getStory(id, access.organizationId);
  if (!story) {
    return NextResponse.json(NOT_FOUND, { status: 404 });
  }
  return NextResponse.json({ success: true, data: story, error: null });
}

const EDITABLE: Array<keyof StoryProject> = [
  'title',
  'hook',
  'logline',
  'scenes',
  'characters',
  'music',
  'cta',
  'editingDirections',
  'voiceId',
  'status',
  'aspectRatio',
  'platform',
];

/**
 * Scene image URLs are fetched server-side at render time, so a scene
 * may only point at the storyboard's known image host. Anything else is
 * dropped to null (the storyboard step will assign a proper image).
 */
function sanitiseScenes(scenes: unknown): StoryScene[] | null {
  if (!Array.isArray(scenes)) return null;
  return scenes.map((scene) => {
    const s = { ...(scene as StoryScene) };
    if (s.imageUrl !== null && s.imageUrl !== undefined) {
      let ok = false;
      try {
        const parsed = new URL(s.imageUrl);
        ok = parsed.protocol === 'https:' && parsed.hostname === 'images.unsplash.com';
      } catch {
        ok = false;
      }
      if (!ok) s.imageUrl = null;
    }
    return s;
  });
}

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const access = await requireStoryAccess();
  if (!access.ok) return access.response;

  try {
    const { id } = await context.params;
    const existing = await getStory(id, access.organizationId);
    if (!existing) {
      return NextResponse.json(NOT_FOUND, { status: 404 });
    }
    const body = (await request.json()) as Partial<StoryProject>;
    const next: StoryProject = { ...existing };
    for (const key of EDITABLE) {
      if (body[key] !== undefined) {
        (next as any)[key] = body[key];
      }
    }
    // Any edit to scenes invalidates a previous render.
    if (body.scenes !== undefined) {
      const scenes = sanitiseScenes(body.scenes);
      if (!scenes) {
        return NextResponse.json(
          { success: false, data: null, error: 'Scenes must be a list of scene objects' },
          { status: 400 }
        );
      }
      next.scenes = scenes;
      next.renderedFile = null;
    }
    // Identity and ownership can never be changed through an edit.
    next.id = existing.id;
    next.organization_id = existing.organization_id;
    const saved = await saveStory(next);
    return NextResponse.json({ success: true, data: saved, error: null });
  } catch (err) {
    console.error('Error updating story project:', err);
    return NextResponse.json(
      { success: false, data: null, error: 'Server error' },
      { status: 500 }
    );
  }
}
