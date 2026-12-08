-- Zreela — Story projects row-level security
-- Migration: 20261208000000_story_projects_rls.sql
--
-- Run AFTER 20261204000000_story_studio.sql (which creates the table).
--
-- The story store (src/lib/story/store.ts) already scopes every query
-- to the caller's organisation in code; these policies enforce the
-- same rule at the database, so no client — including one using the
-- public anon key directly — can read or write another organisation's
-- story projects. The pattern matches the init schema's policies
-- (get_user_org_id() resolves the caller's organisation from their
-- account profile).

alter table public.story_projects enable row level security;

drop policy if exists manage_story_projects on public.story_projects;

create policy manage_story_projects on public.story_projects
  for all
  using (organization_id = get_user_org_id()::text)
  with check (organization_id = get_user_org_id()::text);
