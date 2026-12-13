// Zreela API — Storyboard: assign a visual to every scene
// Location: src/app/api/story/[id]/storyboard/route.ts

import { NextRequest, NextResponse } from 'next/server';
import { getStory, saveStory } from '@/lib/story/store';
import { requireStoryAccess } from '@/lib/story/access';
import { generateSceneImage } from '@/lib/story/storyboard';
import { CREDIT_COSTS } from '@/config/pricing';
import {
  checkRateLimit,
  refundCredits,
  releaseFreeImageCap,
  reserveCredits,
  reserveFreeImageCap,
  type CreditBalance,
} from '@/lib/credits/server';
import { stripStoryInternals } from '@/lib/story/validate';

function tooManyRequests(retryAfterSeconds: number) {
  return NextResponse.json(
    { success: false, data: null, error: 'Too many requests — please wait a moment and try again' },
    { status: 429, headers: { 'Retry-After': String(retryAfterSeconds) } }
  );
}

function creditsUsedUp() {
  return NextResponse.json(
    { success: false, data: null, error: "Your plan's credits for this period are used up" },
    { status: 402 }
  );
}

export const runtime = 'nodejs';
// AI generation can take a while per scene; scenes run in parallel.
export const maxDuration = 300;

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const access = await requireStoryAccess();
  if (!access.ok) return access.response;

  try {
    const rate = await checkRateLimit(access.organizationId, 'storyboard');
    if (!rate.allowed) return tooManyRequests(rate.retryAfterSeconds);

    const { id } = await context.params;
    const found = await getStory(id, access.organizationId);
    if (!found) {
      return NextResponse.json(
        { success: false, data: null, error: 'Story not found' },
        { status: 404 }
      );
    }
    const story = found;
    const body = await request.json().catch(() => ({}));
    const regenerateAll = Boolean((body as any)?.all);
    const sceneNumber = (body as any)?.sceneNumber as number | undefined;

    // Metering: one image credit per scene this call will (re)generate.
    // Checked up front so an over-balance call refuses before any
    // provider work runs.
    const isTargeted = (s: (typeof story.scenes)[number]) =>
      sceneNumber ? s.sceneNumber === sceneNumber : regenerateAll || !s.imageUrl;
    const targetedNumbers = new Set(
      story.scenes.filter(isTargeted).map((s) => s.sceneNumber)
    );
    const targetedCount = targetedNumbers.size;
    // Reserve credits + free-cap slots before generation; unused
    // reservations are refunded/released after (audit H2).
    let balance: CreditBalance | null = null;
    if (targetedCount > 0) {
      const reservation = await reserveCredits(access.organizationId, {
        images: targetedCount * CREDIT_COSTS.image,
      });
      if (reservation && !reservation.sufficient) return creditsUsedUp();
      balance = reservation?.balance ?? null;
      const capReservation = await reserveFreeImageCap(
        access.organizationId,
        access.email,
        targetedCount
      );
      if (!capReservation.allowed) {
        await refundCredits(access.organizationId, { images: targetedCount * CREDIT_COSTS.image });
        return NextResponse.json(
          { success: false, data: null, error: capReservation.message },
          { status: 429 }
        );
      }
    }
    try {

    // Limited concurrency: the free generation route rate-limits bursts,
    // so scenes are produced two at a time (each with its own retries).
    const queue = [...story.scenes];
    const byNumber = new Map<number, (typeof story.scenes)[number]>();
    async function produceNext(): Promise<void> {
      const scene = queue.shift();
      if (!scene) return;
      const targeted = sceneNumber ? scene.sceneNumber === sceneNumber : regenerateAll || !scene.imageUrl;
      if (!targeted) {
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

    const saved = await saveStory({
      ...story,
      scenes,
      renderedFile: null,
      status: scenes.every((s) => s.imageUrl) ? 'storyboard_ready' : story.status,
    });
    const generatedCount = scenes.filter(
      (s) => targetedNumbers.has(s.sceneNumber) && s.imageUrl
    ).length;
    const unused = Math.max(0, targetedCount - generatedCount);
    if (unused > 0) {
      await refundCredits(access.organizationId, { images: unused * CREDIT_COSTS.image });
      await releaseFreeImageCap(access.organizationId, access.email, unused);
    }
    return NextResponse.json({
      success: true,
      data: stripStoryInternals(saved),
      meta: balance ? { credits: balance } : undefined,
      error: null,
    });
    } catch (innerErr) {
      if (targetedCount > 0) {
        await refundCredits(access.organizationId, { images: targetedCount * CREDIT_COSTS.image });
        await releaseFreeImageCap(access.organizationId, access.email, targetedCount);
      }
      throw innerErr;
    }
  } catch (err) {
    console.error('Error building storyboard:', err);
    return NextResponse.json(
      { success: false, data: null, error: 'Server error' },
      { status: 500 }
    );
  }
}
