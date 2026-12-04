// Striloop API — Storyboard: assign a visual to every scene
// Location: src/app/api/story/[id]/storyboard/route.ts

import { NextRequest, NextResponse } from 'next/server';
import { getStory, saveStory } from '@/lib/story/store';
import { imageForPrompt } from '@/lib/story/storyboard';

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const story = getStory(id);
    if (!story) {
      return NextResponse.json({ success: false, data: null, error: 'Story not found' }, { status: 404 });
    }
    const body = await request.json().catch(() => ({}));
    const regenerateAll = Boolean((body as any)?.all);
    const sceneNumber = (body as any)?.sceneNumber as number | undefined;

    const scenes = story.scenes.map((scene) => {
      const targeted = sceneNumber ? scene.sceneNumber === sceneNumber : regenerateAll || !scene.imageUrl;
      if (!targeted) return scene;
      return { ...scene, imageUrl: imageForPrompt(scene.imagePrompt, story.aspectRatio) };
    });

    const saved = saveStory({
      ...story,
      scenes,
      renderedFile: null,
      status: scenes.every((s) => s.imageUrl) ? 'storyboard_ready' : story.status,
    });
    return NextResponse.json({ success: true, data: saved, error: null });
  } catch (err: any) {
    console.error('Error building storyboard:', err);
    return NextResponse.json(
      { success: false, data: null, error: err.message || 'Server error' },
      { status: 500 }
    );
  }
}
