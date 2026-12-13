// Zreela public API v1 — storyboard: generate scene images.
// One image credit per scene generated, charged only for scenes that
// actually received an image. The global free-plan daily cap applies
// exactly as in the dashboard, with the same pause message and no
// charge when paused.
import { NextRequest } from 'next/server';
import { apiError, apiOk, corsPreflight, creditsError, planGateError, withPublicApi } from '@/lib/api/public';
import { publicStory } from '@/lib/api/public-core';
import { getStoryForApi, saveStoryForApi } from '@/lib/story/store';
import { generateSceneImage } from '@/lib/story/storyboard';
import { CREDIT_COSTS } from '@/config/pricing';
import {
  checkRateLimit, refundCredits, releaseFreeImageCap, reserveCredits, reserveFreeImageCap, type CreditBalance,
} from '@/lib/credits/server';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export const maxDuration = 300;
export async function OPTIONS() { return corsPreflight(); }

export async function POST(request: NextRequest, context: { params: Promise<{ id: string }> }) {
  return withPublicApi(request, { scope: 'stories:write', route: 'POST /v1/stories/{id}/storyboard' }, async (ctx) => {
    if (!ctx.plan.features.storyboardImages) return planGateError(ctx, 'Storyboard images');

    const rate = await checkRateLimit(ctx.organizationId, 'storyboard');
    if (!rate.allowed) {
      return apiError(429, 'rate_limited', 'Too many storyboard requests in a short time. Wait a moment and try again.', {
        'Retry-After': String(rate.retryAfterSeconds),
      });
    }

    const { id } = await context.params;
    const found = await getStoryForApi(id, ctx.organizationId);
    if (!found) return apiError(404, 'not_found', 'Story not found.');
    const story = found;

    const body = await request.json().catch(() => ({}));
    const regenerateAll = Boolean(body?.all);
    const sceneNumber = typeof body?.sceneNumber === 'number' ? body.sceneNumber : undefined;
    const isTargeted = (s: (typeof story.scenes)[number]) =>
      sceneNumber ? s.sceneNumber === sceneNumber : regenerateAll || !s.imageUrl;
    const targetedNumbers = new Set(story.scenes.filter(isTargeted).map((s) => s.sceneNumber));

    const targetedCount = targetedNumbers.size;
    let balance: CreditBalance | null = null;
    if (targetedCount > 0) {
      const reservation = await reserveCredits(ctx.organizationId, {
        images: targetedCount * CREDIT_COSTS.image,
      });
      if (reservation && !reservation.sufficient) return creditsError('image');
      balance = reservation?.balance ?? null;
      const capReservation = await reserveFreeImageCap(ctx.organizationId, null, targetedCount);
      if (!capReservation.allowed) {
        await refundCredits(ctx.organizationId, { images: targetedCount * CREDIT_COSTS.image });
        return apiError(429, 'free_generation_paused', capReservation.message ?? 'Free image generation is paused for today — back tomorrow. Paid plans are unaffected.');
      }
    }
    try {

    const queue = [...story.scenes];
    const byNumber = new Map<number, (typeof story.scenes)[number]>();
    async function produceNext(): Promise<void> {
      const scene = queue.shift();
      if (!scene) return;
      if (!isTargeted(scene)) {
        byNumber.set(scene.sceneNumber, scene);
        return produceNext();
      }
      const image = await generateSceneImage({
        imagePrompt: scene.imagePrompt,
        visual: scene.visual,
        aspect: story.aspectRatio,
        storyId: story.id,
        sceneNumber: scene.sceneNumber,
      });
      byNumber.set(scene.sceneNumber, { ...scene, imageUrl: image.url, imageSource: image.source });
      return produceNext();
    }
    await Promise.all([produceNext(), produceNext()]);
    const scenes = story.scenes.map((s) => byNumber.get(s.sceneNumber) ?? s);

    const saved = await saveStoryForApi({
      ...story,
      scenes,
      renderedFile: null,
      status: scenes.every((s) => s.imageUrl) ? 'storyboard_ready' : story.status,
    });
    const generatedCount = scenes.filter((s) => targetedNumbers.has(s.sceneNumber) && s.imageUrl).length;
    const unused = Math.max(0, targetedCount - generatedCount);
    if (unused > 0) {
      await refundCredits(ctx.organizationId, { images: unused * CREDIT_COSTS.image });
      await releaseFreeImageCap(ctx.organizationId, null, unused);
    }
    return apiOk(publicStory(saved), 200, balance ? { credits: balance } : undefined);
    } catch (err) {
      if (targetedCount > 0) {
        await refundCredits(ctx.organizationId, { images: targetedCount * CREDIT_COSTS.image });
        await releaseFreeImageCap(ctx.organizationId, null, targetedCount);
      }
      throw err;
    }
  });
}
