// Zreela API — Export downloads: rendered MP4, render-ready package, SRT
// Location: src/app/api/story/[id]/export/route.ts

import { NextRequest, NextResponse } from 'next/server';
import fs from 'fs';
import { getStory } from '@/lib/story/store';
import { requireStoryAccess } from '@/lib/story/access';
import { buildRenderPlan, buildSrt, renderedPath } from '@/lib/story/render';
import { allowedRenderedRef } from '@/lib/story/validate';

export const runtime = 'nodejs';

export async function GET(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const access = await requireStoryAccess();
  if (!access.ok) return access.response;

  const { id } = await context.params;
  const story = await getStory(id, access.organizationId);
  if (!story) {
    return NextResponse.json(
      { success: false, data: null, error: 'Story not found' },
      { status: 404 }
    );
  }
  const kind = request.nextUrl.searchParams.get('kind') || 'package';
  if (!['video', 'srt', 'package'].includes(kind)) {
    return NextResponse.json(
      { success: false, data: null, error: 'Unknown export kind' },
      { status: 400 }
    );
  }
  const safeTitle = story.title.replace(/[^a-z0-9-_]+/gi, '-').toLowerCase();

  if (kind === 'video') {
    // Worker renders live in Supabase Storage: renderedFile is
    // "storage:<bucket>/<path>". Redirect to a short-lived signed URL.
    const renderedRef = allowedRenderedRef(story.id, story.renderedFile);
    if (renderedRef) {
      const { bucket, path } = renderedRef;
      const { createServiceClient } = await import('@/lib/supabase/service');
      const { data, error } = await createServiceClient()
        .storage.from(bucket)
        .createSignedUrl(path, 3600, { download: `${safeTitle}.mp4` });
      if (error || !data?.signedUrl) {
        return NextResponse.json(
          { success: false, data: null, error: 'Rendered video is not available yet' },
          { status: 404 }
        );
      }
      return NextResponse.redirect(data.signedUrl, 307);
    }
    const file = renderedPath(id);
    if (!story.renderedFile || !fs.existsSync(file)) {
      return NextResponse.json(
        { success: false, data: null, error: 'No rendered video yet — run the render step first' },
        { status: 404 }
      );
    }
    const data = fs.readFileSync(file);
    return new NextResponse(new Uint8Array(data), {
      headers: {
        'Content-Type': 'video/mp4',
        'Content-Disposition': `attachment; filename="${safeTitle}.mp4"`,
        'Content-Length': String(data.length),
      },
    });
  }

  if (kind === 'srt') {
    return new NextResponse(buildSrt(story), {
      headers: {
        'Content-Type': 'text/plain; charset=utf-8',
        'Content-Disposition': `attachment; filename="${safeTitle}.srt"`,
      },
    });
  }

  // Render-ready production package: everything an editor (or the Phase 2
  // renderer) needs to finish the film — plan, captions, publish pack.
  const plan = buildRenderPlan(story);
  const pkg = {
    product: 'Zreela — A Brandavox Ltd product',
    exportedAt: new Date().toISOString(),
    story: {
      title: story.title,
      logline: story.logline,
      hook: story.hook,
      niche: story.niche,
      platform: story.platform,
      aspectRatio: story.aspectRatio,
      music: story.music,
      cta: story.cta,
      editingDirections: story.editingDirections,
      voiceId: story.voiceId,
    },
    renderPlan: plan,
    captionsSrt: buildSrt(story),
    publishPack: {
      title: story.title,
      description: `${story.logline}\n\n${story.hook}`,
      cta: story.cta,
    },
  };
  return new NextResponse(JSON.stringify(pkg, null, 2), {
    headers: {
      'Content-Type': 'application/json',
      'Content-Disposition': `attachment; filename="${safeTitle}-package.json"`,
    },
  });
}
