// Storyboard image assignment
// Location: src/lib/story/storyboard.ts
//
// This module is the single seam between the story pipeline and image
// production. Scene images now come from a multi-source layer, in
// order:
//   1. AI generation (Pollinations — owner token when saved in Super
//      Admin, anonymous free tier otherwise) — the primary source.
//   2. Free stock search (Openverse, then Wikimedia Commons) using a
//      semantic query built from the scene's own visual description.
//   3. The curated library below (the original Phase 1 mechanism),
//      kept as the last fallback so a storyboard never blocks.
// Whatever the source, the image bytes are stored in Supabase Storage
// (see image-store.ts) — scenes reference the durable stored copy,
// never a hot-link. The synchronous `imageForPrompt` remains as the
// library fallback and for render-plan defaults.

import type { AspectRatio, SceneImageSource } from './types';
import { STORY_IMAGES_BUCKET, storeImage } from './image-store';

const LIBRARY: Record<string, string[]> = {
  village: ['1541101767792-f9b2b1c4f127', '1516026672322-bc52d61a55d5'],
  forest: ['1441974231531-c6227db76b6e', '1448375240586-882707db888b'],
  night: ['1419242902214-272b3f66ee7a', '1519681393784-d120267933ba'],
  firefly: ['1508614589041-895b88991e3e'],
  ocean: ['1505118380757-91f5f5632de0', '1439405326854-014607f694d7'],
  river: ['1437482078695-73f5ca6c96e2', '1504893524553-b855bce32c67'],
  market: ['1488459716781-31db52582fe9', '1533900298318-6b8da08a523e'],
  city: ['1477959858617-67f85cf4f1df', '1449824913935-59a10b8d2000'],
  church: ['1438032005730-c779502df39b', '1507692049790-de58290a4334'],
  desert: ['1509316785289-025f5b846b35', '1473580044384-7ba9967e16a0'],
  mountain: ['1464822759023-fed622ff2c3b', '1506905925346-21bda4d32df4'],
  child: ['1503454537195-1dcabb73ffb9', '1472162072942-cd5147eb3902'],
  elder: ['1544005313-94ddf0286df2', '1507003211169-0a1dd7228f2d'],
  animal: ['1546182990-dffeafbe841d', '1534567153574-2b12153a87f0'],
  drum: ['1519892300165-cb5542fb47c7'],
  book: ['1481627834876-b7833e8f5570', '1512820790803-83ca734da794'],
  default: ['1618005182384-a83a8bd57fbe', '1470071459604-3b5ec3a7fe05'],
};

const KEYWORDS: Array<[string, string[]]> = [
  ['village', ['village', 'hut', 'compound', 'hamlet']],
  ['forest', ['forest', 'trees', 'jungle', 'woods', 'tree line']],
  ['night', ['night', 'moon', 'dark', 'midnight', 'stars']],
  ['firefly', ['firefly', 'fireflies', 'glow']],
  ['ocean', ['ocean', 'sea', 'shore', 'beach', 'waves']],
  ['river', ['river', 'stream', 'waterfall', 'lake']],
  ['market', ['market', 'trader', 'stall', 'shop', 'selling']],
  ['city', ['city', 'street', 'town', 'urban']],
  ['church', ['church', 'temple', 'mosque', 'praying', 'worship']],
  ['desert', ['desert', 'sand', 'dunes']],
  ['mountain', ['mountain', 'hill', 'cliff', 'valley']],
  ['child', ['child', 'boy', 'girl', 'children', 'young']],
  ['elder', ['elder', 'old man', 'old woman', 'grandfather', 'grandmother', 'elderly']],
  ['animal', ['animal', 'lion', 'elephant', 'bird', 'goat', 'dog', 'tortoise']],
  ['drum', ['drum', 'music', 'dance', 'festival']],
  ['book', ['book', 'letter', 'scroll', 'reading', 'library']],
];

function hashCode(input: string): number {
  let h = 0;
  for (let i = 0; i < input.length; i++) {
    h = (Math.imul(31, h) + input.charCodeAt(i)) | 0;
  }
  return Math.abs(h);
}

export function imageForPrompt(prompt: string, aspect: AspectRatio = '16:9'): string {
  const lower = prompt.toLowerCase();
  let category = 'default';
  for (const [name, words] of KEYWORDS) {
    if (words.some((w) => lower.includes(w))) {
      category = name;
      break;
    }
  }
  const pool = LIBRARY[category] ?? LIBRARY.default;
  const photoId = pool[hashCode(prompt) % pool.length];
  const width = aspect === '9:16' || aspect === '4:5' ? 800 : 1200;
  return `https://images.unsplash.com/photo-${photoId}?q=80&w=${width}&auto=format&fit=crop`;
}

