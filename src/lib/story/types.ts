// Story Studio domain types
// Location: src/lib/story/types.ts

export type StoryPlatform = 'youtube' | 'tiktok' | 'reels' | 'shorts';
export type AspectRatio = '16:9' | '9:16' | '1:1' | '4:5';
export type SceneMotion = 'zoom-in' | 'zoom-out' | 'pan-left' | 'pan-right' | 'static';

export type StoryStatus =
  | 'draft'
  | 'script_ready'
  | 'storyboard_ready'
  | 'voice_ready'
  | 'timeline_ready'
  | 'exported';

export interface StoryScene {
  sceneNumber: number;
  act: 1 | 2 | 3;
  /** What is seen on screen. */
  visual: string;
  /** Prompt used to produce the storyboard image. */
  imagePrompt: string;
  /** Storyboard image URL once generated, else null. */
  imageUrl: string | null;
  /** Spoken narration for this scene. */
  voiceover: string;
  /** On-screen caption (defaults to the voiceover line). */
  caption: string;
  /** Seconds on screen. */
  duration: number;
  motion: SceneMotion;
}

export interface StoryProject {
  id: string;
  organization_id: string;
  title: string;
  idea: string;
  niche: string;
  platform: StoryPlatform;
  aspectRatio: AspectRatio;
  status: StoryStatus;
  hook: string;
  logline: string;
  scenes: StoryScene[];
  music: string;
  cta: string;
  editingDirections: string;
  /** Selected narration voice id (see voices in the Voice step). */
  voiceId: string | null;
  /** Set once an MP4 render exists on the server. */
  renderedFile: string | null;
  created_at: string;
  updated_at: string;
}

/** Shape returned by the Story Architect agent (before persistence). */
export interface StoryScriptDraft {
  title: string;
  hook: string;
  logline: string;
  scenes: Array<{
    sceneNumber: number;
    act: 1 | 2 | 3;
    visual: string;
    imagePrompt: string;
    voiceover: string;
    caption: string;
    duration: number;
    motion: SceneMotion;
  }>;
  music: string;
  cta: string;
  editingDirections: string;
}

export const ASPECT_DIMENSIONS: Record<AspectRatio, { width: number; height: number }> = {
  '16:9': { width: 1280, height: 720 },
  '9:16': { width: 720, height: 1280 },
  '1:1': { width: 960, height: 960 },
  '4:5': { width: 960, height: 1200 },
};

export const STORY_VOICES = [
  { id: 'narrator-warm', name: 'Warm Narrator', note: 'Calm, storybook warmth for tales and lessons' },
  { id: 'narrator-deep', name: 'Deep Narrator', note: 'Low, serious tone for mystery and history' },
  { id: 'narrator-bright', name: 'Bright Narrator', note: 'Energetic delivery for Shorts and Reels' },
  { id: 'clone-mine', name: 'My Cloned Voice', note: 'Your own voice from the Voice Cloning studio' },
] as const;
