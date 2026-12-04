// Striloop API — Render: assemble the finished MP4 (image-motion pipeline)
// Location: src/app/api/story/[id]/render/route.ts

import { NextRequest, NextResponse } from 'next/server';
import { getStory, saveStory } from '@/lib/story/store';
import { renderMp4 } from '@/lib/story/render';

export const runtime = 'nodejs';
export const maxDuration = 300;

export async function POST(
  _request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const story = getStory(id);
    if (!story) {
      return NextResponse.json({ success: false, data: null, error: 'Story not found' }, { status: 404 });
    }
    if (!story.scenes.length) {
      return NextResponse.json(
        { success: false, data: null, error: 'This story has no scenes to render' },
        { status: 400 }
      );
    }

    const result = await renderMp4(story);
    const saved = saveStory({
      ...story,
      renderedFile: `${story.id}.mp4`,
      status: 'exported',
    });
    return NextResponse.json({
      success: true,
      data: {
        story: saved,
        durationSeconds: result.totalDuration,
        captionsBurned: result.captionsBurned,
        download: `/api/story/${story.id}/export?kind=video`,
      },
      error: null,
    });
  } catch (err: any) {
    console.error('Error rendering story video:', err);
    return NextResponse.json(
      { success: false, data: null, error: err.message || 'Render failed' },
      { status: 500 }
    );
  }
}
