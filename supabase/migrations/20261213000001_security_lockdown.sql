-- ============================================================
-- Zreela security lock-down (audit 2026-12-13, findings C1/C2/H1/H2/M6)
-- Run in: Supabase Dashboard -> SQL Editor -> New query -> paste ALL -> Run
--
-- WHAT THIS DOES
-- 1. Direct-database writes by signed-in users are closed. Before this,
--    any Free user could PATCH their own organizations row through the
--    REST API and set plan='agency' (proven live in the audit), move
--    their profile into another organisation, rewrite story_projects
--    (render job / watermark / rendered file), mint API keys beyond
--    the plan cap, and read ai_generations model names.
--    After this: authenticated users can only SELECT their own
--    organisation and user profile rows. Every other table is
--    server-only (service_role, which bypasses RLS by design). The
--    app code shipped with this migration already performs all
--    story / API-key / webhook / ledger access through the service
--    client, scoped to the caller's organisation in code, so the
--    product keeps working; only direct REST access is closed.
-- 2. Defence-in-depth triggers refuse plan/owner/slug changes,
--    profile org/role/email changes, and story_projects writes from
--    any role other than the server roles, even if table grants are
--    ever loosened again.
-- 3. Atomic metering tables + RPCs replace read-modify-write of the
--    shared platform feature_flags document for credits, rate
--    limits, the free-image daily cap, public-API rate/usage, and
--    API-key creation. The app tries these RPCs first and falls back
--    to the legacy document only while this migration is unapplied,
--    so applying it is what switches metering to atomic reservation.
--    Existing counters are seeded from the platform document so no
--    usage history is lost or reset.
-- 4. Storage buckets get size / mime limits. NOTE: story-images
--    stays public-read for now because stored scene/studio images
--    are served by public URL; new uploads use unguessable random
--    paths (app code). Flip it private only together with a
--    signed-URL serving change, or existing images will break.
--
-- This migration deletes no rows and changes no plans. It is
-- idempotent: re-running it is safe.
-- ============================================================

begin;

-- ------------------------------------------------------------
-- 1. Atomic metering tables (server-only)
-- ------------------------------------------------------------
create table if not exists public.zreela_rate_buckets (
  bucket_key text primary key,
  window_start timestamptz not null default now(),
  hit_count integer not null default 0
);

create table if not exists public.zreela_credit_usage (
  organization_id uuid not null,
  period text not null,
  carried jsonb not null default '{"text":0,"images":0,"renders":0}'::jsonb,
  used jsonb not null default '{"text":0,"images":0,"renders":0}'::jsonb,
  updated_at timestamptz not null default now(),
  primary key (organization_id, period)
);

create table if not exists public.zreela_free_image_cap (
  day date primary key,
  used integer not null default 0,
  updated_at timestamptz not null default now()
);

create table if not exists public.zreela_api_usage (
  organization_id uuid not null,
  period text not null,
  total integer not null default 0,
  by_key jsonb not null default '{}'::jsonb,
  by_route jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now(),
  primary key (organization_id, period)
);

-- Seed counters from the legacy platform document (one-time; the
-- on-conflict clauses make re-runs no-ops).
do $$
declare
  v_flags jsonb;