// ---------------------------------------------------------------------
// Multi-source scene image production (async)
// ---------------------------------------------------------------------

export interface GeneratedSceneImage {
  url: string;
  source: SceneImageSource;
  /** Model that actually served the image, when generation produced it. */
  model?: string;
  /** True when the Zreela watermark was baked into the stored image. */
  watermarked?: boolean;
}

const FETCH_TIMEOUT_MS = 20_000;
const GENERATION_TIMEOUT_MS = 90_000;
const MAX_IMAGE_BYTES = 15 * 1024 * 1024;

async function fetchImageBytes(
  url: string,
  timeoutMs: number,
  extraHeaders?: Record<string, string>
): Promise<{ bytes: Buffer; contentType: string } | null> {
  try {
    const res = await fetch(url, {
      signal: AbortSignal.timeout(timeoutMs),
      headers: {
        'User-Agent': 'Zreela-Storyboard/1.0 (story image production)',
        ...extraHeaders,
      },
    });
    if (!res.ok) return null;
    const contentType = res.headers.get('content-type') || '';
    if (!contentType.startsWith('image/')) return null;
    const buf = Buffer.from(await res.arrayBuffer());
    if (buf.byteLength === 0 || buf.byteLength > MAX_IMAGE_BYTES) return null;
    return { bytes: buf, contentType };
  } catch {
    return null;
  }
}

// Burst pacing for the generation tier: generation attempts across
// all scenes in a storyboard run are spaced at least this far apart,
// so a multi-scene burst does not hit the anonymous route all at once
// (the pattern that made it shed load with 402/429s).
const GEN_MIN_INTERVAL_MS = 1200;
let lastGenerationStart = 0;

async function paceGeneration(): Promise<void> {
  const now = Date.now();
  const wait = Math.max(0, lastGenerationStart + GEN_MIN_INTERVAL_MS - now);
  lastGenerationStart = now + wait;
  if (wait > 0) await new Promise((r) => setTimeout(r, wait));
}

/**
 * Pollinations token, when the owner has saved one in Super Admin →
 * AI Provider (or set POLLINATIONS_API_TOKEN in env). Server-side
 * only — the token is sent as a Bearer header and never reaches
 * clients.
 *
 * Verified 2026-12-11: the legacy image.pollinations.ai endpoint
 * IGNORES the current enter.pollinations.ai sk_ keys — Bearer auth
 * there changes nothing and every image keeps the watermark (the
 * old auth.pollinations.ai token system that honoured nologo on
 * that host is deprecated). The key is only honoured on the current
 * gen.pollinations.ai API, where nologo=true removes the watermark
 * and generation is charged in pollen (quest pollen counts; a $0
 * balance is refused). So: token saved → gen API, quality-first
 * models; no token → legacy anonymous tier, watermark and all.
 */
async function pollinationsToken(): Promise<string | null> {
  try {
    const { getStoredProviderKey } = await import('@/lib/platform/secrets');
    const stored = await getStoredProviderKey('pollinations');
    if (stored) return stored;
  } catch {
    // Secrets store unavailable — fall through to env / anonymous.
  }
  const env = process.env.POLLINATIONS_API_TOKEN?.trim();
  return env && env.length > 10 ? env : null;
}

/** Account-level refusal from the keyed Pollinations API (no pollen
 * balance, or key rejected). Surfaced honestly to the Image studio
 * instead of silently falling back to watermarked anonymous output;
 * storyboard scenes catch it and fall through to stock as before. */
export class PollinationsAccountError extends Error {
  kind: 'balance' | 'auth';
  constructor(kind: 'balance' | 'auth', message: string) {
    super(message);
    this.kind = kind;
  }
}

type GenResult = { bytes: Buffer; contentType: string; model: string };

async function fetchGenImage(
  url: string,
  token: string
): Promise<GenResult | { status: number; body: string }> {
  try {
    const res = await fetch(url, {
      signal: AbortSignal.timeout(GENERATION_TIMEOUT_MS),
      headers: {
        'User-Agent': 'Zreela-Storyboard/1.0 (story image production)',
        Authorization: `Bearer ${token}`,
      },
    });
    const contentType = res.headers.get('content-type') || '';
    if (!res.ok || !contentType.startsWith('image/')) {
      return { status: res.status, body: (await res.text().catch(() => '')).slice(0, 500) };
    }
    const buf = Buffer.from(await res.arrayBuffer());
    if (buf.byteLength === 0 || buf.byteLength > MAX_IMAGE_BYTES) {
      return { status: 502, body: 'empty or oversized image' };
    }
    return { bytes: buf, contentType, model: '' };
  } catch (err) {
    return { status: 0, body: err instanceof Error ? err.message : 'network error' };
  }
}

