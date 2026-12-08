-- Fix PL/pgSQL unassigned record error (SQLSTATE 55000: `record "pred_row" is not assigned yet`)
-- in `public.get_unit_demographics_series` when `pred_count` is 0 (e.g. post-2025 wards/communes
-- such as Phường Láng without incoming `admin_lineage` edges) or > 1 (merged administrative units).
-- Replace untyped `record` variables with explicit scalar variables initialized to NULL.

create or replace function public.get_unit_demographics_series(
  p_unit_id uuid,
  p_include_lineage boolean default true
)
returns jsonb
language plpgsql
stable
security invoker
set search_path = extensions, pg_catalog
as $$
declare
  unit_level text := null;
  pred_count integer := 0;
  pred_out_count integer := 0;
  pred_from_unit_id uuid := null;
  pred_code text := null;
  pred_name text := null;
  pred_level text := null;
  pred_effective_on date := null;
  pred_change_type text := null;
  pred_source text := null;
  has_1to1_predecessor boolean := false;
  boundary_change_obj jsonb := null;
  records_arr jsonb := '[]'::jsonb;
begin
  if p_unit_id is null then
    return jsonb_build_object(
      'unitId', null,
      'boundaryChange', null,
      'records', '[]'::jsonb
    );
  end if;

  select u.level
  into unit_level
  from public.admin_units u
  where u.id = p_unit_id;

  if not found then
    return jsonb_build_object(
      'unitId', p_unit_id,
      'boundaryChange', null,
      'records', '[]'::jsonb
    );
  end if;

  select count(*)::integer
  into pred_count
  from public.admin_lineage l
  where l.to_unit_id = p_unit_id;

  if pred_count = 1 then
    select
      l.from_unit_id,
      f.code,
      f.name,
      f.level,
      l.effective_on,
      l.change_type,
      l.source
    into
      pred_from_unit_id,
      pred_code,
      pred_name,
      pred_level,
      pred_effective_on,
      pred_change_type,
      pred_source
    from public.admin_lineage l
    join public.admin_units f on f.id = l.from_unit_id
    where l.to_unit_id = p_unit_id
    limit 1;

    if found and pred_from_unit_id is not null then
      select count(*)::integer
      into pred_out_count
      from public.admin_lineage l2
      where l2.from_unit_id = pred_from_unit_id;

      if pred_out_count = 1 and pred_level = unit_level then
        has_1to1_predecessor := true;
      end if;

      boundary_change_obj := jsonb_build_object(
        'effectiveOn', pred_effective_on,
        'changeType', pred_change_type,
        'predecessorCount', 1,
        'isOneToOne', has_1to1_predecessor,
        'predecessorId', case when has_1to1_predecessor then pred_from_unit_id else null end,
        'predecessorCode', pred_code,
        'predecessorName', pred_name,
        'source', pred_source
      );
    end if;
  elsif pred_count > 1 then
    select jsonb_build_object(
      'effectiveOn', max(l.effective_on),
      'changeType', 'merged',
      'predecessorCount', pred_count,
      'isOneToOne', false,
      'predecessorId', null,
      'predecessorCode', null,
      'predecessorName', null,
      'source', max(l.source)
    )
    into boundary_change_obj
    from public.admin_lineage l
    where l.to_unit_id = p_unit_id;
  end if;

  with combined as (
    select
      d.id,
      d.admin_unit_id,
      u.name as admin_unit_name,
      d.period_start,
      d.period_end,
      d.source,
      d.population,
      d.households,
      d.income_per_capita_monthly_vnd,
      false as is_historical_predecessor
    from public.demographics_timeseries d
    join public.admin_units u on u.id = d.admin_unit_id
    where d.admin_unit_id = p_unit_id

    union all

    select
      d.id,
      d.admin_unit_id,
      u.name as admin_unit_name,
      d.period_start,
      d.period_end,
      d.source,
      d.population,
      d.households,
      d.income_per_capita_monthly_vnd,
      true as is_historical_predecessor
    from public.demographics_timeseries d
    join public.admin_units u on u.id = d.admin_unit_id
    where coalesce(p_include_lineage, true)
      and has_1to1_predecessor
      and pred_from_unit_id is not null
      and d.admin_unit_id = pred_from_unit_id
      and (pred_effective_on is null or d.period_start < pred_effective_on)
  )
  select coalesce(
    jsonb_agg(
      jsonb_build_object(
        'id', c.id,
        'adminUnitId', c.admin_unit_id,
        'adminUnitName', c.admin_unit_name,
        'periodStart', c.period_start,
        'periodEnd', c.period_end,
        'source', c.source,
        'population', c.population,
        'households', c.households,
        'incomePerCapitaMonthlyVnd', c.income_per_capita_monthly_vnd,
        'isHistoricalPredecessor', c.is_historical_predecessor
      )
      order by c.period_end desc, c.period_start desc, c.source asc
    ),
    '[]'::jsonb
  )
  into records_arr
  from combined c;

  return jsonb_build_object(
    'unitId', p_unit_id,
    'boundaryChange', boundary_change_obj,
    'records', records_arr
  );
end;
$$;

revoke all on function public.get_unit_demographics_series(uuid, boolean) from public, anon, authenticated;
grant execute on function public.get_unit_demographics_series(uuid, boolean) to authenticated, service_role;
