-- ============================================================
-- Zreela: restore standard Supabase table privileges
-- Project: cwneuwpkjvkcchsgghhf (https://zreela.vercel.app backend)
--
-- This migration captures, unchanged, the grants fix that was run
-- directly in the SQL Editor on 2026-12-09 (security sweep finding
-- N6: the fix previously existed in no migration). It is idempotent
-- — re-running it changes nothing — and is recorded here so a fresh
-- project built from these migrations does not repeat the outage.
--
-- Why: the migration tables were created without the standard table
-- privileges for the anon/authenticated/service_role roles, so every
-- read/write failed with Postgres 42501 "permission denied for table ..."
-- before RLS was even reached. Result at the time: POST
-- /api/auth/register returned 500 "Account setup failed" and
-- signed-in users got 403 "Your account setup is incomplete" on all
-- /api/story routes.
--
-- This changes privileges ONLY. It does not create, alter or drop
-- any table, does not touch any RLS policy, and deletes nothing.
-- Row-level security stays enabled and remains the row-access gate.
-- ============================================================

-- 1. Schema access (normally already present; harmless to re-assert)
grant usage on schema public to anon, authenticated, service_role;

-- 2. Signed-in users: full DML on all public tables.
--    The existing org-scoped RLS policies still decide WHICH rows
--    each user can see or change; this grant only lifts the
--    table-level 42501 block that fires before RLS.
grant select, insert, update, delete on all tables in schema public to authenticated;

-- 3. Service role: used by the app's server-side account setup
--    (organisation + profile creation during registration).
--    Bypasses RLS by design, exactly as Supabase intends.
grant all privileges on all tables in schema public to service_role;

-- 4. Anonymous role: SELECT on feature_flags only (the app reads
--    flags before sign-in; the org-scoped policy still returns no
--    rows to anonymous callers). No other table is opened to anon.
grant select on table public.feature_flags to anon;

-- 5. Sequences (present and future-proofing)
grant usage, select on all sequences in schema public to authenticated, service_role;

-- 6. Future tables created in this editor inherit the same grants
alter default privileges in schema public
  grant select, insert, update, delete on tables to authenticated;
alter default privileges in schema public
  grant all on tables to service_role;
alter default privileges in schema public
  grant usage, select on sequences to authenticated, service_role;