/**
 * PRIMARY — AI generation via Pollinations.
 *
 * With a saved token: the current gen.pollinations.ai API (the only
 * host that honours enter.pollinations.ai keys + nologo), quality-
 * first model ladder — FLUX 1.1 Pro, then FLUX.2 Flex, then
 * Z-Image Turbo as last resort. All three accept quest pollen.
 * Account refusals (no balance / key rejected) throw
 * PollinationsAccountError: silently serving a watermarked legacy
 * image instead would hide exactly the problem the owner paid
 * attention to. Transient failures retry with backoff.
 *
 * Without a token: the legacy anonymous endpoint, flux only (the
 * old flux/turbo alternation put half of all images on the weaker
 * turbo model — owner quality complaint 2026-12-11).
 */
async function generateWithPollinations(
  prompt: string,
  aspect: AspectRatio,
  seed: number,
  maxAttempts = 4
): Promise<GenResult | null> {
  const portrait = aspect === '9:16' || aspect === '4:5';
  const square = aspect === '1:1';
  const width = square ? 1280 : portrait ? (aspect === '4:5' ? 1152 : 864) : 1536;
  const height = square ? 1280 : portrait ? (aspect === '4:5' ? 1440 : 1536) : 864;
  const token = await pollinationsToken();

  if (token) {
    const MODELS = [
      'black-forest-labs/flux.1.1-pro',
      'black-forest-labs/flux.1.1-pro',
      'black-forest-labs/flux.2-flex',
      'tongyi-mai/z-image-turbo',
      'tongyi-mai/z-image-turbo',
      'black-forest-labs/flux.1-schnell',
    ];
    let lastStatus = 0;
    for (let attempt = 0; attempt < Math.min(maxAttempts, MODELS.length); attempt++) {
      if (attempt > 0) {
        const backoff = Math.min(12_000, 2000 * 2 ** (attempt - 1));
        const jitter = Math.floor(backoff * 0.3 * Math.random());
        await new Promise((r) => setTimeout(r, backoff + jitter));
      }
      await paceGeneration();
      const model = MODELS[attempt];
      const url =
        `https://gen.pollinations.ai/image/${encodeURIComponent(prompt)}` +
        `?width=${width}&height=${height}&nologo=true&private=true` +
        `&model=${encodeURIComponent(model)}` +
        `&seed=${(seed + attempt * 7919) % 100000}`;
      const result = await fetchGenImage(url, token);
      if ('bytes' in result) return { ...result, model };
      lastStatus = result.status;
      const body = result.body.toLowerCase();
      if (result.status === 401) {
        throw new PollinationsAccountError(
          'auth',
          'The saved Pollinations key was rejected. Check the key in Super Admin → AI Provider.'
        );
      }
      if (
        result.status === 402 ||
        result.status === 403 ||
        body.includes('insufficient') ||
        body.includes('balance') ||
        body.includes('pollen')
      ) {
        throw new PollinationsAccountError(
          'balance',
          'The Pollinations account has no pollen balance, so keyed generation was refused. ' +
            'Claim the free quest pollen in the Pollinations dashboard (Quests) or top up — ' +
            'nothing was charged here.'
        );
      }
      // Transient (429/5xx/network): retry down the ladder.
    }
    console.error(`Pollinations gen API failed after retries (last status ${lastStatus})`);
    return null;
  }

  // Anonymous legacy tier (watermarked). Flux only, paced retries.
  for (let attempt = 0; attempt < maxAttempts; attempt++) {
    if (attempt > 0) {
      const backoff = Math.min(12_000, 2000 * 2 ** (attempt - 1));
      const jitter = Math.floor(backoff * 0.3 * Math.random());
      await new Promise((r) => setTimeout(r, backoff + jitter));
    }
    await paceGeneration();
    const url =
      `https://image.pollinations.ai/prompt/${encodeURIComponent(prompt)}` +
      `?width=${width}&height=${height}&nologo=true` +
      `&model=flux&seed=${(seed + attempt * 7919) % 100000}`;
    const result = await fetchImageBytes(url, GENERATION_TIMEOUT_MS);
    if (result) return { ...result, model: 'flux (anonymous tier)' };
  }
  return null;
}

