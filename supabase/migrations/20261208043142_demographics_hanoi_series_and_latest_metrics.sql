-- Demographics multi-period lineage series & latest non-null metric aggregation:
-- 1. Add `public.get_unit_demographics_series(p_unit_id, p_include_lineage)` (STABLE, SECURITY INVOKER)
--    so the Demographics UI and WebGIS AI retrieve the selected unit's full timeseries plus historical
--    records from a strict 1-to-1 predecessor in `public.admin_lineage` (e.g., Thành phố Hà Nội before
--    and after 2025-07-01), with explicit boundary-change metadata (`DEM-03`, `DEM-04`).
-- 2. Upgrade `public.get_layer_geojson` (demographics branch) and `public.rank_market_units` so each
--    indicator (`population`, `households`, `income_per_capita_monthly_vnd`) resolves to its latest
--    non-null value within the active filter rather than dropping to NULL when sources are stored on
--    separate rows.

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
  unit_row record;
  pred_count integer := 0;
  pred_out_count integer := 0;
  pred_row record;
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

  select u.id, u.code, u.name, u.level, lower(u.valid_during) as valid_from
  into unit_row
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
      f.code as predecessor_code,
      f.name as predecessor_name,
      f.level as predecessor_level,
      l.effective_on,
      l.change_type,
      l.source
    into pred_row
    from public.admin_lineage l
    join public.admin_units f on f.id = l.from_unit_id
    where l.to_unit_id = p_unit_id
    limit 1;

    select count(*)::integer
    into pred_out_count
    from public.admin_lineage l2
    where l2.from_unit_id = pred_row.from_unit_id;

    if pred_out_count = 1 and pred_row.predecessor_level = unit_row.level then
      has_1to1_predecessor := true;
    end if;

    boundary_change_obj := jsonb_build_object(
      'effectiveOn', pred_row.effective_on,
      'changeType', pred_row.change_type,
      'predecessorCount', 1,
      'isOneToOne', has_1to1_predecessor,
      'predecessorId', case when has_1to1_predecessor then pred_row.from_unit_id else null end,
      'predecessorCode', pred_row.predecessor_code,
      'predecessorName', pred_row.predecessor_name,
      'source', pred_row.source
    );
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
      and d.admin_unit_id = pred_row.from_unit_id
      and d.period_start < pred_row.effective_on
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

-- Upgrade rank_market_units so population, households, and income each resolve to their latest non-null
-- observation (including strict 1-to-1 province predecessors when the post-2025 record has partial columns).
create or replace function public.rank_market_units(
  p_as_of_date date default current_date,
  p_level text default 'province',
  p_parent_id uuid default null,
  p_poi_category text default null,
  p_min_population bigint default null,
  p_min_income numeric default null,
  p_sort_by text default 'population_desc',
  p_limit integer default 10
)
returns jsonb
language plpgsql
stable
security invoker
set search_path = extensions, pg_catalog
as $$
declare
  effective_date date := coalesce(p_as_of_date, current_date);
  clean_level text := nullif(btrim(coalesce(p_level, '')), '');
  clean_category text := nullif(btrim(coalesce(p_poi_category, '')), '');
  clean_sort text := coalesce(nullif(btrim(coalesce(p_sort_by, '')), ''), 'population_desc');
  row_limit integer := greatest(1, least(coalesce(p_limit, 10), 20));
  items_arr jsonb := '[]'::jsonb;
