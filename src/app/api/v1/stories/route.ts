// Zreela public API v1 — stories: list & create (Story Architect).
// Same generation, credit cost and per-workspace rate limit as the
// dashboard route; credits are charged only after a successful script.
import { NextRequest } from 'next/server';
import { apiError, apiOk, corsPreflight, creditsError, planGateError, withPublicApi } from '@/lib/api/public';
import { publicStory } from '@/lib/api/public-core';
import { runAgent } from '@/lib/ai/agentRouter';
import type { StoryAgentOutput } from '@/types/ai.types';
import { listStoriesForApi, newStoryId, saveStoryForApi } from '@/lib/story/store';
import { CREDIT_COSTS } from '@/config/pricing';
import { checkRateLimit, refundCredits, reserveCredits } from '@/lib/credits/server';
import type { AspectRatio, StoryPlatform, StoryProject } from '@/lib/story/types';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export const maxDuration = 300;
export async function OPTIONS() { return corsPreflight(); }

const PLATFORMS: StoryPlatform[] = ['youtube', 'tiktok', 'reels', 'shorts'];
const ASPECTS: AspectRatio[] = ['16:9', '9:16', '1:1', '4:5'];

export async function GET(request: NextRequest) {
  return withPublicApi(request, { scope: 'stories:read', route: 'GET /v1/stories' }, async (ctx) => {
    const limitRaw = Number(request.nextUrl.searchParams.get('limit'));
    const limit = Number.isFinite(limitRaw) && limitRaw > 0 ? Math.min(100, Math.floor(limitRaw)) : 50;
    const stories = await listStoriesForApi(ctx.organizationId);
    return apiOk(stories.slice(0, limit).map(publicStory), 200, { total: stories.length });
  });
}

export async function POST(request: NextRequest) {
  return withPublicApi(request, { scope: 'stories:write', route: 'POST /v1/stories' }, async (ctx) => {
    if (!ctx.plan.features.storyArchitect) return planGateError(ctx, 'Story creation');

    const rate = await checkRateLimit(ctx.organizationId, 'story-create');
    if (!rate.allowed) {
      return apiError(429, 'rate_limited', 'Too many story creations in a short time. Wait a moment and try again.', {
        'Retry-After': String(rate.retryAfterSeconds),
      });
    }

    const body = await request.json().catch(() => null);
    const idea = typeof body?.idea === 'string' ? body.idea.trim() : '';
    if (!idea) return apiError(400, 'validation_error', 'A story idea is required: send {"idea": "..."}.');
    if (idea.length > 2000) return apiError(400, 'validation_error', 'Keep the idea under 2,000 characters.');
    const niche = typeof body?.niche === 'string' && body.niche.trim() ? body.niche.trim().slice(0, 120) : 'general storytelling';
    const platform: StoryPlatform = PLATFORMS.includes(body?.platform) ? body.platform : 'youtube';
    const aspectRatio: AspectRatio = ASPECTS.includes(body?.aspectRatio) ? body.aspectRatio : '16:9';
    const format = body?.format === 'dialogue' ? 'dialogue' : undefined;

    const reservation = await reserveCredits(ctx.organizationId, { text: CREDIT_COSTS.storyScript });
    if (reservation && !reservation.sufficient) return creditsError('text');
    const balance = reservation?.balance ?? null;
    try {
    const aiResult = await runAgent<StoryAgentOutput>({
      organizationId: ctx.organizationId,
      agent: 'story',
      userInput: { idea, niche, platform, aspectRatio, ...(format ? { format } : {}) },
    });
    if (!aiResult.success || !aiResult.data) {
      await refundCredits(ctx.organizationId, { text: CREDIT_COSTS.storyScript });
      return apiError(502, 'generation_failed', 'The story could not be written just now. Nothing was charged — please try again.');
    }

    const draft = aiResult.data;
    const now = new Date().toISOString();
    const project: StoryProject = {
      id: newStoryId(),
      organization_id: ctx.organizationId,
      title: draft.title,
      idea,
      niche,
      platform,
      aspectRatio,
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
    const saved = await saveStoryForApi(project);
    return apiOk(publicStory(saved), 201, balance ? { credits: balance } : undefined);
    } catch (err) {
      await refundCredits(ctx.organizationId, { text: CREDIT_COSTS.storyScript });
      throw err;
    }
  });
}