const STOPWORDS = new Set([
  'the', 'a', 'an', 'and', 'or', 'of', 'in', 'on', 'at', 'to', 'with', 'by',
  'for', 'from', 'his', 'her', 'their', 'its', 'it', 'is', 'are', 'was',
  'were', 'as', 'into', 'onto', 'over', 'under', 'cinematic', 'still',
  'photorealistic', 'photo', 'shot', 'close', 'wide', 'angle', 'lighting',
  'light', 'mood', 'style', 'scene', 'image', 'warm', 'cold', 'soft',
]);

/**
 * Semantic search query from the scene's own words — whole content
 * words from the visual description, never substring category matching
 * (the Phase 1 matcher turned "seated" into an ocean; a word-level
 * query cannot do that). Kept SHORT (max 4 words, image-prompt words
 * first): stock engines match on all terms, and the previous 8-word
 * queries returned zero results from both Openverse and Wikimedia in
 * production bursts (verified 2026-12-09 — a 3-word query on the same
 * scene returns hundreds).
 */
export function semanticQuery(visual: string, imagePrompt: string): string {
  const wordsOf = (text: string) =>
    text
      .toLowerCase()
      .replace(/[^a-z0-9\s-]/g, ' ')
      .split(/\s+/)
      .filter((w) => w.length > 2 && !STOPWORDS.has(w));
  const promptWords = [...new Set(wordsOf(imagePrompt))];
  const visualWords = [...new Set(wordsOf(visual))].filter((w) => !promptWords.includes(w));
  return [...promptWords, ...visualWords].slice(0, 4).join(' ');
}

/** SECONDARY — Openverse stock search (no key). Returns a source URL. */
async function searchOpenverse(query: string): Promise<string | null> {
  try {
    const res = await fetch(
      `https://api.openverse.org/v1/images/?q=${encodeURIComponent(query)}&page_size=5&filter_dead=false`,
      { signal: AbortSignal.timeout(FETCH_TIMEOUT_MS), headers: { 'User-Agent': 'Zreela-Storyboard/1.0' } }
    );
    if (!res.ok) return null;
    const json: any = await res.json();
    for (const r of json?.results ?? []) {
      if (typeof r?.url === 'string' && r.url.startsWith('https://')) return r.url;
    }
    return null;
  } catch {
    return null;
  }
}

/** SECONDARY (alt) — Wikimedia Commons search (no key). */
async function searchWikimedia(query: string): Promise<string | null> {
  try {
    const api =
      'https://commons.wikimedia.org/w/api.php?action=query&format=json' +
      '&generator=search&gsrnamespace=6&gsrlimit=5' +
      `&gsrsearch=${encodeURIComponent(query + ' filetype:bitmap')}` +
      '&prop=imageinfo&iiprop=url|mime&iiurlwidth=1280';
    const res = await fetch(api, {
      signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
      headers: { 'User-Agent': 'Zreela-Storyboard/1.0' },
    });
    if (!res.ok) return null;
    const json: any = await res.json();
    const pages = Object.values(json?.query?.pages ?? {}) as any[];
    for (const p of pages) {
      const info = p?.imageinfo?.[0];
      if (info && typeof info.url === 'string' && /^image\/(jpeg|png|webp)/.test(info.mime || '')) {
        return info.thumburl || info.url;
      }
    }
    return null;
  } catch {
    return null;
  }
}

interface ProducedImage {
  bytes: Buffer;
  contentType: string;
  source: Exclude<SceneImageSource, 'library'>;
}

/**
 * Run the verified sources in order — AI generation, then stock
 * search — and return actual image bytes. Every candidate is fetched
 * and checked (HTTP ok, image content type, non-empty) before it can
 * become a result, so a dead or unverified URL is never served.
 * Returns null when every source fails; callers decide the floor.
 */
