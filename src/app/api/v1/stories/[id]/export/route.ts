// Zreela public API v1 — export downloads: rendered MP4, SRT captions,
// production package. Same outputs as the dashboard export route.
import fs from 'fs';
import { NextRequest, NextResponse } from 'next/server';
import { apiError, corsPreflight, withPublicApi } from '@/lib/api/public';
import { getStoryForApi } from '@/lib/story/store';
import { buildRenderPlan, buildSrt, renderedPath } from '@/lib/story/render';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export async function OPTIONS() { return corsPreflight(); }

export async function GET(request: NextRequest, context: { params: Promise<{ id: string }> }) {
  return withPublicApi(request, { scope: 'renders:write', route: 'GET /v1/stories/{id}/export' }, async (ctx) => {
    const { id } = await context.params;
    const story = await getStoryForApi(id, ctx.organizationId);
    if (!story) return apiError(404, 'not_found', 'Story not found.');
    const kind = request.nextUrl.searchParams.get('kind') || 'package';
    if (!['video', 'srt', 'package'].includes(kind)) {
      return apiError(400, 'validation_error', 'kind must be one of: video, srt, package.');
    }
    const safeTitle = story.title.replace(/[^a-z0-9-_]+/gi, '-').toLowerCase();

    if (kind === 'video') {
      if (story.renderedFile?.startsWith('storage:')) {
        const ref = story.renderedFile.slice('storage:'.length);
        const slash = ref.indexOf('/');
        const bucket = ref.slice(0, slash);
        const path = ref.slice(slash + 1);
        const { createServiceClient } = await import('@/lib/supabase/service');
        const { data, error } = await createServiceClient()
          .storage.from(bucket)
          .createSignedUrl(path, 3600, { download: `${safeTitle}.mp4` });
        if (error || !data?.signedUrl) {
          return apiError(404, 'not_ready', 'Rendered video is not available yet. Poll the render status until it is done.');
        }
        return NextResponse.redirect(data.signedUrl, 307);
      }
      const file = renderedPath(id);
      if (!story.renderedFile || !fs.existsSync(file)) {
        return apiError(404, 'not_ready', 'No rendered video yet — queue a render first and poll its status.');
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

    const pkg = {
      product: 'Zreela — A Brandavox Ltd product',
      exportedAt: new Date().toISOString(),
      story: {
        title: story.title, logline: story.logline, hook: story.hook,
        niche: story.niche, platform: story.platform, aspectRatio: story.aspectRatio,
        music: story.music, cta: story.cta, editingDirections: story.editingDirections,
        voiceId: story.voiceId,
      },
      renderPlan: buildRenderPlan(story),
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
  });
}