begin
  select ff.flags into v_flags
  from public.feature_flags ff
  join public.organizations o on o.id = ff.organization_id
  where o.slug = 'zreela-platform'
  limit 1;
  if v_flags is null then
    return;
  end if;

  -- Credit usage: { "<orgId>": {period, carried, used} }
  insert into public.zreela_credit_usage (organization_id, period, carried, used)
  select
    key::uuid,
    coalesce(value ->> 'period', to_char(now() at time zone 'utc', 'YYYY-MM')),
    coalesce(value -> 'carried', '{"text":0,"images":0,"renders":0}'::jsonb),
    coalesce(value -> 'used', '{"text":0,"images":0,"renders":0}'::jsonb)
  from jsonb_each(coalesce(v_flags -> 'credit_usage_v1', '{}'::jsonb))
  where key ~ '^[0-9a-fA-F-]{36}$'
  on conflict (organization_id, period) do nothing;

  -- Free-image cap: {date, used}
  if v_flags -> 'free_image_daily_cap_v1' ->> 'date' is not null then
    insert into public.zreela_free_image_cap (day, used)
    values (
      (v_flags -> 'free_image_daily_cap_v1' ->> 'date')::date,
      coalesce((v_flags -> 'free_image_daily_cap_v1' ->> 'used')::integer, 0)
    )
    on conflict (day) do nothing;
  end if;

  -- Public API usage: { "<orgId>": {period, total, byKey, byRoute} }
  insert into public.zreela_api_usage (organization_id, period, total, by_key, by_route)
  select
    key::uuid,
    coalesce(value ->> 'period', to_char(now() at time zone 'utc', 'YYYY-MM')),
    coalesce((value ->> 'total')::integer, 0),
    coalesce(value -> 'byKey', '{}'::jsonb),
    coalesce(value -> 'byRoute', '{}'::jsonb)
  from jsonb_each(coalesce(v_flags -> 'public_api_usage_v1', '{}'::jsonb))
  where key ~ '^[0-9a-fA-F-]{36}$'
  on conflict (organization_id, period) do nothing;
exception when others then
  -- Seeding is best-effort; never block the lock-down on legacy shapes.
  raise notice 'zreela metering seed skipped: %', sqlerrm;
end $$;

-- ------------------------------------------------------------
-- 2. Atomic RPCs (service_role only)
-- ------------------------------------------------------------

-- Merge one key into the platform flags document under a row lock,
-- so concurrent writers can no longer clobber each other's keys
-- (including the encrypted provider keys sharing the document).
create or replace function public.zreela_platform_flags_set(
  p_org uuid, p_key text, p_value jsonb
) returns void
language plpgsql security definer set search_path = public as $$
begin
  insert into public.feature_flags (organization_id, flags)
  values (p_org, jsonb_build_object(p_key, p_value))
  on conflict (organization_id) do update
    set flags = public.feature_flags.flags || jsonb_build_object(p_key, p_value),
        updated_at = now();
end $$;

create or replace function public.zreela_rate_hit(
  p_key text, p_limit integer, p_window_seconds integer
) returns table (allowed boolean, hit_count integer, retry_after_seconds integer, window_start timestamptz)
language plpgsql security definer set search_path = public as $$
declare
  v_row public.zreela_rate_buckets%rowtype;
begin
  insert into public.zreela_rate_buckets (bucket_key, window_start, hit_count)
  values (p_key, now(), 1)
  on conflict (bucket_key) do update set
    window_start = case
      when public.zreela_rate_buckets.window_start <= now() - make_interval(secs => p_window_seconds)
      then now() else public.zreela_rate_buckets.window_start end,
    hit_count = case
      when public.zreela_rate_buckets.window_start <= now() - make_interval(secs => p_window_seconds)
      then 1 else public.zreela_rate_buckets.hit_count + 1 end
  returning * into v_row;
  return query select
    v_row.hit_count <= p_limit,
    v_row.hit_count,
    greatest(1, ceil(extract(epoch from
      (v_row.window_start + make_interval(secs => p_window_seconds) - now())))::integer),
    v_row.window_start;
end $$;

-- Reserve credits before work: increments usage only if the whole
-- cost fits inside allowance + carried rollover. Row lock makes
-- concurrent reservations serialise; refund on failure.
create or replace function public.zreela_credit_reserve(
  p_org uuid, p_period text, p_allowance jsonb, p_carried jsonb, p_cost jsonb,
  p_initial_used jsonb default '{"text":0,"images":0,"renders":0}'::jsonb
) returns table (sufficient boolean, used jsonb, carried jsonb)
language plpgsql security definer set search_path = public as $$
declare
  v_row public.zreela_credit_usage%rowtype;
  v_pool text;
  v_ok boolean := true;
