// Story render engine — image-motion MP4 assembly
// Location: src/lib/story/render.ts
//
// Phase 1 rendering (PRD §9): a finished story video is assembled from the
// storyboard stills — each scene gets a camera move (slow zoom or pan),
// burned-in captions and a silent audio track — rendered with the
// FFmpeg-class pipeline on the server. There is NO third-party AI video
// generation in this phase; per-scene AI clips are Phase 2 and cost-gated.
// Narration audio joins the render when a speech provider is provisioned
// by the owner (the Voice step previews narration in the browser today);
// until then the export carries captions + motion, and the render-ready
// package (JSON + SRT) lets any editor finish the film.

import { execFile } from 'child_process';
import fs from 'fs';
import path from 'path';
import { ASPECT_DIMENSIONS, type StoryProject, type StoryScene } from './types';
import { imageForPrompt } from './storyboard';
import { fetchBytesBounded } from '@/lib/security/fetch-guard';

const FPS = 25;

export function rendersDir(): string {
  return path.join(process.cwd(), 'renders');
}

export function renderedPath(storyId: string): string {
  return path.join(rendersDir(), `${storyId}.mp4`);
}

function srtTime(totalSeconds: number): string {
  const ms = Math.round((totalSeconds % 1) * 1000);
  const s = Math.floor(totalSeconds) % 60;
  const m = Math.floor(totalSeconds / 60) % 60;
  const h = Math.floor(totalSeconds / 3600);
  const pad = (n: number, l = 2) => String(n).padStart(l, '0');
  return `${pad(h)}:${pad(m)}:${pad(s)},${pad(ms, 3)}`;
}

export function buildSrt(project: StoryProject): string {
  let cursor = 0;
  const blocks: string[] = [];
  project.scenes.forEach((scene, i) => {
    const start = cursor;
    const end = cursor + scene.duration;
    blocks.push(`${i + 1}\n${srtTime(start)} --> ${srtTime(end)}\n${scene.caption || scene.voiceover}\n`);
    cursor = end;
  });
  return blocks.join('\n');
}

export interface RenderPlanScene {
  sceneNumber: number;
  image: string;
  start: number;
  duration: number;
  caption: string;
  voiceover: string;
  motion: StoryScene['motion'];
}

export function buildRenderPlan(project: StoryProject): {
  width: number;
  height: number;
  totalDuration: number;
  scenes: RenderPlanScene[];
} {
  const { width, height } = ASPECT_DIMENSIONS[project.aspectRatio];
  let cursor = 0;
  const scenes = project.scenes.map((scene) => {
    const entry: RenderPlanScene = {
      sceneNumber: scene.sceneNumber,
      image: scene.imageUrl || imageForPrompt(scene.imagePrompt, project.aspectRatio),
      start: cursor,
      duration: scene.duration,
      caption: scene.caption || scene.voiceover,
      voiceover: scene.voiceover,
      motion: scene.motion,
    };
    cursor += scene.duration;
    return entry;
  });
  return { width, height, totalDuration: cursor, scenes };
}

function runFfmpeg(args: string[], cwd?: string): Promise<void> {
  return new Promise((resolve, reject) => {
    execFile('ffmpeg', args, { cwd, timeout: 300000, maxBuffer: 1024 * 1024 * 32 }, (err, _stdout, stderr) => {
      if (err) reject(new Error(`ffmpeg failed: ${String(stderr).slice(-600)}`));
      else resolve();
    });
  });
}

function motionFilter(scene: StoryScene, width: number, height: number): string {
  const frames = Math.max(1, Math.round(scene.duration * FPS));
  const pre = `scale=${width * 2}:${height * 2}:force_original_aspect_ratio=increase,crop=${width * 2}:${height * 2}`;
  const centre = `x='iw/2-(iw/zoom/2)':y='ih/2-(ih/zoom/2)'`;
  switch (scene.motion) {
    case 'zoom-in':
      return `${pre},zoompan=z='min(zoom+0.0012,1.35)':${centre}:d=${frames}:s=${width}x${height}:fps=${FPS}`;
    case 'zoom-out':
      return `${pre},zoompan=z='if(eq(on,1),1.35,max(zoom-0.0012,1))':${centre}:d=${frames}:s=${width}x${height}:fps=${FPS}`;
    case 'pan-left':
      return `${pre},zoompan=z='1.25':x='(iw-iw/zoom)*(1-on/${frames})':y='ih/2-(ih/zoom/2)':d=${frames}:s=${width}x${height}:fps=${FPS}`;
    case 'pan-right':
      return `${pre},zoompan=z='1.25':x='(iw-iw/zoom)*on/${frames}':y='ih/2-(ih/zoom/2)':d=${frames}:s=${width}x${height}:fps=${FPS}`;
    default:
      return `scale=${width}:${height}:force_original_aspect_ratio=increase,crop=${width}:${height}`;
  }
}

