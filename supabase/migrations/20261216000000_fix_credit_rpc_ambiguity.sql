-- ============================================================
-- Zreela fix: atomic credit RPCs errored on every write
-- (found 2026-12-16; symptom since the 2026-12-13 lock-down:
-- story creation / translation HTTP 500, then legacy-ledger
-- fallback undercounting balances)
--
-- ROOT CAUSE: zreela_credit_reserve and zreela_credit_refund
-- declare RETURNS TABLE (..., used jsonb, carried jsonb). In
-- PL/pgSQL those output columns are variables, so the bare
-- column reference `used` on the right-hand side of the UPDATE
-- is ambiguous and Postgres raises:
--   ERROR 42702: column reference "used" is ambiguous
-- The read-only zreela_credit_status (language sql) worked,
-- which is why balances read the stale atomic row while every
-- reserve/refund write failed and the app fell back to the
-- legacy platform-document ledger.
--
-- FIX: alias the updated table and qualify every column
-- reference (cu.used), so no name can collide with the OUT
-- variables. Signatures and grants are unchanged.
--
-- RECONCILIATION: while the RPCs were broken, usage was
-- recorded only in the legacy document
-- (feature_flags credit_usage_v1). Raise each atomic row's
-- used counters to at least the legacy values for the same
-- organisation + period, per pool, so no recorded usage is
-- lost when atomic metering takes over again. This only ever
-- increases `used` to match already-recorded usage; it deletes
-- nothing and grants no extra credits.
--
-- Run in: Supabase Dashboard -> SQL Editor -> New query ->
-- paste ALL -> Run. Idempotent: re-running is safe.
-- ============================================================

begin;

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
    update public.zreela_credit_usage as cu set
      used = jsonb_build_object(
        'text',    coalesce((cu.used ->> 'text')::bigint, 0)    + coalesce((p_cost ->> 'text')::bigint, 0),
        'images',  coalesce((cu.used ->> 'images')::bigint, 0)  + coalesce((p_cost ->> 'images')::bigint, 0),
        'renders', coalesce((cu.used ->> 'renders')::bigint, 0) + coalesce((p_cost ->> 'renders')::bigint, 0)),
      updated_at = now()
    where cu.organization_id = p_org and cu.period = p_period
    returning cu.* into v_row;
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
  update public.zreela_credit_usage as cu set
    used = jsonb_build_object(
      'text',    greatest(0, coalesce((cu.used ->> 'text')::bigint, 0)    - coalesce((p_cost ->> 'text')::bigint, 0)),
      'images',  greatest(0, coalesce((cu.used ->> 'images')::bigint, 0)  - coalesce((p_cost ->> 'images')::bigint, 0)),
      'renders', greatest(0, coalesce((cu.used ->> 'renders')::bigint, 0) - coalesce((p_cost ->> 'renders')::bigint, 0))),
    updated_at = now()
  where cu.organization_id = p_org and cu.period = p_period
  returning cu.* into v_row;
  if not found then
    return query select '{"text":0,"images":0,"renders":0}'::jsonb,
                        '{"text":0,"images":0,"renders":0}'::jsonb;
  else
    return query select v_row.used, v_row.carried;
  end if;
end $$;

-- Grants unchanged (server-only), restated for safety.
revoke all on function public.zreela_credit_reserve(uuid,text,jsonb,jsonb,jsonb,jsonb)
  from public, anon, authenticated;
grant execute on function public.zreela_credit_reserve(uuid,text,jsonb,jsonb,jsonb,jsonb)
  to service_role;
revoke all on function public.zreela_credit_refund(uuid,text,jsonb)
  from public, anon, authenticated;
grant execute on function public.zreela_credit_refund(uuid,text,jsonb)
  to service_role;

-- Reconcile atomic rows up to the legacy ledger (see header).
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

  -- Insert any legacy rows the atomic table is missing.
  insert into public.zreela_credit_usage (organization_id, period, carried, used)
  select
    key::uuid,
    coalesce(value ->> 'period', to_char(now() at time zone 'utc', 'YYYY-MM')),
    coalesce(value -> 'carried', '{"text":0,"images":0,"renders":0}'::jsonb),
    coalesce(value -> 'used', '{"text":0,"images":0,"renders":0}'::jsonb)
  from jsonb_each(coalesce(v_flags -> 'credit_usage_v1', '{}'::jsonb))
  where key ~ '^[0-9a-fA-F-]{36}$'
  on conflict (organization_id, period) do nothing;

  -- Raise existing atomic rows to at least the legacy usage,
  -- pool by pool. Never lowers a counter.
  update public.zreela_credit_usage as cu
  set used = jsonb_build_object(
        'text', greatest(
          coalesce((cu.used ->> 'text')::bigint, 0),
          coalesce((legacy.value -> 'used' ->> 'text')::bigint, 0)),
        'images', greatest(
          coalesce((cu.used ->> 'images')::bigint, 0),
          coalesce((legacy.value -> 'used' ->> 'images')::bigint, 0)),
        'renders', greatest(
          coalesce((cu.used ->> 'renders')::bigint, 0),
          coalesce((legacy.value -> 'used' ->> 'renders')::bigint, 0))),
      updated_at = now()
  from jsonb_each(coalesce(v_flags -> 'credit_usage_v1', '{}'::jsonb)) as legacy
  where legacy.key ~ '^[0-9a-fA-F-]{36}$'
    and cu.organization_id = legacy.key::uuid
    and cu.period = coalesce(legacy.value ->> 'period',
                             to_char(now() at time zone 'utc', 'YYYY-MM'));
exception when others then
  raise notice 'zreela metering reconcile skipped: %', sqlerrm;
end $$;

commit;

-- ============================================================
-- Verify after running (replace the org id with a test
-- workspace; expect sufficient=true and used.text increased
-- by 2000, then refund returns it):
--   select * from public.zreela_credit_reserve(
--     '<org-uuid>', to_char(now() at time zone 'utc','YYYY-MM'),
--     '{"text":2000000,"images":120,"renders":20}'::jsonb,
--     '{"text":0,"images":0,"renders":0}'::jsonb,
--     '{"text":2000,"images":0,"renders":0}'::jsonb);
--   select * from public.zreela_credit_refund(
--     '<org-uuid>', to_char(now() at time zone 'utc','YYYY-MM'),
--     '{"text":2000,"images":0,"renders":0}'::jsonb);
-- Then create a dialogue story in the app and confirm
-- GET /api/credits used.text moves and stays moved.
-- ============================================================