begin
  insert into public.zreela_credit_usage (organization_id, period, carried, used)
  values (p_org, p_period, coalesce(p_carried, '{"text":0,"images":0,"renders":0}'::jsonb),
          coalesce(p_initial_used, '{"text":0,"images":0,"renders":0}'::jsonb))
  on conflict (organization_id, period) do nothing;

  select * into v_row from public.zreela_credit_usage
  where organization_id = p_org and period = p_period
  for update;

  foreach v_pool in array array['text','images','renders'] loop
    if coalesce((v_row.used ->> v_pool)::bigint, 0)
       + coalesce((p_cost ->> v_pool)::bigint, 0)
       > coalesce((p_allowance ->> v_pool)::bigint, 0)
         + coalesce((v_row.carried ->> v_pool)::bigint, 0) then
      v_ok := false;
    end if;
  end loop;

  if v_ok then
    update public.zreela_credit_usage set
      used = jsonb_build_object(
        'text',    coalesce((used ->> 'text')::bigint, 0)    + coalesce((p_cost ->> 'text')::bigint, 0),
        'images',  coalesce((used ->> 'images')::bigint, 0)  + coalesce((p_cost ->> 'images')::bigint, 0),
        'renders', coalesce((used ->> 'renders')::bigint, 0) + coalesce((p_cost ->> 'renders')::bigint, 0)),
      updated_at = now()
    where organization_id = p_org and period = p_period
    returning * into v_row;
  end if;

  return query select v_ok, v_row.used, v_row.carried;
end $$;

create or replace function public.zreela_credit_refund(
  p_org uuid, p_period text, p_cost jsonb
) returns table (used jsonb, carried jsonb)
language plpgsql security definer set search_path = public as $$
declare
  v_row public.zreela_credit_usage%rowtype;
begin
  update public.zreela_credit_usage set
    used = jsonb_build_object(
      'text',    greatest(0, coalesce((used ->> 'text')::bigint, 0)    - coalesce((p_cost ->> 'text')::bigint, 0)),
      'images',  greatest(0, coalesce((used ->> 'images')::bigint, 0)  - coalesce((p_cost ->> 'images')::bigint, 0)),
      'renders', greatest(0, coalesce((used ->> 'renders')::bigint, 0) - coalesce((p_cost ->> 'renders')::bigint, 0))),
    updated_at = now()
  where organization_id = p_org and period = p_period
  returning * into v_row;
  if not found then
    return query select '{"text":0,"images":0,"renders":0}'::jsonb,
                        '{"text":0,"images":0,"renders":0}'::jsonb;
  else
    return query select v_row.used, v_row.carried;
  end if;
end $$;

create or replace function public.zreela_credit_status(
  p_org uuid, p_period text
) returns table (used jsonb, carried jsonb)
language sql security definer set search_path = public as $$
  select used, carried from public.zreela_credit_usage
  where organization_id = p_org and period = p_period;
$$;

-- Free-image daily cap: reserve before generation, release on failure.
create or replace function public.zreela_free_cap_reserve(
  p_day date, p_count integer, p_cap integer
) returns boolean
language plpgsql security definer set search_path = public as $$
begin
  insert into public.zreela_free_image_cap (day, used) values (p_day, 0)
  on conflict (day) do nothing;
  update public.zreela_free_image_cap
  set used = used + p_count, updated_at = now()
  where day = p_day and used + p_count <= p_cap;
  return found;
end $$;

create or replace function public.zreela_free_cap_release(
  p_day date, p_count integer
) returns void
language sql security definer set search_path = public as $$
  update public.zreela_free_image_cap
  set used = greatest(0, used - p_count), updated_at = now()
  where day = p_day;
$$;

create or replace function public.zreela_free_cap_used(p_day date)
returns integer
language sql security definer set search_path = public as $$
  select coalesce((select used from public.zreela_free_image_cap where day = p_day), 0);
$$;

-- Public API: per-key minute rate + per-workspace monthly quota in
-- one transaction. Usage is counted only for allowed requests.
create or replace function public.zreela_api_hit(
  p_key_id text, p_org uuid, p_period text, p_route text,
  p_rpm integer, p_monthly integer
) returns table (allowed boolean, reason text, rate_count integer,
                 window_start timestamptz, month_total integer)
language plpgsql security definer set search_path = public as $$
declare
  v_bucket public.zreela_rate_buckets%rowtype;
  v_usage public.zreela_api_usage%rowtype;
