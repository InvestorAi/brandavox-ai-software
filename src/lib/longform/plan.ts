// Zreela Long-Form Drama mode — production planner (2026-12-13).
// Location: src/lib/longform/plan.ts
//
// Owner direction: Zreela should produce the class of film studied on
// 2026-12-13 — 8–11 minute Part dramas, dialogue only, consistent
// faces/voices, a reveal every 60–90s, proof-object cliffhanger —
// with our improvements (hook in 3s, burned captions).
//
// HONEST LIMITS, stated in code so the UI cannot overclaim:
// - Zreela's live render today is image-motion (camera moves over
//   generated stills). That is the FREE route and it does not look
//   like true generated motion.
// - True-motion engines (Wan / Seedance class image-to-video) are
//   costed here but NOT connected: no provider key, no budget, and
//   the owner has no Visa/Mastercard on file. This planner banks the
//   full production pack (bible, shot list, captions, cost ledger)
//   so a film can start the day funding lands — it never fakes a
//   render, a queue, or a price.

export type LongformEngineId = 'free-image-motion' | 'wan-turbo' | 'seedance-fast' | 'veo-fast';

export interface LongformEngine {
  id: LongformEngineId;
  name: string;
  /** USD per 5 seconds of generated video, list price checked 2026-12-13. */
  usdPer5s: number;
  resolution: string;
  trueMotion: boolean;
  connected: boolean;
  note: string;
}

export const LONGFORM_ENGINES: LongformEngine[] = [
  {
    id: 'free-image-motion',
    name: 'Zreela image-motion (live today)',
    usdPer5s: 0,
    resolution: '1080p stills, camera motion',
    trueMotion: false,
    connected: true,
    note: 'Free route. Generated stills with camera moves, dissolves, native voices and burned captions. Honest label: not true generated motion.',
  },
  {
    id: 'wan-turbo',
    name: 'Wan 2.2 turbo class (image-to-video)',
    usdPer5s: 0.1,
    resolution: '720p',
    trueMotion: true,
    connected: false,
    note: 'Cheapest true-motion route. Not connected yet: needs provider account, key and approved budget.',
  },
  {
    id: 'seedance-fast',
    name: 'Seedance 1.0 Pro Fast class (image-to-video)',
    usdPer5s: 0.245,
    resolution: '1080p',
    trueMotion: true,
    connected: false,
    note: 'Reference-film class quality. Not connected yet: needs provider account, key and approved budget.',
  },
  {
    id: 'veo-fast',
    name: 'Veo 3.1 Fast class (with audio)',
    usdPer5s: 0.5,
    resolution: '720p',
    trueMotion: true,
    connected: false,
    note: 'Premium route, native audio. Not connected yet; hardest on budget.',
  },
];

/** Planning exchange rate, stated openly wherever naira figures show. */
export const NGN_PER_USD = 1500;

export interface CastMember {
  name: string;
  age: string;
  role: string;
  /** Wardrobe locked per story-day, e.g. "Day 1: blue ankara dress". */
  wardrobe: string;
  /** Native voice id from the voice catalog, locked across Parts. */
  voiceId: string;
}

export interface SceneBeat {
  location: string;
  /** What changes in this scene — the reveal/reversal it carries. */
  beat: string;
  /** Dialogue lines as "Speaker: line". One speaker per shot. */
  dialogue: string[];
}

export interface LongformInput {
  title: string;
  part: number;
  logline: string;
  /** First spoken line — the mystery, inside 3 seconds. */
  hookLine: string;
  /** Physical proof object planted early, paid off as cliffhanger. */
  proofObject: string;
  cast: CastMember[];
  scenes: SceneBeat[];
  engineId: LongformEngineId;
  /** Hard naira cap. Generation stops at the cap, never past it. */
  budgetCapNgn: number;
  /** Max regenerations per shot before the shot is rewritten simpler. */
  retryCap: number;
}

export interface Shot {
  shot: number;
  scene: number;
  location: string;
  speaker: string;
  line: string;
  seconds: number;
  startAt: number;
  framing: string;
  keyframePrompt: string;
}