export interface RenderResult {
  file: string;
  totalDuration: number;
  captionsBurned: boolean;
}

// ---------------------------------------------------------------------
// Scene-image fetching (server-side) — guarded.
//
// Scene objects are client-editable, so an image URL is untrusted
// input. The storyboard only ever produces URLs from one photo host;
// the renderer fetches from that host only, over HTTPS, with a timeout,
// a size cap and an image content-type check. Anything else is refused
// before a request is made — no internal, loopback or arbitrary remote
// addresses can be reached through a render.
// ---------------------------------------------------------------------
const ALLOWED_IMAGE_HOSTS = new Set(['images.unsplash.com']);
// Storyboard images generated/stock-matched by the multi-source image layer
// are stored in Supabase Storage — the local render path must accept them.
try {
  const supabaseHost = new URL(process.env.NEXT_PUBLIC_SUPABASE_URL || '').hostname;
  if (supabaseHost) ALLOWED_IMAGE_HOSTS.add(supabaseHost);
} catch {
  // No Supabase URL configured (local dev) — library hosts only.
}
const IMAGE_FETCH_TIMEOUT_MS = 15_000;
const MAX_IMAGE_BYTES = 15 * 1024 * 1024; // 15 MB

async function fetchSceneImage(rawUrl: string, sceneIndex: number): Promise<Buffer> {
  let parsed: URL;
  try {
    parsed = new URL(rawUrl);
  } catch {
    throw new Error(`Scene ${sceneIndex + 1} has an invalid image address`);
  }
  if (parsed.protocol !== 'https:' || !ALLOWED_IMAGE_HOSTS.has(parsed.hostname)) {
    throw new Error(`Scene ${sceneIndex + 1} image is not from the storyboard image library`);
  }
  // Supabase-hosted stills must be this project's story-images bucket.
  try {
    const own = new URL(process.env.NEXT_PUBLIC_SUPABASE_URL || '');
    if (
      parsed.hostname === own.hostname &&
      !parsed.pathname.startsWith('/storage/v1/object/public/story-images/')
    ) {
      throw new Error(`Scene ${sceneIndex + 1} image is not from the storyboard image library`);
    }
  } catch (err) {
    if (err instanceof Error && err.message.includes('storyboard image library')) throw err;
  }
  const result = await fetchBytesBounded(parsed.toString(), {
    timeoutMs: IMAGE_FETCH_TIMEOUT_MS,
    maxBytes: MAX_IMAGE_BYTES,
    requireImageContentType: true,
  });
  if (!result || result.status < 200 || result.status >= 300) {
    throw new Error(`Could not fetch scene image ${sceneIndex + 1}`);
  }
  return result.bytes;
}

