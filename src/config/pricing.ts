// ============================================================================
// PRICING & CREDIT CONFIG — OWNER-APPROVED LADDER (approved 2026-12-08)
// Location: src/config/pricing.ts
//
// This is the ONLY file where plan names, prices and credit allowances live.
// The ladder below was set by the owner on 2026-12-08 from the market
// comparison in ~/workspace/story-product/zreela-pricing-comparison-2026-12-08.md
// (StoryBee, StoryShort, Faceless.video, Revid, Fliki, InVideo — checked
// 2026-12-08). Annual billing is 10 × the monthly price on every paid plan
// (twelve months for the price of ten).
//
// How the money maps to making: one finished story video of ~30 seconds
// costs ≈ 15 credits (script, storyboard images, AI voice, motion, export).
// The unified `creditsPerMonth` figure is the headline allowance a plan is
// sold on; the three enforcement pools under `credits` are how the app
// meters that same allowance while you work (text = scripts & translation,
// images = storyboard pictures, renders = finished videos — 1 render credit
// ≈ 1 finished video, ~6 storyboard images per video). Credits on paid
// plans roll over for one extra month.
// ============================================================================

export type PlanId = 'free' | 'starter' | 'creator' | 'studio' | 'agency';

export interface CreditPools {
  /** Text/script credits — metered in large units (LLM tokens & script ops). */
  text: number;
  /** Image credits — 1 credit = 1 generated storyboard/studio image. */
  images: number;
  /** Render credits — 1 credit = 1 finished-video render (the video-equivalent pool). */
  renders: number;
}

export interface PlanTier {
  id: PlanId;
  name: string;
  /** Monthly price in NGN (owner-approved 2026-12-08). */
  priceNgnMonthly: number;
  /** Annual price in NGN — 10 × monthly on paid plans; 0 on Free. */
  priceNgnAnnual: number;
  /** Headline monthly allowance in unified credits (≈15 credits per 30s story video). */
  creditsPerMonth: number;
  /** Approximate finished story videos the monthly allowance covers. */
  approxVideosPerMonth: number;
  blurb: string;
  credits: CreditPools;
  /** Feature gates enforced by src/lib/credits/credits.ts */
  features: {
    storyArchitect: boolean; // full script + scene breakdown generation
    storyboardImages: boolean; // per-scene image generation
    voiceStudio: boolean;
    // No cloning backend yet (the Voice Cloning page says "coming soon"),
    // so this is false on every plan — never sell it as included until it ships.
    voiceCloning: boolean;
    renders: boolean; // finished-video rendering/export
    translation: boolean;
    nicheLibrary: boolean; // curated niche + hook-formula library
    noWatermark: boolean; // generated images/videos carry no Zreela watermark
  };
}

export const PLANS: PlanTier[] = [
  {
    id: 'free',
    name: 'Free',
    priceNgnMonthly: 0,
    priceNgnAnnual: 0,
    creditsPerMonth: 30,
    approxVideosPerMonth: 2,
    blurb: 'The full story pipeline on a taste-sized allowance — your first story videos with the Zreela watermark, in 720p, for personal use.',
    credits: { text: 100000, images: 12, renders: 2 },
    features: {
      storyArchitect: true,
      storyboardImages: true,
      voiceStudio: true,
      voiceCloning: false,
      renders: true,
      translation: false,
      nicheLibrary: true,
      noWatermark: false,
    },
  },
  {
    id: 'starter',
    name: 'Starter',
    priceNgnMonthly: 7500,
    priceNgnAnnual: 75000,
    creditsPerMonth: 300,
    approxVideosPerMonth: 20,
    blurb: 'For a new faceless channel — no watermark, commercial rights and 1080p exports, on an allowance built for steady posting.',
    credits: { text: 2000000, images: 120, renders: 20 },
    features: {
      storyArchitect: true,
      storyboardImages: true,
      voiceStudio: true,
      voiceCloning: false,
      renders: true,
      translation: true,
      nicheLibrary: true,
      noWatermark: true,
    },
  },
  {
    id: 'creator',
    name: 'Creator',
    priceNgnMonthly: 15000,
    priceNgnAnnual: 150000,
    creditsPerMonth: 800,
    approxVideosPerMonth: 50,
    blurb: 'The sweet spot for publishing daily — premium voices and priority rendering on a generous monthly allowance.',
    credits: { text: 4200000, images: 300, renders: 50 },
    features: {
      storyArchitect: true,
      storyboardImages: true,
      voiceStudio: true,
      voiceCloning: false,
      renders: true,
      translation: true,
      nicheLibrary: true,
      noWatermark: true,
    },
  },
  {
    id: 'studio',
    name: 'Studio',
    priceNgnMonthly: 29000,
    priceNgnAnnual: 290000,
    creditsPerMonth: 2000,
    approxVideosPerMonth: 130,
    blurb: 'For channels posting daily across several niches — every voice, the fastest queue and room for longer stories.',
    credits: { text: 8400000, images: 800, renders: 130 },
    features: {
      storyArchitect: true,
      storyboardImages: true,
      voiceStudio: true,
      voiceCloning: false,
      renders: true,
      translation: true,
      nicheLibrary: true,
      noWatermark: true,
    },
  },
  {
    id: 'agency',
    name: 'Agency',
    priceNgnMonthly: 69000,
    priceNgnAnnual: 690000,
    creditsPerMonth: 6000,
    approxVideosPerMonth: 400,
    blurb: 'For producers running client channels — the largest allowance, multiple workspaces and team seats, with priority support.',
    credits: { text: 19000000, images: 2400, renders: 400 },
    features: {
      storyArchitect: true,
      storyboardImages: true,
      voiceStudio: true,
      voiceCloning: false,
      renders: true,
      translation: true,
      nicheLibrary: true,
      noWatermark: true,
    },
  },
];

export const getPlan = (id: PlanId): PlanTier => PLANS.find((p) => p.id === id) ?? PLANS[0];

/**
 * What each metered action costs against the enforcement pools. Modelled on
 * the reference rate-card structure (PRD §8): scripts in the low thousands
 * of text credits, translation a flat text fee, images and renders counted
 * per piece.
 */
export const CREDIT_COSTS = {
  /** One Story Architect script generation (charged on top of raw tokens). */
  storyScript: 2000,
  /** One script translation. */
  translation: 500,
  /** One storyboard/studio image. */
  image: 1,
  /** One finished-video render/export. */
  render: 1,
  /** One voiceover synthesis (up to 1,200 characters), text pool. */
  voice: 300,
} as const;

export const formatNgn = (n: number): string =>
  n === 0 ? '₦0' : `₦${n.toLocaleString('en-NG')}`;
