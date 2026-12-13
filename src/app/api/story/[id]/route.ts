// Zreela API — Story project: read & update
// Location: src/app/api/story/[id]/route.ts
//
// Edits pass through validateStoryPatch (bounded sizes, enum
// values, scene-image host allowlist); identity, ownership, render
// job and rendered file can never be changed through an edit.
// Responses strip internals (image provenance, storage reference).

import { NextRequest, NextResponse } from 'next/server';
import { getStory, saveStory } from '@/lib/story/store';
import { requireStoryAccess } from '@/lib/story/access';
import { stripStoryInternals, validateStoryPatch } from '@/lib/story/validate';
import type { StoryProject } from '@/lib/story/types';

const NOT_FOUND = { success: false, data: null, error: 'Story not found' } as const;

export async function GET(
  _request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const access = await requireStoryAccess();
  if (!access.ok) return access.response;
  const { id } = await context.params;
  const story = await getStory(id, access.organizationId);
  if (!story) return NextResponse.json(NOT_FOUND, { status: 404 });
  return NextResponse.json({ success: true, data: stripStoryInternals(story), error: null });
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
    if (!existing) return NextResponse.json(NOT_FOUND, { status: 404 });
    const body = await request.json().catch(() => null);
    const result = validateStoryPatch(body);
    if (!result.ok) {
      return NextResponse.json({ success: false, data: null, error: result.error }, { status: 400 });
    }
    const next: StoryProject = { ...existing, ...result.patch };
    if (result.scenesChanged) next.renderedFile = null;
    next.id = existing.id;
    next.organization_id = existing.organization_id;
    next.renderJob = existing.renderJob;
    const saved = await saveStory(next);
    return NextResponse.json({ success: true, data: stripStoryInternals(saved), error: null });
  } catch (err) {
    console.error('Error updating story project:', err);
    return NextResponse.json({ success: false, data: null, error: 'Server error' }, { status: 500 });
  }
}
