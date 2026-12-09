-- ============================================================
-- Zreela fix: align organizations.plan CHECK with the pricing ladder
-- Project: cwneuwpkjvkcchsgghhf (https://zreela.vercel.app backend)
-- Run in: Supabase Dashboard -> SQL Editor -> New query -> paste ALL -> Run
--
-- Why: the init schema (20260611000000) constrained organizations.plan
-- to the OLD suite ladder ('starter', 'professional', 'agency').
-- On 2026-12-09 the register flow switched to the owner-approved
-- ladder in src/config/pricing.ts ('free', 'starter', 'creator',
-- 'studio', 'agency'), so every registration choosing Free (the
-- form's default), Creator or Studio failed at the organisation
-- insert with Postgres 23514 (violates check constraint
-- "organizations_plan_check") and the register API returned
-- 500 "Account setup failed — please try again", leaving an
-- orphaned auth user behind. Verified live 2026-12-09: plan probes
-- for free/creator/studio returned 23514; starter/agency inserted.
--
-- Existing rows: 12 organisations (11 'starter', 1 'agency',
-- 0 'professional') — all valid under the new constraint, so no
-- data remapping is needed and nothing is updated or deleted here.
-- ============================================================

alter table public.organizations
  drop constraint if exists organizations_plan_check;

alter table public.organizations
  add constraint organizations_plan_check
  check (plan in ('free', 'starter', 'creator', 'studio', 'agency'));

-- Done. Expected result: "Success. No rows returned" (or similar).
-- Afterwards: a fresh signup on each plan must return HTTP 200 from
-- POST /api/auth/register (previously 500 for free/creator/studio).
