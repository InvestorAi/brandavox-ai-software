// Zreela public API v1 — one story: read & edit.
// Edits pass through the same bounded validation as the dashboard
// (validateStoryPatch); render job / rendered file / ownership are
// never client-editable.
import { NextRequest } from 'next/server';
import { apiError, apiOk, corsPreflight, withPublicApi } from '@/lib/api/public';
import { publicStory } from '@/lib/api/public-core';
import { getStoryForApi, saveStoryForApi } from '@/lib/story/store';
import { validateStoryPatch } from '@/lib/story/validate';
import type { StoryProject } from '@/lib/story/types';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export async function OPTIONS() { return corsPreflight(); }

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
    const result = validateStoryPatch(body);
    if (!result.ok) return apiError(400, 'validation_error', result.error);
    const next: StoryProject = { ...existing, ...result.patch };
    if (result.scenesChanged) next.renderedFile = null;
    next.id = existing.id;
    next.organization_id = existing.organization_id;
    next.renderJob = existing.renderJob;
    const saved = await saveStoryForApi(next);
    return apiOk(publicStory(saved));
  });
}