export async function renderMp4(
  project: StoryProject,
  opts?: { watermark?: boolean }
): Promise<RenderResult> {
  const plan = buildRenderPlan(project);
  const { width, height } = plan;
  const outDir = rendersDir();
  fs.mkdirSync(outDir, { recursive: true });
  const tmp = path.join(outDir, `.tmp-${project.id}`);
  fs.rmSync(tmp, { recursive: true, force: true });
  fs.mkdirSync(tmp, { recursive: true });

  try {
    // 1. Fetch scene stills (allowlisted host only — see fetchSceneImage)
    const imageFiles: string[] = [];
    for (let i = 0; i < plan.scenes.length; i++) {
      const buf = await fetchSceneImage(plan.scenes[i].image, i);
      const file = path.join(tmp, `scene-${i}.jpg`);
      fs.writeFileSync(file, buf);
      imageFiles.push(file);
    }

    // 2. Render one segment per scene
    const segmentFiles: string[] = [];
    for (let i = 0; i < project.scenes.length; i++) {
      const scene = project.scenes[i];
      const seg = path.join(tmp, `seg-${i}.mp4`);
      const filter = motionFilter(scene, width, height);
      const args =
        scene.motion === 'static'
          ? ['-y', '-loop', '1', '-i', imageFiles[i], '-filter_complex', `[0:v]${filter},format=yuv420p[v]`, '-map', '[v]', '-t', String(scene.duration), '-r', String(FPS), '-c:v', 'libx264', '-preset', 'veryfast', seg]
          : ['-y', '-i', imageFiles[i], '-filter_complex', `[0:v]${filter},format=yuv420p[v]`, '-map', '[v]', '-c:v', 'libx264', '-preset', 'veryfast', seg];
      await runFfmpeg(args, tmp);
      segmentFiles.push(seg);
    }

    // 3. Concatenate segments
    const listFile = path.join(tmp, 'list.txt');
    fs.writeFileSync(listFile, segmentFiles.map((f) => `file '${path.basename(f)}'`).join('\n'), 'utf-8');
    const joined = path.join(tmp, 'joined.mp4');
    await runFfmpeg(['-y', '-f', 'concat', '-safe', '0', '-i', 'list.txt', '-c', 'copy', 'joined.mp4'], tmp);

    // 4. Burn captions + add silent audio track (fall back to no captions if the subtitle burn fails).
    // Free-plan renders also carry the Zreela watermark overlay
    // (bottom-right, same stamp as generated images — watermark.ts).
    // The overlay is a plan gate, so it is never dropped silently:
    // if every filter pass fails, the render fails.
    fs.writeFileSync(path.join(tmp, 'subs.srt'), buildSrt(project), 'utf-8');
    const finalFile = renderedPath(project.id);
    let captionsBurned = true;
    const watermark = Boolean(opts?.watermark);
    if (watermark) {
      const { watermarkStampPng } = await import('./watermark');
      fs.writeFileSync(path.join(tmp, 'watermark.png'), await watermarkStampPng(width));
    }
    const margin = Math.round(Math.max(12, width * 0.022));
    const overlayFilter = `overlay=W-w-${margin}:H-h-${margin}`;
    const subtitleFilter =
      "subtitles=subs.srt:force_style='FontName=DejaVu Sans,FontSize=17,PrimaryColour=&HFFFFFF,OutlineColour=&H80000000,BorderStyle=1,Outline=2,Shadow=0,Alignment=2,MarginV=36'";
    const baseArgs = ['-y', '-i', 'joined.mp4', '-f', 'lavfi', '-i', 'anullsrc=r=44100:cl=stereo'];
    const encodeArgs = ['-c:v', 'libx264', '-preset', 'veryfast', '-c:a', 'aac', '-shortest', 'out.mp4'];
    try {
      if (watermark) {
        await runFfmpeg(
          [
            ...baseArgs,
            '-i', 'watermark.png',
            '-filter_complex', `[0:v]${subtitleFilter}[cap];[cap][2:v]${overlayFilter}[v]`,
            '-map', '[v]', '-map', '1:a',
            ...encodeArgs,
          ],
          tmp
        );
      } else {
        await runFfmpeg([...baseArgs, '-vf', subtitleFilter, ...encodeArgs], tmp);
      }
    } catch {
      captionsBurned = false;
      if (watermark) {
        // Captions failed; the watermark overlay must still land.
        await runFfmpeg(
          [
            ...baseArgs,
            '-i', 'watermark.png',
            '-filter_complex', `[0:v][2:v]${overlayFilter}[v]`,
            '-map', '[v]', '-map', '1:a',
            ...encodeArgs,
          ],
          tmp
        );
      } else {
        await runFfmpeg([...baseArgs, '-c:v', 'copy', '-c:a', 'aac', '-shortest', 'out.mp4'], tmp);
      }
    }
    fs.copyFileSync(path.join(tmp, 'out.mp4'), finalFile);
    void joined;
    return { file: finalFile, totalDuration: plan.totalDuration, captionsBurned };
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
}