begin
  if clean_level is not null and clean_level not in ('province', 'district', 'commune') then
    raise exception 'Invalid administrative level' using errcode = '22023';
  end if;

  if clean_sort not in (
    'population_desc',
    'income_desc',
    'pois_desc',
    'pois_asc',
    'underserved_desc'
  ) then
    raise exception 'Invalid sort_by option' using errcode = '22023';
  end if;

  with target_units as (
    select
      u.id,
      u.code,
      u.name,
      u.level,
      u.parent_id,
      p.name as parent_name,
      r.name as region_name,
      u.geom,
      st_xmin(u.geom) as west,
      st_ymin(u.geom) as south,
      st_xmax(u.geom) as east,
      st_ymax(u.geom) as north,
      u.source as admin_source,
      (
        select l.from_unit_id
        from public.admin_lineage l
        join public.admin_units f on f.id = l.from_unit_id and f.level = u.level
        where l.to_unit_id = u.id
          and (select count(*) from public.admin_lineage li where li.to_unit_id = u.id) = 1
          and (select count(*) from public.admin_lineage lo where lo.from_unit_id = l.from_unit_id) = 1
        limit 1
      ) as pred_1to1_id
    from public.admin_units u
    left join public.admin_units p on p.id = u.parent_id
    left join public.admin_regions r on r.id = u.region_id
    where u.valid_during @> effective_date
      and (clean_level is null or u.level = clean_level)
      and (p_parent_id is null or u.parent_id = p_parent_id)
  ),
  enriched as (
    select
      u.id,
      u.code,
      u.name,
      u.level,
      u.parent_id,
      u.parent_name,
      u.region_name,
      u.west,
      u.south,
      u.east,
      u.north,
      u.admin_source,
      d_pop.population,
      d_hh.households,
      d_inc.income_per_capita_monthly_vnd as income_vnd,
      case when clean_sort = 'income_desc' and d_inc.period_start is not null then d_inc.period_start else coalesce(d_pop.period_start, d_inc.period_start, d_hh.period_start) end as period_start,
      case when clean_sort = 'income_desc' and d_inc.period_end is not null then d_inc.period_end else coalesce(d_pop.period_end, d_inc.period_end, d_hh.period_end) end as period_end,
      case when clean_sort = 'income_desc' and d_inc.source is not null then d_inc.source else coalesce(d_pop.source, d_inc.source, d_hh.source) end as demo_source,
      (
        select count(*)::bigint
        from public.pois poi
        where (clean_category is null or lower(poi.category) = lower(clean_category))
          and (
            poi.admin_unit_id = u.id
            or (poi.admin_unit_id is null and poi.geom && u.geom and st_intersects(poi.geom, u.geom))
            or (
              u.level = 'province'
              and exists (
                select 1 from public.admin_units child
                where child.id = poi.admin_unit_id and child.parent_id = u.id
              )
            )
          )
      ) as poi_count
    from target_units u
    left join lateral (
      select dt.population, dt.period_start, dt.period_end, dt.source
      from public.demographics_timeseries dt
      where dt.admin_unit_id in (u.id, u.pred_1to1_id)
        and dt.population is not null
      order by (dt.admin_unit_id = u.id) desc, dt.period_end desc, dt.period_start desc, dt.source asc
      limit 1
    ) d_pop on true
    left join lateral (
      select dt.households, dt.period_start, dt.period_end, dt.source
      from public.demographics_timeseries dt
      where dt.admin_unit_id in (u.id, u.pred_1to1_id)
        and dt.households is not null
      order by (dt.admin_unit_id = u.id) desc, dt.period_end desc, dt.period_start desc, dt.source asc
      limit 1
    ) d_hh on true
    left join lateral (
      select dt.income_per_capita_monthly_vnd, dt.period_start, dt.period_end, dt.source
      from public.demographics_timeseries dt
      where dt.admin_unit_id in (u.id, u.pred_1to1_id)
        and dt.income_per_capita_monthly_vnd is not null
      order by (dt.admin_unit_id = u.id) desc, dt.period_end desc, dt.period_start desc, dt.source asc
      limit 1
    ) d_inc on true
  ),
  scored as (
    select
      e.*,
      case
        when e.population is not null and e.population > 0
          then round((e.poi_count::numeric * 10000.0) / e.population::numeric, 2)
        else null
      end as pois_per_10k_pop,
      case
        when e.population is not null and e.population > 0
          then (e.population::numeric * coalesce(e.income_vnd, 1000000::numeric)) / (e.poi_count::numeric + 1.0)
        else 0
      end as underserved_score
    from enriched e
    where (p_min_population is null or (e.population is not null and e.population >= p_min_population))
      and (p_min_income is null or (e.income_vnd is not null and e.income_vnd >= p_min_income))
  ),
  ranked as (
    select *
    from scored
    order by
      case when clean_sort = 'population_desc' then coalesce(population, -1) end desc nulls last,
      case when clean_sort = 'income_desc' then coalesce(income_vnd, -1) end desc nulls last,
      case when clean_sort = 'pois_desc' then poi_count end desc nulls last,
      case when clean_sort = 'pois_asc' then poi_count end asc nulls last,
      case when clean_sort = 'underserved_desc' then underserved_score end desc nulls last,
      coalesce(population, 0) desc,
      name asc
    limit row_limit
  )
  select coalesce(jsonb_agg(jsonb_build_object(
    'id', id,
    'code', code,
    'name', name,
    'level', level,
    'parentId', parent_id,
    'parentName', parent_name,
    'regionName', region_name,
    'bounds', jsonb_build_array(round(west::numeric, 6), round(south::numeric, 6), round(east::numeric, 6), round(north::numeric, 6)),
    'population', population,
    'households', households,
    'incomePerCapitaMonthlyVnd', income_vnd,
    'periodStart', period_start,
    'periodEnd', period_end,
    'demographicsSource', demo_source,
    'poiCount', poi_count,
    'poisPer10kPop', pois_per_10k_pop
  )), '[]'::jsonb)
  into items_arr
  from ranked;

  return jsonb_build_object(
    'asOfDate', effective_date,
    'level', clean_level,
    'parentId', p_parent_id,
    'poiCategory', clean_category,
    'sortBy', clean_sort,
    'items', items_arr
  );