export interface CaptionCue {
  index: number;
  start: number;
  end: number;
  speaker: string;
  text: string;
}

export interface CostLedger {
  engine: LongformEngine;
  shots: number;
  filmSeconds: number;
  onePassNgn: number;
  realisticNgn: number; // 2x retries
  worstCaseNgn: number; // retry cap on every shot
  budgetCapNgn: number;
  withinBudget: boolean;
  /** Shots affordable inside the cap at realistic retry rate. */
  affordableShots: number;
}

export interface LongformPlan {
  title: string;
  part: number;
  logline: string;
  hookLine: string;
  proofObject: string;
  runtimeSeconds: number;
  spokenWords: number;
  characterBible: Array<CastMember & { referenceSheet: string; continuity: string }>;
  shots: Shot[];
  captions: CaptionCue[];
  cost: CostLedger;
  warnings: string[];
  qaChecklist: string[];
  honestStatus: string;
}

const WORDS_PER_SECOND = 2.2; // unhurried dialogue with pauses
const MIN_SHOT = 4;
const MAX_SHOT = 8;

function lineSeconds(line: string): number {
  const words = line.trim().split(/\s+/).filter(Boolean).length;
  return Math.min(MAX_SHOT, Math.max(MIN_SHOT, Math.ceil(words / WORDS_PER_SECOND) + 1));
}

