// Zreela — story patch validation + response shaping.
// Location: src/lib/story/validate.ts
//
// Story edits (dashboard PATCH and public-API PATCH) previously
// copied unbounded client JSON into the project: scene count, text
// lengths, durations, status and characters were all unchecked
// (audit 2026-12-13, M5), and scene image URLs are fetched
// server-side at render time. This module is the single gate both
// routes use: known fields only, bounded sizes, enum values only,
// scene images only from the hosts the storyboard itself produces.
// Responses strip internals (image source, render error detail,
// storage reference) before they reach any user.

import type {
  AspectRatio,
  StoryCharacter,
  StoryPlatform,
  StoryProject,
  StoryScene,
  StoryStatus,
} from './types';
import { findVoice } from '@/lib/voice/catalog';

export const MAX_SCENES = 60;
export const MAX_CHARACTERS = 20;

const PLATFORMS: StoryPlatform[] = ['youtube', 'tiktok', 'reels', 'shorts'];
const ASPECTS: AspectRatio[] = ['16:9', '9:16', '1:1', '4:5'];
const STATUSES: StoryStatus[] = [
  'draft',
  'script_ready',
  'storyboard_ready',
  'voice_ready',
  'timeline_ready',
  'exported',
];
const MOTIONS = ['zoom-in', 'zoom-out', 'pan-left', 'pan-right', 'static'] as const;

function boundedString(value: unknown, max: number): string | null {
  if (typeof value !== 'string') return null;
  return value.slice(0, max);
}

/**
 * Scene images may only point at hosts the storyboard produces:
 * the library photo host, or this project's own public story-images
 * storage. Anything else becomes null (storyboard reassigns it).
 */
export function isAllowedSceneImageUrl(raw: unknown): raw is string {
  if (typeof raw !== 'string') return false;
  let url: URL;
  try {
    url = new URL(raw);
  } catch {
    return false;
  }
  if (url.protocol !== 'https:' || url.username || url.password) return false;
  if (url.hostname === 'images.unsplash.com') return true;
  try {
    const own = new URL(process.env.NEXT_PUBLIC_SUPABASE_URL || '');
    return (
      url.hostname === own.hostname &&
      url.pathname.startsWith('/storage/v1/object/public/story-images/')
    );
  } catch {
    return false;
  }
}

function sanitiseScene(raw: unknown, index: number): StoryScene | null {
  if (!raw || typeof raw !== 'object') return null;
  const s = raw as Record<string, unknown>;
  const visual = boundedString(s.visual, 1000);
  const imagePrompt = boundedString(s.imagePrompt, 1000);
  const voiceover = boundedString(s.voiceover, 2000);
  const caption = boundedString(s.caption, 500);
  if (visual === null || imagePrompt === null || voiceover === null || caption === null) {
    return null;
  }
  const durationRaw = typeof s.duration === 'number' ? s.duration : NaN;
  const duration = Number.isFinite(durationRaw)
    ? Math.min(30, Math.max(1, durationRaw))
    : 5;
  const act = s.act === 1 || s.act === 2 || s.act === 3 ? s.act : 1;
  const motion = (MOTIONS as readonly string[]).includes(s.motion as string)
    ? (s.motion as StoryScene['motion'])
    : 'zoom-in';
  let dialogue: StoryScene['dialogue'];
  if (Array.isArray(s.dialogue)) {
    dialogue = s.dialogue
      .slice(0, 40)
      .map((line) => {
        const l = (line ?? {}) as Record<string, unknown>;
        const speaker = boundedString(l.speaker, 80);
        const text = boundedString(l.text, 1000);
        return speaker && text ? { speaker, text } : null;
      })
      .filter((l): l is { speaker: string; text: string } => l !== null);
    if (dialogue.length === 0) dialogue = undefined;
  }
  return {
    sceneNumber: index + 1,
    act,
    visual,
    imagePrompt,
    imageUrl: isAllowedSceneImageUrl(s.imageUrl) ? (s.imageUrl as string) : null,
    // imageSource is server-side provenance; never client-set, never returned.
    voiceover,
    ...(dialogue ? { dialogue } : {}),
    caption,
    duration,
    motion,
  };
}

function sanitiseCharacters(raw: unknown): StoryCharacter[] | null {
  if (!Array.isArray(raw)) return null;
  const out: StoryCharacter[] = [];
  for (const item of raw.slice(0, MAX_CHARACTERS)) {
    const c = (item ?? {}) as Record<string, unknown>;
    const voice = (c.voice ?? {}) as Record<string, unknown>;
    const name = boundedString(c.name, 80);
    const region = boundedString(voice.region, 80);
    if (!name || region === null) return null;
    out.push({
      name,
      voice: {
        gender: voice.gender === 'female' ? 'female' : 'male',
        age:
          voice.age === 'child' || voice.age === 'young' || voice.age === 'elder'
            ? voice.age
            : 'adult',
        region,
      },
    });
  }
  return out;
}

