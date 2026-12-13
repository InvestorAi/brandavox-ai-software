// Zreela public API v1 — renders: queue a render job (202) and poll
// its status. One render credit, charged when the job is queued; a
// failed render is refunded by the render worker path.
import { NextRequest } from 'next/server';
import { apiError, apiOk, corsPreflight, creditsError, planGateError, withPublicApi } from '@/lib/api/public';
import { getStoryForApi, saveStoryForApi } from '@/lib/story/store';
import { CREDIT_COSTS } from '@/config/pricing';
import { checkRateLimit, refundCredits, reserveCredits } from '@/lib/credits/server';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export const maxDuration = 60;
export async function OPTIONS() { return corsPreflight(); }

function renderView(storyId: string, story: { renderJob?: { state: string; requestedAt: string; startedAt?: string; finishedAt?: string }; renderedFile?: string | null }) {
  return {
    storyId,
    state: story.renderJob?.state ?? (story.renderedFile ? 'done' : 'none'),
    requestedAt: story.renderJob?.requestedAt ?? null,
    startedAt: story.renderJob?.startedAt ?? null,
    finishedAt: story.renderJob?.finishedAt ?? null,
    download: story.renderedFile ? `/api/v1/stories/${storyId}/export?kind=video` : null,
  };
}

export async function GET(request: NextRequest, context: { params: Promise<{ id: string }> }) {
  return withPublicApi(request, { scope: 'stories:read', route: 'GET /v1/stories/{id}/renders' }, async (ctx) => {
    const { id } = await context.params;
    const story = await getStoryForApi(id, ctx.organizationId);
    if (!story) return apiError(404, 'not_found', 'Story not found.');
    return apiOk(renderView(story.id, story));
  });
}

export async function POST(request: NextRequest, context: { params: Promise<{ id: string }> }) {
  return withPublicApi(request, { scope: 'renders:write', route: 'POST /v1/stories/{id}/renders' }, async (ctx) => {
    if (!ctx.plan.features.renders) return planGateError(ctx, 'Video renders');

    const rate = await checkRateLimit(ctx.organizationId, 'render');
    if (!rate.allowed) {
      return apiError(429, 'rate_limited', 'Too many render requests in a short time. Wait a moment and try again.', {
        'Retry-After': String(rate.retryAfterSeconds),
      });
    }

    const { id } = await context.params;
    const story = await getStoryForApi(id, ctx.organizationId);
    if (!story) return apiError(404, 'not_found', 'Story not found.');
    if (!story.scenes.length) return apiError(400, 'validation_error', 'This story has no scenes to render.');
    if (story.renderJob?.state === 'queued' || story.renderJob?.state === 'rendering') {
      return apiOk(renderView(story.id, story), 202);
    }

    if (story.scenes.length > 60) return apiError(400, 'validation_error', 'This story has too many scenes to render.');
    const reservation = await reserveCredits(ctx.organizationId, { renders: CREDIT_COSTS.render });
    if (reservation && !reservation.sufficient) return creditsError('render');
    const balance = reservation?.balance ?? null;
    try {

    const { watermarkRequiredForOrg } = await import('@/lib/story/watermark');
    const watermark = await watermarkRequiredForOrg(ctx.organizationId);

    const saved = await saveStoryForApi({
      ...story,
      renderJob: { state: 'queued', requestedAt: new Date().toISOString(), charged: true, watermark },
    });
    return apiOk(renderView(saved.id, saved), 202, balance ? { credits: balance } : undefined);
    } catch (err) {
      await refundCredits(ctx.organizationId, { renders: CREDIT_COSTS.render });
      throw err;
    }
  });
}
