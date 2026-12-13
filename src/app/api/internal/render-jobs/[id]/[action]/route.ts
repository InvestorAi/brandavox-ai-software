// Zreela internal API — render worker job actions.
// Location: src/app/api/internal/render-jobs/[id]/[action]/route.ts
//
// Actions: claim | upload-url | complete | fail. Same bearer-token guard as
// the job feed. The worker claims a queued job, asks for a signed upload URL
// for the finished MP4, then completes (story points at the stored file) or
// fails (story returns to storyboard_ready with the error recorded).

import { NextRequest, NextResponse } from 'next/server';
import { claimQueuedStory, getStoryById, saveStory } from '@/lib/story/service-store';
import { createServiceClient } from '@/lib/supabase/service';
import { ensureBucket, RENDERS_BUCKET } from '@/lib/story/image-store';
import { workerAuthorized } from '@/lib/story/worker-auth';
import { CREDIT_COSTS } from '@/config/pricing';
import { refundCredits } from '@/lib/credits/server';

export const runtime = 'nodejs';

function fail(status: number, error: string) {
  return NextResponse.json({ success: false, data: null, error }, { status });
}

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ id: string; action: string }> }
) {
  if (!workerAuthorized(request)) return fail(401, 'Unauthorized');
  const { id, action } = await context.params;

  try {
    const story = await getStoryById(id);
    if (!story) return fail(404, 'Story not found');

    if (action === 'claim') {
      if (story.renderJob?.state !== 'queued') return fail(409, 'Job is not queued');
      const saved = await claimQueuedStory(story);
      if (!saved) return fail(409, 'Job is not queued');
      return NextResponse.json({ success: true, data: saved, error: null });
    }

    if (action === 'upload-url') {
      if (story.renderJob?.state !== 'rendering') return fail(409, 'Job is not rendering');
      await ensureBucket(RENDERS_BUCKET, false);
      const path = `${story.id}.mp4`;
      const supabase = createServiceClient();
      const { data, error } = await supabase.storage
        .from(RENDERS_BUCKET)
        .createSignedUploadUrl(path);
      if (error || !data) return fail(500, 'Could not create upload URL');
      return NextResponse.json({
        success: true,
        data: { signedUrl: data.signedUrl, path: data.path, token: data.token },
        error: null,
      });
    }

    if (action === 'complete') {
      if (story.renderJob?.state !== 'rendering') return fail(409, 'Job is not rendering');
      const body = (await request.json().catch(() => ({}))) as { path?: string };
      // The rendered file is always this story's own object; a
      // worker-supplied arbitrary path is refused (audit H1).
      const path = `${story.id}.mp4`;
      if (body.path && body.path !== path) return fail(400, 'Invalid rendered file path');
      const saved = await saveStory({
        ...story,
        renderedFile: `storage:${RENDERS_BUCKET}/${path}`,
        status: 'exported',
        renderJob: {
          ...(story.renderJob ?? { state: 'queued' as const, requestedAt: new Date().toISOString() }),
          state: 'done',
          finishedAt: new Date().toISOString(),
          error: undefined,
        },
      });
      return NextResponse.json({ success: true, data: saved, error: null });
    }

    if (action === 'fail') {
      // A finished job cannot be failed (and refunded) after the fact.
      if (story.renderJob?.state !== 'queued' && story.renderJob?.state !== 'rendering') {
        return fail(409, 'Job is not active');
      }
      const body = (await request.json().catch(() => ({}))) as { error?: string };
      // A charged enqueue that never produced a film gives its render
      // credit back. Best-effort: refundCredits never throws.
      if (story.renderJob?.charged) {
        await refundCredits(story.organization_id, { renders: CREDIT_COSTS.render });
      }
      const saved = await saveStory({
        ...story,
        status: 'storyboard_ready',
        renderJob: {
          ...(story.renderJob ?? { state: 'queued' as const, requestedAt: new Date().toISOString() }),
          state: 'failed',
          finishedAt: new Date().toISOString(),
          error: String(body.error || 'Render failed').slice(0, 500),
          charged: false, // refund (above) settles the charge exactly once
        },
      });
      return NextResponse.json({ success: true, data: saved, error: null });
    }

    return fail(404, 'Unknown action');
  } catch (err) {
    console.error(`internal render-jobs ${action} failed:`, err);
    return fail(500, 'Render job action failed');
  }
}