begin
  insert into public.zreela_rate_buckets (bucket_key, window_start, hit_count)
  values ('apikey:' || p_key_id, now(), 1)
  on conflict (bucket_key) do update set
    window_start = case
      when public.zreela_rate_buckets.window_start <= now() - interval '60 seconds'
      then now() else public.zreela_rate_buckets.window_start end,
    hit_count = case
      when public.zreela_rate_buckets.window_start <= now() - interval '60 seconds'
      then 1 else public.zreela_rate_buckets.hit_count + 1 end
  returning * into v_bucket;

  if v_bucket.hit_count > p_rpm then
    return query select false, 'rate'::text, v_bucket.hit_count, v_bucket.window_start, 0;
    return;
  end if;

  insert into public.zreela_api_usage (organization_id, period)
  values (p_org, p_period)
  on conflict (organization_id, period) do nothing;

  select * into v_usage from public.zreela_api_usage
  where organization_id = p_org and period = p_period
  for update;

  if v_usage.total >= p_monthly then
    return query select false, 'quota'::text, v_bucket.hit_count,
                        v_bucket.window_start, v_usage.total;
    return;
  end if;

  update public.zreela_api_usage set
    total = total + 1,
    by_key = by_key || jsonb_build_object(
      p_key_id, coalesce((by_key ->> p_key_id)::integer, 0) + 1),
    by_route = by_route || jsonb_build_object(
      p_route, coalesce((by_route ->> p_route)::integer, 0) + 1),
    updated_at = now()
  where organization_id = p_org and period = p_period
  returning * into v_usage;

  return query select true, ''::text, v_bucket.hit_count,
                      v_bucket.window_start, v_usage.total;
end $$;

-- API-key creation with the per-plan cap enforced under a lock on
-- the organisation row (no count-then-insert race). Returns no row
-- when the workspace is already at its cap.
create or replace function public.zreela_create_api_key(
  p_org uuid, p_name text, p_hashed_key text, p_key_prefix text,
  p_scopes jsonb, p_max_keys integer
) returns table (id uuid, name text, key_prefix text,
                 last_used_at timestamptz, scopes jsonb, created_at timestamptz)
language plpgsql security definer set search_path = public as $$
declare
  v_count integer;
begin
  perform 1 from public.organizations where organizations.id = p_org for update;
  select count(*) into v_count from public.api_keys
  where api_keys.organization_id = p_org;
  if v_count >= p_max_keys then
    return;
  end if;
  return query
    insert into public.api_keys (organization_id, name, hashed_key, key_prefix, scopes)
    values (p_org, p_name, p_hashed_key, p_key_prefix, coalesce(p_scopes, '[]'::jsonb))
    returning api_keys.id, api_keys.name, api_keys.key_prefix,
              api_keys.last_used_at, api_keys.scopes, api_keys.created_at;
end $$;

-- RPCs are server-only.
do $$
declare
  v_fn text;
begin
  foreach v_fn in array array[
    'zreela_platform_flags_set(uuid,text,jsonb)',
    'zreela_rate_hit(text,integer,integer)',
    'zreela_credit_reserve(uuid,text,jsonb,jsonb,jsonb,jsonb)',
    'zreela_credit_refund(uuid,text,jsonb)',
    'zreela_credit_status(uuid,text)',
    'zreela_free_cap_reserve(date,integer,integer)',
    'zreela_free_cap_release(date,integer)',
    'zreela_free_cap_used(date)',
    'zreela_api_hit(text,uuid,text,text,integer,integer)',
    'zreela_create_api_key(uuid,text,text,text,jsonb,integer)'
  ] loop
    execute format('revoke all on function public.%s from public, anon, authenticated', v_fn);
    execute format('grant execute on function public.%s to service_role', v_fn);
  end loop;
end $$;

-- ------------------------------------------------------------
-- 3. RLS + grants lock-down
-- ------------------------------------------------------------
-- Enable RLS everywhere, drop every existing public-schema policy,
-- then add back only the two read-own policies the app needs.
do $$
declare
  r record;
begin
  for r in select tablename from pg_tables where schemaname = 'public' loop
    execute format('alter table public.%I enable row level security', r.tablename);
  end loop;
  for r in select tablename, policyname from pg_policies where schemaname = 'public' loop
    execute format('drop policy if exists %I on public.%I', r.policyname, r.tablename);
  end loop;
end $$;