async function produceImageBytes(args: {
  imagePrompt: string;
  visual: string;
  aspect: AspectRatio;
  seed: number;
}): Promise<ProducedImage | null> {
  const { imagePrompt, visual, aspect, seed } = args;

  // 1. AI generation
  try {
    const gen = await generateWithPollinations(imagePrompt, aspect, seed);
    if (gen) return { ...gen, source: 'ai' };
  } catch {
    // fall through to stock
  }

  // 2. Stock search (semantic query). If the full query finds nothing
  // usable, retry once with its first two words.
  const query = semanticQuery(visual, imagePrompt);
  if (query) {
    const shortQuery = query.split(' ').slice(0, 2).join(' ');
    const queries = shortQuery && shortQuery !== query ? [query, shortQuery] : [query];
    try {
      for (const q of queries) {
        const openverseUrl = await searchOpenverse(q);
        if (openverseUrl) {
          const img = await fetchImageBytes(openverseUrl, FETCH_TIMEOUT_MS);
          if (img) return { ...img, source: 'stock-openverse' };
        }
        const wikimediaUrl = await searchWikimedia(q);
        if (wikimediaUrl) {
          const img = await fetchImageBytes(wikimediaUrl, FETCH_TIMEOUT_MS);
          if (img) return { ...img, source: 'stock-wikimedia' };
        }
      }
    } catch {
      // fall through — no verified image
    }
  }

  return null;
}

/**
 * Produce one scene's image through the multi-source layer and store
 * the bytes durably. Never throws: the curated library is the floor.
 */
export async function generateSceneImage(args: {
  imagePrompt: string;
  visual: string;
  aspect: AspectRatio;
  storyId: string;
  sceneNumber: number;
}): Promise<GeneratedSceneImage> {
  const { imagePrompt, visual, aspect, storyId, sceneNumber } = args;
  const seed = hashCode(`${storyId}:${sceneNumber}:${imagePrompt}`);
  const objectPath = `${storyId}/scene-${sceneNumber}-${seed}.jpg`;

  const produced = await produceImageBytes({ imagePrompt, visual, aspect, seed });
  if (produced) {
    try {
      const url = await storeImage(STORY_IMAGES_BUCKET, objectPath, produced.bytes, produced.contentType);
      return { url, source: produced.source };
    } catch {
      // storage failed — library floor below
    }
  }

  // Curated library (last fallback — the original Phase 1 mechanism)
  return { url: imageForPrompt(imagePrompt, aspect), source: 'library' };
}

/**
 * Image-studio generation: TRUE generation only (owner ruling
 * 2026-12-11 — "supposed to generate an image for me and not to take
 * me to Unsplash or to pick images from somewhere else"). No stock
 * or library substitution, ever: if generation fails after retries,
 * return null so the route answers with an honest plain-language
 * error and no charge. Storyboard scene imagery keeps its separate
 * multi-source behaviour above; this path deliberately does not
 * share it. Successful bytes are verified and stored durably.
 */
export async function generateStudioImage(args: {
  prompt: string;
  aspect: AspectRatio;
  organizationId: string;
  /** Bake the Zreela watermark into the stored image (Free plan). */
  watermark?: boolean;
}): Promise<GeneratedSceneImage | null> {
  const seed = Math.floor(Math.random() * 100000);
  // Realism enhancement (owner quality complaint 2026-12-11): plain
  // short prompts on fast models produced dated, defective results.
  // Append photographic detail cues server-side without changing the
  // user's subject — skipped when they asked for a non-photo style.
  const styled = /\b(cartoon|anime|illustration|painting|drawing|sketch|3d render|pixel art|logo|icon)\b/i.test(
    args.prompt
  );
  const prompt = styled
    ? args.prompt
    : `${args.prompt}, photorealistic, ultra-detailed, natural anatomy, ` +
      `realistic hands and faces, sharp focus, natural lighting, ` +
      `true-to-life colours, high resolution photograph`;
  // Single user-facing image: full quality-first ladder. Account
  // refusals (no pollen / key rejected) propagate so the route can
  // say exactly what is wrong instead of serving a watermarked
  // anonymous image as if the key worked.
  const gen = await generateWithPollinations(prompt, args.aspect, seed, 6).catch((err) => {
    if (err instanceof PollinationsAccountError) throw err;
    return null;
  });
  if (!gen) return null;
  // Watermark before storing so the download carries the stamp too
  // (owner directive 2026-12-11; Free plan only — see watermark.ts).
  // A watermarking failure propagates: serving the clean image to a
  // watermark-required plan would silently break the plan gate.
  let bytes = gen.bytes;
  let contentType = gen.contentType;
  if (args.watermark) {
    const { applyWatermarkToImage } = await import('./watermark');
    bytes = await applyWatermarkToImage(gen.bytes);
    contentType = 'image/jpeg';
  }
  const objectPath = `studio/${args.organizationId}/${Date.now()}-${seed}.jpg`;
  const url = await storeImage(STORY_IMAGES_BUCKET, objectPath, bytes, contentType);
  return { url, source: 'ai', model: gen.model, watermarked: Boolean(args.watermark) };
}
