// Zreela public API v1 — generate one image from a prompt.
// True generation only, exactly as the Image studio: if generation
// cannot complete, a plain error and no charge. One image credit on
// success; the global free-plan daily cap applies with the same
// pause message and no charge when paused.
import { NextRequest } from 'next/server';
import { apiError, apiOk, corsPreflight, creditsError, planGateError, withPublicApi } from '@/lib/api/public';
import { generateStudioImage } from '@/lib/story/storyboard';
import type { AspectRatio } from '@/lib/story/types';
import { CREDIT_COSTS } from '@/config/pricing';
import {
  checkRateLimit, refundCredits, releaseFreeImageCap, reserveCredits, reserveFreeImageCap,
} from '@/lib/credits/server';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export const maxDuration = 300;
export async function OPTIONS() { return corsPreflight(); }

const ASPECTS: AspectRatio[] = ['16:9', '9:16', '1:1', '4:5'];

export async function POST(request: NextRequest) {
  return withPublicApi(request, { scope: 'images:generate', route: 'POST /v1/images' }, async (ctx) => {
    if (!ctx.plan.features.storyboardImages) return planGateError(ctx, 'Image generation');

    const rate = await checkRateLimit(ctx.organizationId, 'image-generate');
    if (!rate.allowed) {
      return apiError(429, 'rate_limited', 'Too many image requests in a short time. Wait a moment and try again.', {
        'Retry-After': String(rate.retryAfterSeconds),
      });
    }

    const body = await request.json().catch(() => ({}));
    const prompt = typeof body?.prompt === 'string' ? body.prompt.trim() : '';
    if (!prompt) return apiError(400, 'validation_error', 'Describe the image you want: send {"prompt": "..."}.');
    if (prompt.length > 1000) return apiError(400, 'validation_error', 'That description is too long — keep it under 1,000 characters.');
    const aspect: AspectRatio = ASPECTS.includes(body?.aspect) ? body.aspect : '16:9';

    const reservation = await reserveCredits(ctx.organizationId, { images: CREDIT_COSTS.image });
    if (reservation && !reservation.sufficient) return creditsError('image');
    const balance = reservation?.balance ?? null;
    const capReservation = await reserveFreeImageCap(ctx.organizationId, null);
    if (!capReservation.allowed) {
      await refundCredits(ctx.organizationId, { images: CREDIT_COSTS.image });
      return apiError(429, 'free_generation_paused', capReservation.message ?? 'Free image generation is paused for today — back tomorrow. Paid plans are unaffected.');
    }
    const giveBack = async () => {
      await refundCredits(ctx.organizationId, { images: CREDIT_COSTS.image });
      await releaseFreeImageCap(ctx.organizationId, null);
    };

    const { watermarkRequiredForOrg } = await import('@/lib/story/watermark');
    const watermark = await watermarkRequiredForOrg(ctx.organizationId);

    let image;
    try {
      image = await generateStudioImage({ prompt, aspect, organizationId: ctx.organizationId, watermark });
    } catch {
      image = null;
    }
    if (!image) {
      await giveBack();
      return apiError(502, 'generation_failed', 'Image generation could not be completed just now. Nothing was charged — please try again.');
    }

    return apiOk(
      { url: image.url, watermarked: image.watermarked ?? false, prompt, aspect },
      201,
      balance ? { credits: balance } : undefined
    );
  });
}
