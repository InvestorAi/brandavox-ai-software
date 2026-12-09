// Zreela API — Storyboard: assign a visual to every scene
// Location: src/app/api/story/[id]/storyboard/route.ts

import { NextRequest, NextResponse } from 'next/server';
import { getStory, saveStory } from '@/lib/story/store';
import { requireStoryAccess } from '@/lib/story/access';
import { generateSceneImage } from '@/lib/story/storyboard';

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
    const { id } = await context.params;
    const story = await getStory(id, access.organizationId);
    if (!story) {
      return NextResponse.json(
        { success: false, data: null, error: 'Story not found' },
        { status: 404 }
      );
    }
    const body = await request.json().catch(() => ({}));
    const regenerateAll = Boolean((body as any)?.all);
    const sceneNumber = (body as any)?.sceneNumber as number | undefined;

    const scenes = await Promise.all(
      story.scenes.map(async (scene) => {
        const targeted = sceneNumber ? scene.sceneNumber === sceneNumber : regenerateAll || !scene.imageUrl;
        if (!targeted) return scene;
        const image = await generateSceneImage({
          imagePrompt: scene.imagePrompt,
          visual: scene.visual,
          aspect: story.aspectRatio,
          storyId: story.id,
          sceneNumber: scene.sceneNumber,
        });
        return { ...scene, imageUrl: image.url, imageSource: image.source };
      })
    );

    const saved = await saveStory({
      ...story,
      scenes,
      renderedFile: null,
      status: scenes.every((s) => s.imageUrl) ? 'storyboard_ready' : story.status,
    });
    return NextResponse.json({ success: true, data: saved, error: null });
  } catch (err) {
    console.error('Error building storyboard:', err);
    return NextResponse.json(
      { success: false, data: null, error: 'Server error' },
      { status: 500 }
    );
  }
}