end;
$$;

revoke all on function public.rank_market_units(date, text, uuid, text, bigint, numeric, text, integer) from public, anon, authenticated;
grant execute on function public.rank_market_units(date, text, uuid, text, bigint, numeric, text, integer) to authenticated, service_role;

-- Upgrade get_layer_geojson demographics branch so multi-source rows in the active filter combine
-- their latest non-null population, households, and incomePerCapitaMonthlyVnd cleanly.
create or replace function public.get_layer_geojson(
  layer_slug text,
  west double precision,
  south double precision,
  east double precision,
  north double precision,
  map_zoom double precision,
  as_of_date date default current_date,
  admin_level text default null,
  filters jsonb default '{}'::jsonb
)
returns jsonb language plpgsql stable security invoker set search_path = extensions, pg_catalog as $$
declare
  layer_row public.layer_catalog%rowtype;
  bounds geometry;
  view_center geometry;
  lon_span double precision;
  lat_span double precision;
  effective_date date := coalesce(as_of_date, current_date);
  clean_level text := nullif(btrim(coalesce(admin_level, '')), '');
  target_level text;
  safe_filters jsonb := coalesce(filters, '{}'::jsonb);
  admin_parent_id uuid;
  use_parent_communes boolean := false;
  poi_category text;
  poi_query text;
  poi_admin_unit_id uuid;
  poi_unit_ids uuid[];
  poi_unit_geom geometry;
  poi_geom_only boolean := false;
  poi_unit_found boolean := false;
  demo_period_start date;
  demo_source text;
  h3_period_start date;
  h3_resolution smallint;
  h3_target_res smallint;
  h3_source text;
  h3_metric text;
  result jsonb;
