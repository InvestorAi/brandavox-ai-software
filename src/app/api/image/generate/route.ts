// Zreela API — Image studio: generate one image from a prompt
// Location: src/app/api/image/generate/route.ts
//
// Real AI generation only (owner ruling 2026-12-11): no stock or
// library substitution in the Image studio. Bytes are fetched and
// verified server-side and stored durably before a URL is returned,
// so the studio can never present a dead or unverified link as a
// result. If generation fails after retries, the route answers
// with a plain error and charges nothing.

import { NextRequest, NextResponse } from 'next/server';
import { requireStoryAccess } from '@/lib/story/access';
import { generateStudioImage, PollinationsAccountError } from '@/lib/story/storyboard';
import type { AspectRatio } from '@/lib/story/types';
import { CREDIT_COSTS } from '@/config/pricing';
import {
  checkRateLimit,
  refundCredits,
  releaseFreeImageCap,
  reserveCredits,
  reserveFreeImageCap,
} from '@/lib/credits/server';

export const runtime = 'nodejs';
// AI generation retries with backoff; allow the full chain to run.
export const maxDuration = 300;

const ASPECTS: AspectRatio[] = ['16:9', '9:16', '1:1', '4:5'];

export async function POST(request: NextRequest) {
  const access = await requireStoryAccess();
  if (!access.ok) return access.response;

  try {
    const rate = await checkRateLimit(access.organizationId, 'image-generate');
    if (!rate.allowed) {
      return NextResponse.json(
        { success: false, data: null, error: 'Too many requests — please wait a moment and try again' },
        { status: 429, headers: { 'Retry-After': String(rate.retryAfterSeconds) } }
      );
    }

    const body = await request.json().catch(() => ({}));
    const prompt = typeof body?.prompt === 'string' ? body.prompt.trim() : '';
    if (!prompt) {
      return NextResponse.json(
        { success: false, data: null, error: 'Describe the image you want first.' },
        { status: 400 }
      );
    }
    if (prompt.length > 1000) {
      return NextResponse.json(
        { success: false, data: null, error: 'That description is too long — keep it under 1,000 characters.' },
        { status: 400 }
      );
    }
    const aspect: AspectRatio = ASPECTS.includes(body?.aspect) ? body.aspect : '16:9';

    // Reserve the credit and a free-cap slot before generation;
    // both are given back on any failure (audit H2).
    const reservation = await reserveCredits(access.organizationId, {
      images: CREDIT_COSTS.image,
    });
    if (reservation && !reservation.sufficient) {
      return NextResponse.json(
        { success: false, data: null, error: "Your plan's image credits for this period are used up." },
        { status: 402 }
      );
    }
    const balance = reservation?.balance ?? null;
    const capReservation = await reserveFreeImageCap(access.organizationId, access.email);
    if (!capReservation.allowed) {
      await refundCredits(access.organizationId, { images: CREDIT_COSTS.image });
      return NextResponse.json(
        { success: false, data: null, error: capReservation.message },
        { status: 429 }
      );
    }
    const giveBack = async () => {
      await refundCredits(access.organizationId, { images: CREDIT_COSTS.image });
      await releaseFreeImageCap(access.organizationId, access.email);
    };

    const { watermarkRequiredForOrg } = await import('@/lib/story/watermark');
    const watermark = await watermarkRequiredForOrg(access.organizationId);

    let image;
    try {
      image = await generateStudioImage({
        prompt,
        aspect,
        organizationId: access.organizationId,
        watermark,
      });
    } catch (err) {
      await giveBack();
      if (err instanceof PollinationsAccountError) {
        // Neutral wording: provider/balance detail is Super-Admin
        // information and stays in the server log (audit H3).
        console.error('Image generation account refusal:', err.kind);
        return NextResponse.json(
          { success: false, data: null, error: 'Image generation is paused right now. Nothing was charged — please try again later.' },
          { status: 502 }
        );
      }
      throw err;
    }
    if (!image) {
      await giveBack();
      return NextResponse.json(
        {
          success: false,
          data: null,
          error: 'Image generation could not be completed just now. Nothing was charged — please try again.',
        },
        { status: 502 }
      );
    }

    return NextResponse.json({
      success: true,
      data: {
        url: image.url,
        source: 'ai',
        watermarked: image.watermarked ?? false,
        prompt,
        aspect,
      },
      meta: balance ? { credits: balance } : undefined,
      error: null,
    });
  } catch (err) {
    console.error('Error generating studio image:', err);
    return NextResponse.json(
      {
        success: false,
        data: null,
        error: 'Image generation could not be completed just now. Nothing was charged — please try again.',
      },
      { status: 500 }
    );
  }
}
