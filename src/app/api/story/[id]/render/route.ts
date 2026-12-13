// Zreela API — Render: queue a render job for the VM worker (default), or
// render locally when ZREELA_RENDER_MODE=local (development only).
// Location: src/app/api/story/[id]/render/route.ts
//
// Production renders run on the render worker: Vercel serverless has no
// ffmpeg and no persistent filesystem, so this route records a queued
// render job on the story and the worker claims it, renders with ffmpeg,
// uploads the MP4 to Supabase Storage and marks the job done. The export
// route then redirects video downloads to the stored file.

import { NextRequest, NextResponse } from 'next/server';
import { getStory, saveStory } from '@/lib/story/store';
import { requireStoryAccess } from '@/lib/story/access';
import { renderMp4 } from '@/lib/story/render';
import { CREDIT_COSTS } from '@/config/pricing';
import { checkRateLimit, refundCredits, reserveCredits } from '@/lib/credits/server';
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
export const maxDuration = 300;

export async function POST(
  _request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const access = await requireStoryAccess();
  if (!access.ok) return access.response;

  try {
    const rate = await checkRateLimit(access.organizationId, 'render');
    if (!rate.allowed) return tooManyRequests(rate.retryAfterSeconds);

    const { id } = await context.params;
    const story = await getStory(id, access.organizationId);
    if (!story) {
      return NextResponse.json(
        { success: false, data: null, error: 'Story not found' },
        { status: 404 }
      );
    }
    if (!story.scenes.length) {
      return NextResponse.json(
        { success: false, data: null, error: 'This story has no scenes to render' },
        { status: 400 }
      );
    }
    if (story.scenes.length > 60) {
      return NextResponse.json(
        { success: false, data: null, error: 'This story has too many scenes to render' },
        { status: 400 }
      );
    }
    // Dedupe: a queued/rendering job is returned as-is, never
    // overwritten or charged twice (audit M5).
    if (story.renderJob?.state === 'queued' || story.renderJob?.state === 'rendering') {
      return NextResponse.json({
        success: true,
        data: { story: stripStoryInternals(story), queued: true },
        error: null,
      });
    }

    const reservation = await reserveCredits(access.organizationId, {
      renders: CREDIT_COSTS.render,
    });
    if (reservation && !reservation.sufficient) return creditsUsedUp();
    const balance = reservation?.balance ?? null;
    try {

    // Free-plan renders carry the Zreela watermark overlay; paid
    // plans render clean (pricing.ts features.noWatermark).
    const { watermarkRequiredForOrg } = await import('@/lib/story/watermark');
    const watermark = await watermarkRequiredForOrg(access.organizationId);

    if (process.env.ZREELA_RENDER_MODE === 'local') {
      const result = await renderMp4(story, { watermark });
      const saved = await saveStory({
        ...story,
        renderedFile: `${story.id}.mp4`,
        status: 'exported',
      });
      return NextResponse.json({
        success: true,
        data: {
          story: stripStoryInternals(saved),
          queued: false,
          durationSeconds: result.totalDuration,
          captionsBurned: result.captionsBurned,
          download: `/api/story/${story.id}/export?kind=video`,
        },
        meta: balance ? { credits: balance } : undefined,
        error: null,
      });
    }

    const saved = await saveStory({
      ...story,
      renderJob: {
        state: 'queued',
        requestedAt: new Date().toISOString(),
        charged: true,
        watermark,
      },
    });
    return NextResponse.json({
      success: true,
      data: { story: stripStoryInternals(saved), queued: true },
      meta: balance ? { credits: balance } : undefined,
      error: null,
    });
    } catch (innerErr) {
      await refundCredits(access.organizationId, { renders: CREDIT_COSTS.render });
      throw innerErr;
    }
  } catch (err) {
    // Render errors can carry tool output — keep the detail in the
    // server log and return a plain message to the caller.
    console.error('Error queueing story render:', err);
    return NextResponse.json(
      { success: false, data: null, error: 'Render failed — please try again' },
      { status: 500 }
    );
  }
}