begin
  if west is null or east is null or south is null or north is null or map_zoom is null
    or not (west >= -180 and east <= 180 and west < east and south >= -90 and north <= 90
            and south < north and map_zoom between 0 and 24) then
    raise exception 'Invalid map viewport' using errcode = '22023';
  end if;

  if clean_level is not null and clean_level not in ('province', 'district', 'commune') then
    raise exception 'Invalid administrative level' using errcode = '22023';
  end if;

  if jsonb_typeof(safe_filters) <> 'object' then
    raise exception 'Invalid layer filters' using errcode = '22023';
  end if;

  select * into layer_row from public.layer_catalog where slug = layer_slug;
  if not found then
    return jsonb_build_object('type', 'FeatureCollection', 'features', '[]'::jsonb);
  end if;

  bounds := st_makeenvelope(west, south, east, north, 4326);
  view_center := st_setsrid(st_makepoint((west + east) / 2.0, (south + north) / 2.0), 4326);
  lon_span := greatest(east - west, 1e-6);
  lat_span := greatest(north - south, 1e-6);
  target_level := coalesce(clean_level, case when map_zoom >= 8 then 'commune' else 'province' end);

  if layer_row.kind in ('admin', 'demographics') then
    if nullif(btrim(coalesce(safe_filters->>'parentId', '')), '') is not null then
      if (safe_filters->>'parentId') !~ '^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$' then
        raise exception 'Invalid parentId filter' using errcode = '22023';
      end if;
      admin_parent_id := (safe_filters->>'parentId')::uuid;
      if clean_level is null or clean_level = 'commune' then
        select exists (
          select 1
          from public.admin_units c
          where c.parent_id = admin_parent_id
            and c.valid_during @> effective_date
            and c.level = 'commune'
        )
        into use_parent_communes;
        if use_parent_communes then
          target_level := 'commune';
        end if;
      end if;
    end if;
  end if;

  if layer_row.kind = 'poi' then
    poi_category := nullif(btrim(coalesce(safe_filters->>'category', '')), '');
    poi_query := nullif(btrim(coalesce(safe_filters->>'query', '')), '');
    if poi_query is not null then
      poi_query := public.normalize_vi_search(poi_query);
    end if;
    if nullif(btrim(coalesce(safe_filters->>'adminUnitId', '')), '') is not null then
      if (safe_filters->>'adminUnitId') !~ '^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$' then
        raise exception 'Invalid adminUnitId filter' using errcode = '22023';
      end if;
      poi_admin_unit_id := (safe_filters->>'adminUnitId')::uuid;
      begin
        select s.unit_ids, s.unit_geom, coalesce(s.geom_only, false)
          into poi_unit_ids, poi_unit_geom, poi_geom_only
        from public.poi_resolve_scope(poi_admin_unit_id) s;
        poi_unit_found := true;
      exception
        when sqlstate '22023' then
          poi_unit_found := false;
      end;
    end if;
  elsif layer_row.kind = 'demographics' then
    if nullif(btrim(coalesce(safe_filters->>'periodStart', '')), '') is not null then
      if (safe_filters->>'periodStart') !~ '^\d{4}-\d{2}-\d{2}$' then
        raise exception 'Invalid periodStart filter' using errcode = '22023';
      end if;
      demo_period_start := (safe_filters->>'periodStart')::date;
    end if;
    demo_source := nullif(btrim(coalesce(safe_filters->>'source', '')), '');
  elsif layer_row.kind = 'h3' and map_zoom >= 8 then
    if nullif(btrim(coalesce(safe_filters->>'resolution', '')), '') is not null then
      if (safe_filters->>'resolution') !~ '^\d{1,2}$' then
        raise exception 'Invalid resolution filter' using errcode = '22023';
      end if;
      h3_resolution := (safe_filters->>'resolution')::smallint;
    end if;
    h3_source := nullif(btrim(coalesce(safe_filters->>'source', '')), '');
    h3_metric := coalesce(nullif(btrim(coalesce(safe_filters->>'metric', '')), ''), 'poiCount');
    if nullif(btrim(coalesce(safe_filters->>'periodStart', '')), '') is not null then
      if (safe_filters->>'periodStart') !~ '^\d{4}-\d{2}-\d{2}$' then
        raise exception 'Invalid periodStart filter' using errcode = '22023';
      end if;
      h3_period_start := (safe_filters->>'periodStart')::date;
    else
      select max(g.period_start) into h3_period_start
      from public.h3_market_grid g
      where (h3_resolution is null or g.resolution = h3_resolution)
        and (h3_source is null or g.source = h3_source);
    end if;

    if h3_resolution is null and h3_period_start is not null then
      h3_target_res := case
        when map_zoom < 9.5 then 7
        when map_zoom < 11.5 then 8
        when map_zoom < 13.5 then 9
        else 10
      end;
      select sub.resolution into h3_resolution
      from (
        select distinct g.resolution
        from public.h3_market_grid g
        where g.period_start = h3_period_start
          and (h3_source is null or g.source = h3_source)
      ) sub
      order by abs(sub.resolution - h3_target_res), sub.resolution desc
      limit 1;
    end if;

    if h3_source is null and h3_period_start is not null and h3_resolution is not null then
      select min(g.source) into h3_source
      from public.h3_market_grid g
      where g.period_start = h3_period_start
        and g.resolution = h3_resolution;
    end if;
  end if;

  with features as (
    (select u.id, u.geom, jsonb_build_object(
          'id', u.id,
          'name', u.name,
          'code', u.code,
          'level', u.level,
          'parentId', u.parent_id,
          'parentName', p.name,
          'region', r.name,
          'validFrom', lower(u.valid_during),
          'validTo', case when upper_inf(u.valid_during) then null else upper(u.valid_during) end,
          'source', u.source
        ) as props
      from public.admin_units u
      left join public.admin_units p on p.id = u.parent_id
      left join public.admin_regions r on r.id = u.region_id
      where layer_row.kind = 'admin'
        and u.valid_during @> effective_date
        and u.level = target_level
        and (
          (use_parent_communes and u.parent_id = admin_parent_id)
          or (not use_parent_communes and u.geom && bounds)
        )
      order by u.geom <-> view_center, u.id
      limit 1500)
    union all
    (select u.id, u.geom, jsonb_build_object(
          'adminUnitId', u.id,
          'name', u.name,
          'code', u.code,
          'level', u.level,
          'region', r.name,
          'population', coalesce(d_base.population, d_pop.population),
          'households', coalesce(d_base.households, d_hh.households),
          'incomePerCapitaMonthlyVnd', coalesce(d_base.income_per_capita_monthly_vnd, d_inc.income_per_capita_monthly_vnd),
          'periodStart', d_base.period_start,
          'periodEnd', d_base.period_end,
          'source', d_base.source
        )
      from public.admin_units u
      left join public.admin_regions r on r.id = u.region_id
      cross join lateral (
        select * from public.demographics_timeseries d
        where d.admin_unit_id = u.id
          and (demo_period_start is null or d.period_start = demo_period_start)
          and (demo_source is null or d.source = demo_source)
        order by d.period_end desc, d.period_start desc, d.source asc
        limit 1
      ) d_base
      left join lateral (
        select d.population from public.demographics_timeseries d
        where d.admin_unit_id = u.id
          and d.population is not null
          and (demo_period_start is null or d.period_start = demo_period_start)
          and (demo_source is null or d.source = demo_source)
        order by d.period_end desc, d.period_start desc, d.source asc
        limit 1
      ) d_pop on true
      left join lateral (
        select d.households from public.demographics_timeseries d
        where d.admin_unit_id = u.id
          and d.households is not null
          and (demo_period_start is null or d.period_start = demo_period_start)
          and (demo_source is null or d.source = demo_source)
        order by d.period_end desc, d.period_start desc, d.source asc
        limit 1
      ) d_hh on true
      left join lateral (
        select d.income_per_capita_monthly_vnd from public.demographics_timeseries d
        where d.admin_unit_id = u.id
          and d.income_per_capita_monthly_vnd is not null
          and (demo_period_start is null or d.period_start = demo_period_start)
          and (demo_source is null or d.source = demo_source)
        order by d.period_end desc, d.period_start desc, d.source asc
        limit 1
      ) d_inc on true
      where layer_row.kind = 'demographics'
        and u.valid_during @> effective_date
        and u.level = target_level
        and (
          (use_parent_communes and u.parent_id = admin_parent_id)
          or (not use_parent_communes and u.geom && bounds)
        )
      order by u.geom <-> view_center, u.id
      limit 1500)
    union all
    (select
        p.id,
        p.geom,
        jsonb_build_object(
          'name', p.name,
          'category', p.category,
          'source', p.source,
          'externalId', p.external_id,
          'adminUnitId', p.admin_unit_id,
          'adminUnitName', u.name,
          'region', r.name
        )
      from (
        select
          cand.id,
          row_number() over (
            partition by
              least(19, greatest(0, floor(((st_x(cand.geom) - west) / lon_span) * 20)::integer)),
              least(19, greatest(0, floor(((st_y(cand.geom) - south) / lat_span) * 20)::integer))
            order by cand.geom <-> view_center, cand.id
          ) as cell_rank,
          cand.geom <-> view_center as center_dist
        from public.pois cand
        where layer_row.kind = 'poi'
          and cand.geom && bounds
          and (poi_category is null or cand.category = poi_category)
          and (poi_query is null or public.normalize_vi_search(cand.name) like '%' || poi_query || '%')
          and (
            poi_admin_unit_id is null
            or (
              poi_unit_found and (
                (poi_geom_only and st_intersects(cand.geom, poi_unit_geom))
                or (
                  not poi_geom_only and (
                    cand.admin_unit_id = any(poi_unit_ids)
                    or (cand.admin_unit_id is null and poi_unit_geom is not null and st_intersects(cand.geom, poi_unit_geom))
                  )
                )
              )
            )
          )
      ) picked
      join public.pois p on p.id = picked.id
      left join public.admin_units u on u.id = p.admin_unit_id
      left join public.admin_regions r on r.id = u.region_id
      order by picked.cell_rank, picked.center_dist, picked.id
      limit 2000)
    union all
    (select g.id, g.geom, jsonb_build_object(
          'h3Index', g.h3_index,
          'resolution', g.resolution,
          'periodStart', g.period_start,
          'source', g.source,
          'metrics', g.metrics,
          'metricKey', h3_metric,
          'metricValue', case
            when h3_metric is not null and (g.metrics ->> h3_metric) ~ '^-?\d+(\.\d+)?$'
              then (g.metrics ->> h3_metric)::double precision
            else null
          end
        )
      from public.h3_market_grid g
      where layer_row.kind = 'h3'
        and map_zoom >= 8
        and g.geom && bounds
        and (h3_period_start is not null and g.period_start = h3_period_start)
        and (h3_resolution is not null and g.resolution = h3_resolution)
        and (h3_source is null or g.source = h3_source)
      order by g.geom <-> view_center, g.id
      limit 2000)
    union all
    (select f.id, f.geom, f.properties || jsonb_build_object('_layerId', layer_row.id)
      from public.custom_layer_features f
      where layer_row.kind = 'custom'
        and f.layer_id = layer_row.id
        and f.geom && bounds
      order by f.id limit 250)
  )
  select jsonb_build_object('type', 'FeatureCollection', 'features', coalesce(jsonb_agg(
    jsonb_build_object('type', 'Feature', 'id', id, 'properties', props,
      'geometry', st_asgeojson(
        case
          when layer_row.kind in ('admin', 'demographics') and target_level = 'province' and map_zoom < 8
            then st_simplifypreservetopology(geom, 0.002)
          else geom
        end,
        6,
        0
      )::jsonb)
  ), '[]'::jsonb)) into result from features;
  return result;
end;
$$;

revoke all on function public.get_layer_geojson(text, double precision, double precision, double precision, double precision, double precision, date, text, jsonb)
  from public, anon, authenticated;
grant execute on function public.get_layer_geojson(text, double precision, double precision, double precision, double precision, double precision, date, text, jsonb)
  to authenticated, service_role;