export type StoryPatchResult =
  | { ok: true; patch: Partial<StoryProject>; scenesChanged: boolean }
  | { ok: false; error: string };

/** Validate an edit body against the editable-field allowlist. */
export function validateStoryPatch(body: unknown): StoryPatchResult {
  if (!body || typeof body !== 'object') {
    return { ok: false, error: 'Send a JSON object with the fields to update.' };
  }
  const b = body as Record<string, unknown>;
  const patch: Partial<StoryProject> = {};
  let scenesChanged = false;

  const textFields: Array<[keyof StoryProject, number]> = [
    ['title', 200],
    ['hook', 1000],
    ['logline', 1000],
    ['music', 500],
    ['cta', 500],
    ['editingDirections', 2000],
  ];
  for (const [key, max] of textFields) {
    if (b[key] !== undefined) {
      const value = boundedString(b[key], max);
      if (value === null) return { ok: false, error: `Field "${key}" must be text.` };
      (patch as Record<string, unknown>)[key] = value;
    }
  }

  if (b.status !== undefined) {
    if (!STATUSES.includes(b.status as StoryStatus)) {
      return { ok: false, error: 'Unknown story status.' };
    }
    patch.status = b.status as StoryStatus;
  }
  if (b.platform !== undefined) {
    if (!PLATFORMS.includes(b.platform as StoryPlatform)) {
      return { ok: false, error: 'Unknown platform.' };
    }
    patch.platform = b.platform as StoryPlatform;
  }
  if (b.aspectRatio !== undefined) {
    if (!ASPECTS.includes(b.aspectRatio as AspectRatio)) {
      return { ok: false, error: 'Unknown aspect ratio.' };
    }
    patch.aspectRatio = b.aspectRatio as AspectRatio;
  }
  if (b.voiceId !== undefined) {
    if (b.voiceId !== null && (typeof b.voiceId !== 'string' || !findVoice(b.voiceId))) {
      return { ok: false, error: 'Choose a voice from the catalog.' };
    }
    patch.voiceId = b.voiceId as string | null;
  }
  if (b.characters !== undefined) {
    const characters = sanitiseCharacters(b.characters);
    if (!characters) return { ok: false, error: 'Characters must be a list of cast members.' };
    patch.characters = characters;
  }
  if (b.scenes !== undefined) {
    if (!Array.isArray(b.scenes)) {
      return { ok: false, error: 'Scenes must be a list of scene objects.' };
    }
    if (b.scenes.length > MAX_SCENES) {
      return { ok: false, error: `A story can have at most ${MAX_SCENES} scenes.` };
    }
    const scenes: StoryScene[] = [];
    for (let i = 0; i < b.scenes.length; i++) {
      const scene = sanitiseScene(b.scenes[i], i);
      if (!scene) return { ok: false, error: `Scene ${i + 1} is incomplete.` };
      scenes.push(scene);
    }
    patch.scenes = scenes;
    scenesChanged = true;
  }

  return { ok: true, patch, scenesChanged };
}

/**
 * Shape a story for user-facing responses: no image provenance, no
 * render-worker error detail, no storage reference (the export
 * route resolves the file server-side; clients only need to know
 * a video exists).
 */
export function stripStoryInternals(story: StoryProject): StoryProject {
  return {
    ...story,
    scenes: (story.scenes ?? []).map((scene) => {
      const { imageSource, ...rest } = scene;
      void imageSource;
      return rest as StoryScene;
    }),
    renderJob: story.renderJob
      ? {
          state: story.renderJob.state,
          requestedAt: story.renderJob.requestedAt,
          startedAt: story.renderJob.startedAt,
          finishedAt: story.renderJob.finishedAt,
        }
      : undefined,
    renderedFile: story.renderedFile ? 'ready' : null,
  };
}

/**
 * The only storage reference an export may sign: the renders bucket
 * and this story's own rendered file. Anything else stored in
 * renderedFile (tampered rows, legacy shapes) is refused, so the
 * export route can never sign an arbitrary bucket/path (audit H1).
 */
export function allowedRenderedRef(
  storyId: string,
  renderedFile: string | null | undefined
): { bucket: string; path: string } | null {
  if (!renderedFile?.startsWith('storage:')) return null;
  const ref = renderedFile.slice('storage:'.length);
  const slash = ref.indexOf('/');
  if (slash < 0) return null;
  const bucket = ref.slice(0, slash);
  const path = ref.slice(slash + 1);
  if (bucket !== 'renders' || path !== `${storyId}.mp4`) return null;
  return { bucket, path };
}
