// ============================================================================
// PRICING & CREDIT CONFIG — *** PLACEHOLDER — OWNER TO CONFIRM ***
// Location: src/config/pricing.ts
//
// This is the ONLY file where plan names, prices and credit allowances live.
// Every figure here is a placeholder modelled on the ladder in PRD §8
// (~/workspace/story-product/prd-v1.md). NOTHING in this file has been
// approved for public use. The owner sets the final numbers before any
// deployment. Do not copy these figures into social posts or announcements.
// ============================================================================

export type PlanId = 'free' | 'starter' | 'creator' | 'studio' | 'pro' | 'agency';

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
  /** Monthly price in NGN. PLACEHOLDER — see file header. */
  priceNgnMonthly: number;
  blurb: string;
  credits: CreditPools;
  /** Feature gates enforced by src/lib/credits/credits.ts */
  features: {
    storyArchitect: boolean; // full script + scene breakdown generation
    storyboardImages: boolean; // per-scene image generation
    voiceStudio: boolean;
    voiceCloning: boolean;
    renders: boolean; // finished-video rendering/export
    translation: boolean;
    nicheLibrary: boolean; // curated niche + hook-formula library
  };
}

export const PLANS: PlanTier[] = [
  {
    id: 'free',
    name: 'Free',
    priceNgnMonthly: 0,
    blurb: 'Browse the studio, explore niches and plan with a small text allowance. No generation.',
    credits: { text: 5000, images: 0, renders: 0 },
    features: {
      storyArchitect: false,
      storyboardImages: false,
      voiceStudio: false,
      voiceCloning: false,
      renders: false,
      translation: false,
      nicheLibrary: true,
    },
  },
  {
    id: 'starter',
    name: 'Starter',
    priceNgnMonthly: 10000, // PLACEHOLDER
    blurb: 'Research and planning tier — niche library, script translation and a full text allowance. Generation stays locked.',
    credits: { text: 2000000, images: 0, renders: 0 },
    features: {
      storyArchitect: false,
      storyboardImages: false,
      voiceStudio: false,
      voiceCloning: false,
      renders: false,
      translation: true,
      nicheLibrary: true,
    },
  },
  {
    id: 'creator',
    name: 'Creator',
    priceNgnMonthly: 24800, // PLACEHOLDER
    blurb: 'The full story pipeline for one channel — scripts, storyboards, voice and finished renders.',
    credits: { text: 4200000, images: 50, renders: 8 },
    features: {
      storyArchitect: true,
      storyboardImages: true,
      voiceStudio: true,
      voiceCloning: true,
      renders: true,
      translation: true,
      nicheLibrary: true,
    },
  },
  {
    id: 'studio',
    name: 'Studio',
    priceNgnMonthly: 40500, // PLACEHOLDER
    blurb: 'More images and renders for creators publishing every week.',
    credits: { text: 6300000, images: 100, renders: 20 },
    features: {
      storyArchitect: true,
      storyboardImages: true,
      voiceStudio: true,
      voiceCloning: true,
      renders: true,
      translation: true,
      nicheLibrary: true,
    },
  },
  {
    id: 'pro',
    name: 'Creator Pro',
    priceNgnMonthly: 80500, // PLACEHOLDER
    blurb: 'For full-time channels and small teams running several series at once.',
    credits: { text: 9000000, images: 200, renders: 40 },
    features: {
      storyArchitect: true,
      storyboardImages: true,
      voiceStudio: true,
      voiceCloning: true,
      renders: true,
      translation: true,
      nicheLibrary: true,
    },
  },
  {
    id: 'agency',
    name: 'Agency',
    priceNgnMonthly: 300500, // PLACEHOLDER
    blurb: 'The largest pools for media agencies producing stories for many clients.',
    credits: { text: 19000000, images: 500, renders: 60 },
    features: {
      storyArchitect: true,
      storyboardImages: true,
      voiceStudio: true,
      voiceCloning: true,
      renders: true,
      translation: true,
      nicheLibrary: true,
    },
  },
];

export const getPlan = (id: PlanId): PlanTier => PLANS.find((p) => p.id === id) ?? PLANS[0];

/**
 * What each metered action costs. Modelled on the reference rate-card
 * structure (PRD §8): scripts in the low thousands of text credits,
 * translation a flat text fee, images and renders counted per piece.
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
} as const;

export const formatNgn = (n: number): string =>
  n === 0 ? '₦0' : `₦${n.toLocaleString('en-NG')}`;
