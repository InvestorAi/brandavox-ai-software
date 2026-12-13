// Story Studio domain types
// Location: src/lib/story/types.ts

import { NATIVE_VOICES } from '@/lib/voice/catalog';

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

/** Voice casting for one character: matched on gender, age and region. */
export interface VoiceProfile {
  gender: 'male' | 'female';
  age: 'child' | 'young' | 'adult' | 'elder';
  /** Free-text region/accent, e.g. "South African", "Nigerian", "Filipino". */
  region: string;
}

export interface StoryCharacter {
  name: string;
  voice: VoiceProfile;
}

/** One spoken line of dialogue, attributed to a character by name. */
export interface DialogueLine {
  speaker: string;
  text: string;
}

/** Which image source produced a scene's storyboard image. */
export type SceneImageSource = 'ai' | 'stock-openverse' | 'stock-wikimedia' | 'library';

/** Render-worker job state, carried inside the project payload. */
export interface RenderJob {
  state: 'queued' | 'rendering' | 'done' | 'failed';
  requestedAt: string;
  startedAt?: string;
  finishedAt?: string;
  error?: string;
  /** True when the enqueue already charged a render credit; a worker
   *  failure refunds it (see the internal render-jobs fail action). */
  charged?: boolean;
  /** True when the rendered video must carry the Zreela watermark
   *  overlay (Free plan at enqueue time — see watermark.ts). The
   *  render worker reads this flag; absent means no overlay. */
  watermark?: boolean;
}

export interface StoryScene {
  sceneNumber: number;
  act: 1 | 2 | 3;
  /** What is seen on screen. */
  visual: string;
  /** Prompt used to produce the storyboard image. */
  imagePrompt: string;
  /** Storyboard image URL once generated, else null. */
  imageUrl: string | null;
  /** Which source produced imageUrl (set by the storyboard step). */
  imageSource?: SceneImageSource;
  /** Spoken narration for this scene. */
  voiceover: string;
  /**
   * Optional speaker-tagged dialogue for this scene. When present, the
   * render worker voices each line with the speaker's cast voice instead
   * of a single narrator. Narration-shaped stories omit it entirely.
   */
  dialogue?: DialogueLine[];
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
  /** Cast list for dialogue-shaped stories (speakers + voice profiles). */
  characters?: StoryCharacter[];
  /** Render-worker job state once a render has been requested. */
  renderJob?: RenderJob;
  /**
   * Set once an MP4 render exists. Either a legacy local filename
   * ("<id>.mp4", pre-worker renders) or a storage reference
   * ("storage:<bucket>/<path>") for worker renders in Supabase Storage.
   */
  renderedFile: string | null;
  created_at: string;
  updated_at: string;
}

/** Shape returned by the Story Architect agent (before persistence). */
export interface StoryScriptDraft {
  title: string;
  hook: string;
  logline: string;
  /** Present only for dialogue-shaped scripts. */
  characters?: StoryCharacter[];
  scenes: Array<{
    sceneNumber: number;
    act: 1 | 2 | 3;
    visual: string;
    imagePrompt: string;
    voiceover: string;
    /** Present only for dialogue-shaped scripts. */
    dialogue?: DialogueLine[];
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

/**
 * Narration voices offered in Story Studio: the full African native
 * catalog (Nigeria first). Legacy ids narrator-warm/deep/bright and
 * clone-mine resolve through resolveVoice() in the voice catalog;
 * clone-mine is no longer offered until true cloning ships.
 */
export const STORY_VOICES = NATIVE_VOICES.map((v) => ({
  id: v.id,
  name: `${v.name} (${v.country})`,
  note: v.note,
  gender: v.gender,
  country: v.country,
  language: v.language,
}));