revoke all on all tables in schema public from public, anon, authenticated;
revoke all on all sequences in schema public from public, anon, authenticated;
alter default privileges in schema public
  revoke all on tables from public, anon, authenticated;
alter default privileges in schema public
  revoke all on sequences from public, anon, authenticated;

grant all on all tables in schema public to service_role;
grant all on all sequences in schema public to service_role;
alter default privileges in schema public grant all on tables to service_role;
alter default privileges in schema public grant all on sequences to service_role;

-- The only direct reads a signed-in user keeps: their own
-- organisation row and user profiles in their organisation.
-- No INSERT / UPDATE / DELETE policy exists for authenticated on
-- any table, so direct REST writes are refused everywhere.
grant select on public.organizations to authenticated;
grant select on public.users to authenticated;

create policy select_own_organization on public.organizations
  for select to authenticated
  using (id = public.get_user_org_id());

create policy select_own_profile on public.users
  for select to authenticated
  using (id = auth.uid() or organization_id = public.get_user_org_id());

revoke all on function public.get_user_org_id() from public, anon;
grant execute on function public.get_user_org_id() to authenticated, service_role;

-- ------------------------------------------------------------
-- 4. Defence-in-depth write guards
-- ------------------------------------------------------------
create or replace function public.zreela_guard_organization()
returns trigger language plpgsql set search_path = public as $$
begin
  if current_user in ('service_role', 'postgres', 'supabase_admin', 'supabase_auth_admin') then
    return new;
  end if;
  if new.plan is distinct from old.plan
     or new.owner_id is distinct from old.owner_id
     or new.slug is distinct from old.slug
     or new.id is distinct from old.id then
    raise exception 'organisation plan/owner/slug are server-managed';
  end if;
  return new;
end $$;

create or replace function public.zreela_guard_user_profile()
returns trigger language plpgsql set search_path = public as $$
begin
  if current_user in ('service_role', 'postgres', 'supabase_admin', 'supabase_auth_admin') then
    return new;
  end if;
  if tg_op = 'INSERT' then
    raise exception 'user profiles are server-managed';
  end if;
  if new.organization_id is distinct from old.organization_id
     or new.role is distinct from old.role
     or new.email is distinct from old.email
     or new.id is distinct from old.id then
    raise exception 'profile organisation/role/email are server-managed';
  end if;
  return new;
end $$;

create or replace function public.zreela_guard_story_projects()
returns trigger language plpgsql set search_path = public as $$
begin
  if current_user in ('service_role', 'postgres', 'supabase_admin', 'supabase_auth_admin') then
    if tg_op = 'DELETE' then return old; end if;
    return new;
  end if;
  raise exception 'story projects are server-managed';
end $$;

drop trigger if exists zreela_guard_organization_trg on public.organizations;
create trigger zreela_guard_organization_trg
  before update on public.organizations
  for each row execute function public.zreela_guard_organization();

drop trigger if exists zreela_guard_user_profile_trg on public.users;
create trigger zreela_guard_user_profile_trg
  before insert or update on public.users
  for each row execute function public.zreela_guard_user_profile();

drop trigger if exists zreela_guard_story_projects_trg on public.story_projects;
create trigger zreela_guard_story_projects_trg
  before insert or update or delete on public.story_projects
  for each row execute function public.zreela_guard_story_projects();

-- ------------------------------------------------------------
-- 5. Storage bucket limits (no visibility change — see header)
-- ------------------------------------------------------------
update storage.buckets
set file_size_limit = 15728640,
    allowed_mime_types = array['image/jpeg', 'image/png', 'image/webp']
where id = 'story-images';

update storage.buckets
set file_size_limit = 524288000,
    allowed_mime_types = array['video/mp4']
where id = 'renders';

commit;

-- ============================================================
-- Verify after running (expect: only the two select policies,
-- and no write grants for authenticated):
--   select tablename, policyname, cmd from pg_policies
--   where schemaname = 'public';
--   select table_name, privilege_type from information_schema.role_table_grants
--   where table_schema = 'public' and grantee in ('anon', 'authenticated');
-- Then, signed in as a Free user, a direct REST PATCH of
-- organizations.plan must fail (403/404), while the app's story,
-- image, render, developer-key and credit flows keep working.
-- ============================================================
