// Zreela public developer API — shared constants & pure helpers.
// Location: src/lib/api/public-core.ts
//
// No server-only imports here: the dashboard key manager, the public
// /developers docs page, the /api/v1 routes and the unit tests all read
// the same scopes, plan limits and output shaping from this file, so
// what the docs promise is what the server enforces.
//
// Owner approval 2026-12-13: the developer API is public. Provider
// names, internal keys and routing details stay Super-Admin-only, so
// everything a key holder can see is shaped here first (see
// publicStory) and errors are plain and neutral.

import type { PlanId } from '@/config/pricing';

// ---------------------------------------------------------------------
// Scopes
// ---------------------------------------------------------------------

export const API_SCOPES = [
  'stories:read',
  'stories:write',
  'images:generate',
  'voice:generate',
  'renders:write',
  'translations:write',
  'credits:read',
] as const;

export type ApiScope = (typeof API_SCOPES)[number];

export const SCOPE_DESCRIPTIONS: Record<ApiScope, string> = {
  'stories:read': 'List and read stories, scenes and render status',
  'stories:write': 'Create stories, edit them and build storyboards',
  'images:generate': 'Generate standalone images',
  'voice:generate': 'List voices and generate voiceover audio',
  'renders:write': 'Queue video renders and download exports',
  'translations:write': 'Translate scripts',
  'credits:read': 'Read credit balance and API usage',
};

export function isApiScope(value: unknown): value is ApiScope {
  return typeof value === 'string' && (API_SCOPES as readonly string[]).includes(value);
}

/** Keep only known scopes, de-duplicated. Empty input means "all scopes". */
export function normaliseScopes(input: unknown): ApiScope[] {
  if (!Array.isArray(input) || input.length === 0) return [...API_SCOPES];
  const scopes = [...new Set(input.filter(isApiScope))];
  return scopes.length > 0 ? scopes : [...API_SCOPES];
}

export function hasScope(granted: unknown, required: ApiScope): boolean {
  return Array.isArray(granted) && granted.includes(required);
}

// ---------------------------------------------------------------------
// Keys
// ---------------------------------------------------------------------

export const KEY_PREFIX = 'zr_live_';

/** zr_live_ + 48 hex chars. Legacy bv_live_ keys keep working. */
export function looksLikeApiKey(value: string | null | undefined): boolean {
  return typeof value === 'string' && /^(zr|bv)_live_[0-9a-f]{32,}$/.test(value.trim());
}

export function keyDisplayPrefix(rawKey: string): string {
  return rawKey.slice(0, KEY_PREFIX.length + 4);
}

// ---------------------------------------------------------------------
// Plan gates for the API itself (on top of the credit pools in
// src/config/pricing.ts, which meter the generation work).
// ---------------------------------------------------------------------

export interface ApiPlanLimits {
  /** Requests per minute, per API key. */
  requestsPerMinute: number;
  /** Requests per calendar month, per workspace. */
  requestsPerMonth: number;
  /** Active API keys per workspace. */
  maxKeys: number;
}

export const API_PLAN_LIMITS: Record<PlanId, ApiPlanLimits> = {
  free: { requestsPerMinute: 30, requestsPerMonth: 1_000, maxKeys: 2 },
  starter: { requestsPerMinute: 120, requestsPerMonth: 10_000, maxKeys: 5 },
  creator: { requestsPerMinute: 300, requestsPerMonth: 30_000, maxKeys: 10 },
  studio: { requestsPerMinute: 600, requestsPerMonth: 100_000, maxKeys: 20 },
  agency: { requestsPerMinute: 1_200, requestsPerMonth: 300_000, maxKeys: 50 },
};

export function apiLimitsForPlan(planId: string): ApiPlanLimits {
  return API_PLAN_LIMITS[planId as PlanId] ?? API_PLAN_LIMITS.free;
}

// ---------------------------------------------------------------------
// Public story shape — internals never leave through the API:
// no organisation id, no image source, no storage reference, no
// render-worker error detail.
// ---------------------------------------------------------------------

interface StoryLike {
  id: string;
  title: string;
  idea: string;
  niche: string;
  platform: string;
  aspectRatio: string;
  status: string;
  hook: string;
  logline: string;
  scenes: Array<object>;
  characters?: unknown;
  music: string;
  cta: string;
  editingDirections: string;
  voiceId: string | null;
  renderJob?: {
    state: string;
    requestedAt: string;
    startedAt?: string;
    finishedAt?: string;
  } | null;
  renderedFile?: string | null;
  created_at: string;
  updated_at: string;
}

export function publicStory(story: StoryLike) {
  return {
    id: story.id,
    title: story.title,
    idea: story.idea,
    niche: story.niche,
    platform: story.platform,
    aspectRatio: story.aspectRatio,
    status: story.status,
    hook: story.hook,
    logline: story.logline,
    scenes: (story.scenes ?? []).map((scene) => {
      const { imageSource, ...rest } = scene as Record<string, unknown>;
      void imageSource;
      return rest;
    }),
    ...(story.characters ? { characters: story.characters } : {}),
    music: story.music,
    cta: story.cta,
    editingDirections: story.editingDirections,
    voiceId: story.voiceId,
    render: story.renderJob
      ? {
          state: story.renderJob.state,
          requestedAt: story.renderJob.requestedAt,
          startedAt: story.renderJob.startedAt ?? null,
          finishedAt: story.renderJob.finishedAt ?? null,
        }
      : null,
    hasVideo: Boolean(story.renderedFile),
    created_at: story.created_at,
    updated_at: story.updated_at,
  };
}

/** Seconds until the next UTC calendar month (monthly quota reset). */
export function secondsToNextMonth(now = new Date()): number {
  const next = Date.UTC(now.getUTCFullYear(), now.getUTCMonth() + 1, 1);
  return Math.max(1, Math.ceil((next - now.getTime()) / 1000));
}