export function buildLongformPlan(input: LongformInput): LongformPlan {
  const engine = LONGFORM_ENGINES.find((e) => e.id === input.engineId) ?? LONGFORM_ENGINES[0];
  const warnings: string[] = [];

  if (!input.hookLine.trim()) warnings.push('No hook line: the first spoken line must land the mystery inside 3 seconds.');
  if (!input.proofObject.trim()) warnings.push('No proof object: plant a physical object early and pay it off as the cliffhanger.');
  if (input.cast.length === 0) warnings.push('No cast: the character bible must exist before any generation.');
  if (input.scenes.length < 7) warnings.push(`Only ${input.scenes.length} scenes: the format needs 7–9 scenes, one location each.`);
  if (input.scenes.length > 9) warnings.push(`${input.scenes.length} scenes: keep a Part to 7–9 scenes so reveals stay 60–90s apart.`);

  const castNames = new Set(input.cast.map((c) => c.name.trim().toLowerCase()));
  const shots: Shot[] = [];
  const captions: CaptionCue[] = [];
  let clock = 0;
  let spokenWords = 0;

  input.scenes.forEach((scene, si) => {
    if (!scene.beat.trim()) warnings.push(`Scene ${si + 1} (${scene.location}) has no beat: every scene must carry a reveal or reversal.`);
    scene.dialogue.forEach((raw, di) => {
      const split = raw.indexOf(':');
      const speaker = split > 0 ? raw.slice(0, split).trim() : 'Narrator';
      const line = split > 0 ? raw.slice(split + 1).trim() : raw.trim();
      if (!line) return;
      if (speaker === 'Narrator') warnings.push(`Scene ${si + 1} line ${di + 1} has no speaker: dialogue only, no narrator.`);
      else if (castNames.size && !castNames.has(speaker.toLowerCase()))
        warnings.push(`"${speaker}" speaks in scene ${si + 1} but is not in the character bible.`);
      const seconds = lineSeconds(line);
      spokenWords += line.split(/\s+/).filter(Boolean).length;
      const member = input.cast.find((c) => c.name.toLowerCase() === speaker.toLowerCase());
      shots.push({
        shot: shots.length + 1,
        scene: si + 1,
        location: scene.location,
        speaker,
        line,
        seconds,
        startAt: clock,
        framing: di === 0 ? 'Wide establishing, then medium close-up' : 'Shot / reverse-shot, reaction hold after the line',
        keyframePrompt: member
          ? `${member.name}, ${member.age}, ${member.wardrobe}, in ${scene.location}, cinematic warm-teal grade, shallow depth of field, 16:9, same face as character reference sheet`
          : `${speaker} in ${scene.location}, cinematic warm-teal grade, 16:9`,
      });
      captions.push({ index: captions.length + 1, start: clock, end: clock + seconds, speaker, text: line });
      clock += seconds;
    });
  });

  const runtimeSeconds = clock;
  if (runtimeSeconds < 480) warnings.push(`Runtime ${(runtimeSeconds / 60).toFixed(1)} min: below the 8-minute floor. Add scenes or dialogue.`);
  if (runtimeSeconds > 660) warnings.push(`Runtime ${(runtimeSeconds / 60).toFixed(1)} min: above the 11-minute ceiling. Split into the next Part.`);

  const perShotUsd = (s: Shot) => (engine.usdPer5s * s.seconds) / 5;
  const onePassUsd = shots.reduce((sum, s) => sum + perShotUsd(s), 0);
  const retryCap = Math.max(0, Math.min(5, input.retryCap || 0));
  const realisticNgn = Math.round(onePassUsd * 2 * NGN_PER_USD);
  const worstCaseNgn = Math.round(onePassUsd * (1 + retryCap) * NGN_PER_USD);
  const perShotRealisticNgn = shots.length ? realisticNgn / shots.length : 0;
  const cost: CostLedger = {
    engine,
    shots: shots.length,
    filmSeconds: runtimeSeconds,
    onePassNgn: Math.round(onePassUsd * NGN_PER_USD),
    realisticNgn,
    worstCaseNgn,
    budgetCapNgn: input.budgetCapNgn,
    withinBudget: realisticNgn <= input.budgetCapNgn,
    affordableShots: perShotRealisticNgn > 0 ? Math.floor(input.budgetCapNgn / perShotRealisticNgn) : shots.length,
  };
  if (!cost.withinBudget)
    warnings.push(
      `Budget gate: realistic cost ₦${realisticNgn.toLocaleString()} exceeds the ₦${input.budgetCapNgn.toLocaleString()} cap. ` +
        `The cap covers about ${cost.affordableShots} of ${shots.length} shots. Shorten the Part, raise the cap, or use the free route.`,
    );

  return {
    title: input.title,
    part: input.part,
    logline: input.logline,
    hookLine: input.hookLine,
    proofObject: input.proofObject,
    runtimeSeconds,
    spokenWords,
    characterBible: input.cast.map((c) => ({
      ...c,
      referenceSheet: `Generate front / three-quarter / profile reference sheet for ${c.name} before scene work; reuse the same sheet in every Part.`,
      continuity: `Wardrobe locked (${c.wardrobe}); voice locked (${c.voiceId}); check name, age and props against this bible in every scene.`,
    })),
    shots,
    captions,
    cost,
    warnings,
    qaChecklist: [
      'Faces match the character reference sheet in every shot',
      'Hands, food and props do not appear or vanish between cuts',
      'Readable text (signs, documents) is correct or kept out of focus',
      'Names, dates and amounts match the continuity sheet',
      'Wardrobe matches the story-day lock in the bible',
      'No pre-line breaths; dialogue levelled; music under dialogue',
      'Burned two-line captions on every line; hook caption in first 3 seconds',
      'Proof object visible early, paid off on the cliffhanger frame',
      'End card promises the Part 2 date',
    ],
    honestStatus: engine.connected
      ? 'Free route is live today: image-motion with native voices and burned captions. It is labelled honestly and never sold as true generated motion.'
      : `${engine.name} is costed but not connected: no provider key or approved budget yet. This pack banks bible, shots, captions and cost so production can start the day funding lands. Nothing is queued or charged.`,
  };
}

function srtTime(seconds: number): string {
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  const s = Math.floor(seconds % 60);
  const ms = Math.round((seconds - Math.floor(seconds)) * 1000);
  const pad = (n: number, w = 2) => String(n).padStart(w, '0');
  return `${pad(h)}:${pad(m)}:${pad(s)},${pad(ms, 3)}`;
}

/** Exact captions from the script — we own the text, so timing is word-true. */
export function captionsToSrt(cues: CaptionCue[]): string {
  return cues
    .map((c) => `${c.index}\n${srtTime(c.start)} --> ${srtTime(c.end)}\n${c.text}\n`)
    .join('\n');
}
