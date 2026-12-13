// Zreela public API v1 — one story: read & edit.
import { NextRequest } from 'next/server';
import { apiError, apiOk, corsPreflight, withPublicApi } from '@/lib/api/public';
import { publicStory } from '@/lib/api/public-core';
import { getStoryForApi, saveStoryForApi } from '@/lib/story/store';
import type { StoryProject, StoryScene } from '@/lib/story/types';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export async function OPTIONS() { return corsPreflight(); }

const EDITABLE: Array<keyof StoryProject> = [
  'title', 'hook', 'logline', 'scenes', 'characters', 'music', 'cta',
  'editingDirections', 'voiceId', 'status', 'aspectRatio', 'platform',
];
const STATUSES = ['draft', 'script_ready', 'storyboard_ready', 'voice_ready', 'timeline_ready', 'exported'];

/** Scene images are fetched server-side at render time, so a scene may
 *  only point at a known image host; anything else is dropped. Same
 *  rule as the dashboard route. */
function sanitiseScenes(scenes: unknown): StoryScene[] | null {
  if (!Array.isArray(scenes)) return null;
  return scenes.map((scene) => {
    const s = { ...(scene as StoryScene) };
    if (s.imageUrl !== null && s.imageUrl !== undefined) {
      let ok = false;
      try {
        const parsed = new URL(s.imageUrl);
        ok = parsed.protocol === 'https:' && parsed.hostname === 'images.unsplash.com';
      } catch { ok = false; }
      if (!ok) s.imageUrl = null;
    }
    delete (s as Record<string, unknown>).imageSource;
    return s;
  });
}

export async function GET(request: NextRequest, context: { params: Promise<{ id: string }> }) {
  return withPublicApi(request, { scope: 'stories:read', route: 'GET /v1/stories/{id}' }, async (ctx) => {
    const { id } = await context.params;
    const story = await getStoryForApi(id, ctx.organizationId);
    if (!story) return apiError(404, 'not_found', 'Story not found.');
    return apiOk(publicStory(story));
  });
}

export async function PATCH(request: NextRequest, context: { params: Promise<{ id: string }> }) {
  return withPublicApi(request, { scope: 'stories:write', route: 'PATCH /v1/stories/{id}' }, async (ctx) => {
    const { id } = await context.params;
    const existing = await getStoryForApi(id, ctx.organizationId);
    if (!existing) return apiError(404, 'not_found', 'Story not found.');
    const body = await request.json().catch(() => null);
    if (!body || typeof body !== 'object') return apiError(400, 'validation_error', 'Send a JSON object with the fields to change.');
    if (body.status !== undefined && !STATUSES.includes(body.status)) {
      return apiError(400, 'validation_error', `status must be one of: ${STATUSES.join(', ')}.`);
    }
    const next: StoryProject = { ...existing };
    for (const key of EDITABLE) {
      if (body[key] !== undefined) (next as unknown as Record<string, unknown>)[key] = body[key];
    }
    if (body.scenes !== undefined) {
      const scenes = sanitiseScenes(body.scenes);
      if (!scenes) return apiError(400, 'validation_error', 'Scenes must be a list of scene objects.');
      next.scenes = scenes;
      next.renderedFile = null;
    }
    next.id = existing.id;
    next.organization_id = existing.organization_id;
    const saved = await saveStoryForApi(next);
    return apiOk(publicStory(saved));
  });
}
