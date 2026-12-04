-- Striloop — Story Studio tables
-- Migration: 20261204000000_story_studio.sql
--
-- STATUS: prepared for the owner to run when the product is provisioned
-- on Supabase. Phase 1 of the story pipeline persists to the local JSON
-- store (src/lib/story/store.ts); running this migration is the first
-- step of swapping that store's backend to Supabase — the store module
-- is the only file that changes when that happens.
--
-- The full story project (scenes, storyboard, voice, render state) is
-- kept in a jsonb payload so the pipeline can evolve without a migration
-- per field; title/status/platform are promoted to columns for listing.

create table if not exists public.story_projects (
  id text primary key,
  organization_id text not null,
  title text not null default '',
  status text not null default 'draft',
  platform text not null default 'youtube',
  aspect_ratio text not null default '16:9',
  data jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists story_projects_org_idx
  on public.story_projects (organization_id, updated_at desc);

-- Generation telemetry for the Story Architect reuses the existing
-- ai_generations table (agent = 'story'), created by the init schema.
