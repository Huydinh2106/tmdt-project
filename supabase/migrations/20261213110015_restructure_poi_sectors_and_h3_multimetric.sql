-- Data restructuring for 3-city expansion (Hà Nội · Đà Nẵng · TP.HCM), 6 business sectors,
-- and compact multi-metric H3 grid (Resolutions 6–10 with zero-filled coverage cells):
--
-- 1. Composite indexes for fast multi-sector POI lookups & multi-resolution H3 discovery.
-- 2. Immutable `public.extract_h3_metric_value(metrics, metric_key)` supporting both top-level
--    metrics (`poiCount`, `populationEst`, `incomeEst`) and nested sector keys (`sectors.fnb`,
--    `sectors.retail`, `sectors.health`, `sectors.finance`, `sectors.education`, `sectors.anchor`),
--    strictly distinguishing surveyed 0-value cells from unmeasured null cells (H3-04).
-- 3. Upgrade `public.list_h3_datasets()` with `zeroCellCount`, `maxPopulationEst`, and `availableMetrics`.
-- 4. Upgrade `public.get_layer_geojson(...)` for POI `sector` + `categories[]` filtering and H3 multi-metric
--    extraction (preferring `webgis_h3_v2` over legacy single-metric datasets on ties).
-- 5. Extend `public.get_poi_stats`, `public.get_poi_summary`, `public.analyze_buffer_zone`,
--    `public.analyze_multi_ring_buffer`, and `public.rank_market_units` with optional sector filtering
--    and `bySector` breakdowns while preserving full backwards compatibility & RLS (SECURITY INVOKER).

create index if not exists h3_market_grid_dataset_res_idx
  on public.h3_market_grid (period_start, resolution, source);

create index if not exists pois_admin_sector_cat_idx
  on public.pois (admin_unit_id, sector, category);

-- 1. Pure metric extractor for H3 JSONB payloads (top-level + nested `sectors.<key>`)
create or replace function public.extract_h3_metric_value(
  p_metrics jsonb,
  p_metric_key text
)
returns double precision
language plpgsql
immutable
set search_path = ''
as $$
declare
  clean_key text := nullif(btrim(coalesce(p_metric_key, '')), '');
  sector_key text;
  raw_val text;
begin
  if p_metrics is null or jsonb_typeof(p_metrics) <> 'object' or clean_key is null then
    return null;
  end if;

  if clean_key like 'sectors.%' then
    sector_key := substring(clean_key from 9);
    if sector_key = '' then
      return null;
    end if;
    if jsonb_typeof(p_metrics -> 'sectors') = 'object' then
      raw_val := p_metrics -> 'sectors' ->> sector_key;
      if raw_val ~ '^-?\d+(\.\d+)?$' then
        return raw_val::double precision;
      end if;
      -- Observed surveyed cell (carries numeric poiCount and sectors map) with 0 venues in this sector.
      if (p_metrics ->> 'poiCount') ~ '^-?\d+(\.\d+)?$' then
        return 0.0;
      end if;
    end if;
    return null;
  end if;

  raw_val := p_metrics ->> clean_key;
  if raw_val ~ '^-?\d+(\.\d+)?$' then
    return raw_val::double precision;
  end if;

  return null;
end;
$$;

revoke all on function public.extract_h3_metric_value(jsonb, text) from public, anon, authenticated;
grant execute on function public.extract_h3_metric_value(jsonb, text) to authenticated, service_role;

-- 2. Upgrade list_h3_datasets() to report available multi-metrics & zero-cell coverage
create or replace function public.list_h3_datasets()
returns jsonb
language sql
stable
security invoker
set search_path = extensions, pg_catalog
as $$
  select coalesce(
    jsonb_agg(
      jsonb_build_object(
        'periodStart', sub.period_start,
        'resolution', sub.resolution,
        'source', sub.source,
        'cellCount', sub.cell_count,
        'zeroCellCount', sub.zero_cell_count,
        'maxPoiCount', sub.max_poi_count,
        'maxPopulationEst', sub.max_population_est,
        'availableMetrics', to_jsonb(
          array_remove(
            array[
              case when sub.has_poi_count then 'poiCount' end,
              case when sub.has_fnb then 'sectors.fnb' end,
              case when sub.has_retail then 'sectors.retail' end,
              case when sub.has_health then 'sectors.health' end,
              case when sub.has_finance then 'sectors.finance' end,
              case when sub.has_education then 'sectors.education' end,
              case when sub.has_anchor then 'sectors.anchor' end,
              case when sub.has_pop_est then 'populationEst' end,
              case when sub.has_inc_est then 'incomeEst' end
            ],
            null
          )
        )
      )
      order by sub.period_start desc, (sub.source = 'webgis_h3_v2') desc, sub.resolution asc, sub.source asc
    ),
    '[]'::jsonb
  )
  from (
    select
      g.period_start,
      g.resolution,
      g.source,
      count(*)::integer as cell_count,
      count(*) filter (where (g.metrics ->> 'poiCount') = '0')::integer as zero_cell_count,
      max(public.extract_h3_metric_value(g.metrics, 'poiCount')) as max_poi_count,
      max(public.extract_h3_metric_value(g.metrics, 'populationEst')) as max_population_est,
      bool_or(g.metrics ? 'poiCount') as has_poi_count,
      bool_or(g.metrics ? 'populationEst') as has_pop_est,
      bool_or(g.metrics ? 'incomeEst') as has_inc_est,
      bool_or(jsonb_typeof(g.metrics -> 'sectors') = 'object' and (g.metrics -> 'sectors') ? 'fnb') as has_fnb,
      bool_or(jsonb_typeof(g.metrics -> 'sectors') = 'object' and (g.metrics -> 'sectors') ? 'retail') as has_retail,
      bool_or(jsonb_typeof(g.metrics -> 'sectors') = 'object' and (g.metrics -> 'sectors') ? 'health') as has_health,
      bool_or(jsonb_typeof(g.metrics -> 'sectors') = 'object' and (g.metrics -> 'sectors') ? 'finance') as has_finance,
      bool_or(jsonb_typeof(g.metrics -> 'sectors') = 'object' and (g.metrics -> 'sectors') ? 'education') as has_education,
      bool_or(jsonb_typeof(g.metrics -> 'sectors') = 'object' and (g.metrics -> 'sectors') ? 'anchor') as has_anchor
    from public.h3_market_grid g
    group by g.period_start, g.resolution, g.source
  ) sub;
$$;

revoke all on function public.list_h3_datasets() from public, anon, authenticated;
grant execute on function public.list_h3_datasets() to authenticated, service_role;

-- 3. Upgrade get_layer_geojson: POI sector/categories filtering + H3 multi-metric extraction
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
  poi_sector text;
  poi_category text;
  poi_categories text[];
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
    poi_sector := nullif(btrim(coalesce(safe_filters->>'sector', '')), '');
    poi_category := nullif(btrim(coalesce(safe_filters->>'category', '')), '');
    if jsonb_typeof(safe_filters->'categories') = 'array' then
      select array_agg(val) into poi_categories
      from (
        select nullif(btrim(elem), '') as val
        from jsonb_array_elements_text(safe_filters->'categories') as elem
      ) s
      where val is not null;
    end if;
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
      select g.source into h3_source
      from public.h3_market_grid g
      where g.period_start = h3_period_start
        and g.resolution = h3_resolution
      order by (g.source = 'webgis_h3_v2') desc, g.source asc
      limit 1;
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
          'population', d.population,
          'households', d.households,
          'incomePerCapitaMonthlyVnd', d.income_per_capita_monthly_vnd,
          'periodStart', d.period_start,
          'periodEnd', d.period_end,
          'source', d.source
        )
      from public.admin_units u
      left join public.admin_regions r on r.id = u.region_id
      cross join lateral (
        select * from public.demographics_timeseries d
        where d.admin_unit_id = u.id
          and (demo_period_start is null or d.period_start = demo_period_start)
          and (demo_source is null or d.source = demo_source)
        order by d.period_end desc, d.period_start desc, d.source limit 1
      ) d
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
          'sector', p.sector,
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
          and (poi_sector is null or cand.sector = poi_sector)
          and (poi_category is null or cand.category = poi_category)
          and (poi_categories is null or cand.category = any(poi_categories))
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
          'metricValue', public.extract_h3_metric_value(g.metrics, h3_metric)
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

-- 4. Enrich get_poi_stats with bySector breakdown (same signature, 100% backwards-compatible)
create or replace function public.get_poi_stats(
  p_query text default null,
  p_category text default null,
  p_admin_unit_id uuid default null,
  p_west double precision default null,
  p_south double precision default null,
  p_east double precision default null,
  p_north double precision default null,
  p_sector text default null,
  p_ward_limit integer default 10
)
returns jsonb
language plpgsql
stable
security invoker
set search_path = extensions, pg_catalog
as $$
declare
  clean_query text := nullif(btrim(coalesce(p_query, '')), '');
  norm_query text := case when clean_query is null then null else public.normalize_vi_search(clean_query) end;
  clean_category text := nullif(btrim(coalesce(p_category, '')), '');
  clean_sector text := nullif(btrim(coalesce(p_sector, '')), '');
  ward_limit integer := least(greatest(coalesce(p_ward_limit, 10), 1), 50);
  scope record;
  bbox geometry;
  scope_area double precision;
  total_count bigint;
  by_category jsonb;
  by_sector jsonb;
  by_ward jsonb;
begin
  select * into scope from public.poi_resolve_scope(p_admin_unit_id);
  bbox := case when p_admin_unit_id is null then public.poi_check_viewport(p_west, p_south, p_east, p_north) end;
  scope_area := coalesce(scope.unit_area_km2, case when bbox is not null then st_area(bbox::geography) / 1e6 end);

  with hits as materialized (
    select p.category, coalesce(p.sector, 'other') as sector, p.admin_unit_id
    from public.pois p
    where (clean_category is null or p.category = clean_category)
      and (clean_sector is null or p.sector = clean_sector)
      and (norm_query is null or public.normalize_vi_search(p.name) like '%' || norm_query || '%')
      and (bbox is null or p.geom && bbox)
      and (
        p_admin_unit_id is null
        or (scope.geom_only and st_intersects(p.geom, scope.unit_geom))
        or (not scope.geom_only and (
          p.admin_unit_id = any(scope.unit_ids)
          or (p.admin_unit_id is null and st_intersects(p.geom, scope.unit_geom))
        ))
      )
  ),
  categories as (
    select category, count(*) as n from hits group by category
  ),
  sectors as (
    select sector, count(*) as n from hits group by sector
  ),
  wards as (
    select w.admin_unit_id, w.n, u.name, st_area(u.geom::geography) / 1e6 as area_km2
    from (
      select admin_unit_id, count(*) as n
      from hits
      where admin_unit_id is not null
      group by admin_unit_id
      order by n desc, admin_unit_id
      limit ward_limit
    ) w
    join public.admin_units u on u.id = w.admin_unit_id
  )
  select
    (select count(*) from hits),
    coalesce((select jsonb_agg(jsonb_build_object('category', category, 'count', n) order by n desc, category)
              from categories), '[]'::jsonb),
    coalesce((select jsonb_agg(jsonb_build_object('sector', sector, 'count', n) order by n desc, sector)
              from sectors), '[]'::jsonb),
    coalesce((select jsonb_agg(jsonb_build_object(
                'adminUnitId', admin_unit_id,
                'name', name,
                'count', n,
                'areaKm2', round(area_km2::numeric, 2),
                'densityPerKm2', case when area_km2 > 0 then round((n / area_km2)::numeric, 1) end
              ) order by n desc, name)
              from wards), '[]'::jsonb)
    into total_count, by_category, by_sector, by_ward;

  return jsonb_build_object(
    'total', total_count,
    'scopeName', scope.unit_name,
    'scopeAreaKm2', round(scope_area::numeric, 2),
    'densityPerKm2', case when scope_area > 0 then round((total_count / scope_area)::numeric, 1) end,
    'byCategory', by_category,
    'bySector', by_sector,
    'byWard', by_ward
  );
end;
$$;

revoke all on function public.get_poi_stats(text, text, uuid, double precision, double precision, double precision, double precision, text, integer)
  from public, anon, authenticated;
grant execute on function public.get_poi_stats(text, text, uuid, double precision, double precision, double precision, double precision, text, integer)
  to authenticated, service_role;

-- 5. Extend AI analytical RPCs with optional p_sector / p_poi_sector (replacing prior signatures cleanly)
drop function if exists public.get_poi_summary(uuid, double precision, double precision, double precision, double precision, text, text);

create or replace function public.get_poi_summary(
  p_admin_unit_id uuid default null,
  p_west double precision default null,
  p_south double precision default null,
  p_east double precision default null,
  p_north double precision default null,
  p_category text default null,
  p_query text default null,
  p_sector text default null
)
returns jsonb
language plpgsql
stable
security invoker
set search_path = extensions, pg_catalog
as $$
declare
  clean_category text := nullif(btrim(coalesce(p_category, '')), '');
  clean_sector text := nullif(btrim(coalesce(p_sector, '')), '');
  clean_query text := nullif(btrim(coalesce(p_query, '')), '');
  norm_query text := case when clean_query is null then null else public.normalize_vi_search(clean_query) end;
  admin_geom geometry;
  admin_name text;
  bbox geometry;
  scope_label text := 'Toàn bộ dữ liệu';
  total_count bigint := 0;
  categories_arr jsonb := '[]'::jsonb;
  sectors_arr jsonb := '[]'::jsonb;
  samples_arr jsonb := '[]'::jsonb;
begin
  if p_admin_unit_id is not null then
    select geom, name into admin_geom, admin_name
    from public.admin_units
    where id = p_admin_unit_id;

    if not found then
      return jsonb_build_object(
        'scope', 'Không tìm thấy địa bàn',
        'sectorFilter', clean_sector,
        'categoryFilter', clean_category,
        'queryFilter', clean_query,
        'total', 0,
        'bySector', '[]'::jsonb,
        'byCategory', '[]'::jsonb,
        'samplePois', '[]'::jsonb
      );
    end if;
    scope_label := 'Địa bàn ' || admin_name;
  elsif p_west is not null or p_south is not null or p_east is not null or p_north is not null then
    if p_west is null or p_south is null or p_east is null or p_north is null
      or not (p_west >= -180 and p_east <= 180 and p_west < p_east and p_south >= -90 and p_north <= 90 and p_south < p_north) then
      raise exception 'Invalid bounding box' using errcode = '22023';
    end if;
    bbox := st_makeenvelope(p_west, p_south, p_east, p_north, 4326);
    scope_label := 'Khung nhìn bản đồ';
  end if;

  with filtered as (
    select
      p.id,
      p.name,
      p.category,
      coalesce(p.sector, 'other') as sector,
      p.source,
      p.admin_unit_id,
      u.name as admin_unit_name,
      st_x(p.geom) as lng,
      st_y(p.geom) as lat
    from public.pois p
    left join public.admin_units u on u.id = p.admin_unit_id
    where (clean_sector is null or lower(coalesce(p.sector, '')) = lower(clean_sector))
      and (clean_category is null or lower(p.category) = lower(clean_category))
      and (norm_query is null or public.normalize_vi_search(p.name) like '%' || norm_query || '%')
      and (
        p_admin_unit_id is null
        or p.admin_unit_id = p_admin_unit_id
        or (admin_geom is not null and p.geom && admin_geom and st_intersects(p.geom, admin_geom))
      )
      and (bbox is null or p.geom && bbox)
  ),
  cat_counts as (
    select category, count(*)::bigint as total
    from filtered
    group by category
    order by total desc, category asc
    limit 20
  ),
  sec_counts as (
    select sector, count(*)::bigint as total
    from filtered
    group by sector
    order by total desc, sector asc
  ),
  samples as (
    select id, name, category, sector, source, admin_unit_name, lng, lat
    from filtered
    order by name asc, id asc
    limit 15
  )
  select
    (select count(*) from filtered),
    coalesce((select jsonb_agg(jsonb_build_object('category', category, 'count', total) order by total desc, category asc) from cat_counts), '[]'::jsonb),
    coalesce((select jsonb_agg(jsonb_build_object('sector', sector, 'count', total) order by total desc, sector asc) from sec_counts), '[]'::jsonb),
    coalesce((select jsonb_agg(jsonb_build_object(
      'id', id,
      'name', name,
      'sector', sector,
      'category', category,
      'source', source,
      'adminUnitName', admin_unit_name,
      'lng', round(lng::numeric, 6),
      'lat', round(lat::numeric, 6)
    ) order by name asc, id asc) from samples), '[]'::jsonb)
  into total_count, categories_arr, sectors_arr, samples_arr;

  return jsonb_build_object(
    'scope', scope_label,
    'sectorFilter', clean_sector,
    'categoryFilter', clean_category,
    'queryFilter', clean_query,
    'total', total_count,
    'bySector', sectors_arr,
    'byCategory', categories_arr,
    'samplePois', samples_arr
  );
end;
$$;

revoke all on function public.get_poi_summary(uuid, double precision, double precision, double precision, double precision, text, text, text)
  from public, anon, authenticated;
grant execute on function public.get_poi_summary(uuid, double precision, double precision, double precision, double precision, text, text, text)
  to authenticated, service_role;

drop function if exists public.analyze_buffer_zone(double precision, double precision, double precision, text, date);

create or replace function public.analyze_buffer_zone(
  p_lng double precision,
  p_lat double precision,
  p_radius_meters double precision default 2000,
  p_category text default null,
  p_as_of_date date default current_date,
  p_sector text default null
)
returns jsonb
language plpgsql
stable
security invoker
set search_path = extensions, pg_catalog
as $$
declare
  v_radius_m double precision := greatest(100.0, least(coalesce(p_radius_meters, 2000.0), 25000.0));
  v_clean_category text := nullif(btrim(coalesce(p_category, '')), '');
  v_clean_sector text := nullif(btrim(coalesce(p_sector, '')), '');
  v_effective_date date := coalesce(p_as_of_date, current_date);
  v_center_geog geography;
  v_buffer_geog geography;
  v_buffer_geom geometry;
  v_buffer_area_m2 double precision;
  v_area_km2 numeric;
  v_total_pois bigint := 0;
  v_categories_arr jsonb := '[]'::jsonb;
  v_sectors_arr jsonb := '[]'::jsonb;
  v_nearest_arr jsonb := '[]'::jsonb;
  v_spatial_level text := null;
  v_intersecting_count integer := 0;
  v_covered_area_km2 numeric := 0;
  v_land_coverage_pct numeric := 0;
  v_est_pop bigint := null;
  v_pop_density numeric := null;
  v_est_hh bigint := null;
  v_est_income numeric := null;
  v_demo_period_start date := null;
  v_demo_period_end date := null;
  v_demo_source text := null;
  v_inc_period_start date := null;
  v_inc_period_end date := null;
  v_inc_source text := null;
  v_intersecting_units_arr jsonb := '[]'::jsonb;
  v_demographics_obj jsonb;
  v_h3_period date := null;
  v_h3_source text := null;
  v_h3_target_res smallint := null;
  v_h3_res smallint := null;
  v_h3_summary_obj jsonb;
begin
  if p_lng is null or p_lat is null
    or not (p_lng between -180 and 180 and p_lat between -90 and 90) then
    raise exception 'Invalid coordinates' using errcode = '22023';
  end if;

  v_center_geog := st_setsrid(st_makepoint(p_lng, p_lat), 4326)::geography;
  v_buffer_geog := st_buffer(v_center_geog, v_radius_m, 16);
  v_buffer_geom := v_buffer_geog::geometry;
  v_buffer_area_m2 := greatest(st_area(v_buffer_geog), 1.0);
  v_area_km2 := round((pi() * power(v_radius_m / 1000.0, 2))::numeric, 3);

  with in_buffer as (
    select
      p.id,
      p.name,
      p.category,
      coalesce(p.sector, 'other') as sector,
      p.source,
      nullif(p.attributes->>'address', '') as address,
      p.admin_unit_id,
      u.name as admin_unit_name,
      st_x(p.geom) as lng,
      st_y(p.geom) as lat,
      st_distance(p.geom::geography, v_center_geog) as distance_m
    from public.pois p
    left join public.admin_units u on u.id = p.admin_unit_id
    where p.geom && v_buffer_geom
      and st_dwithin(p.geom::geography, v_center_geog, v_radius_m)
      and (v_clean_sector is null or lower(coalesce(p.sector, '')) = lower(v_clean_sector))
      and (v_clean_category is null or lower(p.category) = lower(v_clean_category))
  ),
  cat_counts as (
    select ib.category, count(*)::bigint as total
    from in_buffer ib
    group by ib.category
    order by total desc, ib.category asc
    limit 20
  ),
  sec_counts as (
    select ib.sector, count(*)::bigint as total
    from in_buffer ib
    group by ib.sector
    order by total desc, ib.sector asc
  ),
  nearest as (
    select
      ib.id, ib.name, ib.category, ib.sector, ib.source, ib.address,
      ib.admin_unit_id, ib.admin_unit_name, ib.lng, ib.lat, ib.distance_m
    from in_buffer ib
    order by ib.distance_m asc, ib.name asc
    limit 12
  )
  select
    (select count(*) from in_buffer),
    coalesce(
      (select jsonb_agg(jsonb_build_object('category', cc.category, 'count', cc.total) order by cc.total desc, cc.category asc) from cat_counts cc),
      '[]'::jsonb
    ),
    coalesce(
      (select jsonb_agg(jsonb_build_object('sector', sc.sector, 'count', sc.total) order by sc.total desc, sc.sector asc) from sec_counts sc),
      '[]'::jsonb
    ),
    coalesce(
      (
        select jsonb_agg(
          jsonb_build_object(
            'id', n.id, 'name', n.name, 'sector', n.sector, 'category', n.category,
            'source', n.source, 'address', n.address, 'adminUnitId', n.admin_unit_id,
            'adminUnitName', n.admin_unit_name, 'lng', round(n.lng::numeric, 6),
            'lat', round(n.lat::numeric, 6), 'distanceMeters', round(n.distance_m::numeric, 0)
          )
          order by n.distance_m asc, n.name asc
        )
        from nearest n
      ),
      '[]'::jsonb
    )
  into v_total_pois, v_categories_arr, v_sectors_arr, v_nearest_arr;

  select u.level
  into v_spatial_level
  from public.admin_units u
  where u.valid_during @> v_effective_date
    and u.geom && v_buffer_geom
    and st_intersects(u.geom, v_buffer_geom)
  order by case u.level when 'commune' then 1 when 'district' then 2 else 3 end
  limit 1;

  if v_spatial_level is not null then
    with raw_hits as (
      select
        u.id, u.code, u.name, u.level, p.name as parent_name,
        st_xmin(u.geom) as west, st_ymin(u.geom) as south, st_xmax(u.geom) as east, st_ymax(u.geom) as north,
        ua.unit_area_m2,
        case
          when st_coveredby(u.geom, v_buffer_geom) then ua.unit_area_m2
          when st_coveredby(v_buffer_geom, u.geom) then v_buffer_area_m2
          else st_area(st_intersection(st_makevalid(u.geom), v_buffer_geom)::geography)
        end as inter_area_m2,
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
      cross join lateral (select st_area(u.geom::geography) as unit_area_m2) ua
      where u.valid_during @> v_effective_date
        and u.level = v_spatial_level
        and u.geom && v_buffer_geom
        and st_intersects(u.geom, v_buffer_geom)
    ),
    unit_slices as (
      select
        h.id, h.code, h.name, h.level, h.parent_name,
        h.west, h.south, h.east, h.north,
        h.unit_area_m2, h.inter_area_m2,
        least(1.0::double precision, greatest(0.0::double precision, h.inter_area_m2 / nullif(h.unit_area_m2, 0))) as overlap_ratio,
        least(1.0::double precision, greatest(0.0::double precision, h.inter_area_m2 / nullif(v_buffer_area_m2, 0))) as buffer_share,
        d_pop.population, d_pop.period_start as pop_period_start, d_pop.period_end as pop_period_end, d_pop.source as pop_source,
        d_hh.households, d_hh.period_start as hh_period_start, d_hh.period_end as hh_period_end, d_hh.source as hh_source,
        d_inc.income_per_capita_monthly_vnd as income_vnd, d_inc.period_start as inc_period_start, d_inc.period_end as inc_period_end, d_inc.source as inc_source
      from raw_hits h
      left join lateral (
        select dt.population, dt.period_start, dt.period_end, dt.source
        from public.demographics_timeseries dt
        where (dt.admin_unit_id = h.id or (h.pred_1to1_id is not null and dt.admin_unit_id = h.pred_1to1_id))
          and dt.population is not null
        order by (dt.admin_unit_id = h.id) desc, (dt.period_start <= v_effective_date) desc, dt.period_end desc, dt.period_start desc, dt.source asc
        limit 1
      ) d_pop on true
      left join lateral (
        select dt.households, dt.period_start, dt.period_end, dt.source
        from public.demographics_timeseries dt
        where (dt.admin_unit_id = h.id or (h.pred_1to1_id is not null and dt.admin_unit_id = h.pred_1to1_id))
          and dt.households is not null
        order by (dt.admin_unit_id = h.id) desc, (dt.period_start <= v_effective_date) desc, dt.period_end desc, dt.period_start desc, dt.source asc
        limit 1
      ) d_hh on true
      left join lateral (
        select dt.income_per_capita_monthly_vnd, dt.period_start, dt.period_end, dt.source
        from public.demographics_timeseries dt
        where (dt.admin_unit_id = h.id or (h.pred_1to1_id is not null and dt.admin_unit_id = h.pred_1to1_id))
          and dt.income_per_capita_monthly_vnd is not null
        order by (dt.admin_unit_id = h.id) desc, (dt.period_start <= v_effective_date) desc, dt.period_end desc, dt.period_start desc, dt.source asc
        limit 1
      ) d_inc on true
      where h.inter_area_m2 > 0
    ),
    top_units as (
      select us.* from unit_slices us order by us.inter_area_m2 desc, us.name asc limit 12
    ),
    lead_pop_meta as (
      select us.pop_period_start, us.pop_period_end, us.pop_source from unit_slices us where us.population is not null order by us.inter_area_m2 desc, us.name asc limit 1
    ),
    lead_inc_meta as (
      select us.inc_period_start, us.inc_period_end, us.inc_source from unit_slices us where us.income_vnd is not null order by us.inter_area_m2 desc, us.name asc limit 1
    )
    select
      count(*)::integer,
      round((coalesce(sum(s.inter_area_m2), 0) / 1000000.0)::numeric, 3),
      least(100.0, round((coalesce(sum(s.buffer_share), 0) * 100.0)::numeric, 1)),
      case when count(s.population) > 0 then round(sum(s.population::numeric * s.overlap_ratio::numeric))::bigint else null end,
      case when count(s.households) > 0 then round(sum(s.households::numeric * s.overlap_ratio::numeric))::bigint else null end,
      case
        when sum(case when s.income_vnd is not null and s.population is not null and s.population > 0 then s.population::numeric * s.overlap_ratio::numeric else 0 end) > 0
          then round(
            sum(case when s.income_vnd is not null and s.population is not null and s.population > 0 then s.income_vnd * s.population::numeric * s.overlap_ratio::numeric else 0 end)
            / sum(case when s.income_vnd is not null and s.population is not null and s.population > 0 then s.population::numeric * s.overlap_ratio::numeric else 0 end)
          )
        when sum(case when s.income_vnd is not null then s.inter_area_m2::numeric else 0 end) > 0
          then round(
            sum(case when s.income_vnd is not null then s.income_vnd * s.inter_area_m2::numeric else 0 end)
            / sum(case when s.income_vnd is not null then s.inter_area_m2::numeric else 0 end)
          )
        else null
      end,
      (select lpm.pop_period_start from lead_pop_meta lpm),
      (select lpm.pop_period_end from lead_pop_meta lpm),
      (select lpm.pop_source from lead_pop_meta lpm),
      (select lim.inc_period_start from lead_inc_meta lim),
      (select lim.inc_period_end from lead_inc_meta lim),
      (select lim.inc_source from lead_inc_meta lim),
      coalesce(
        (
          select jsonb_agg(
            jsonb_build_object(
              'id', t.id, 'code', t.code, 'name', t.name, 'level', t.level, 'parentName', t.parent_name,
              'bounds', jsonb_build_array(round(t.west::numeric, 6), round(t.south::numeric, 6), round(t.east::numeric, 6), round(t.north::numeric, 6)),
              'unitAreaKm2', round((t.unit_area_m2 / 1000000.0)::numeric, 3),
              'intersectionAreaKm2', round((t.inter_area_m2 / 1000000.0)::numeric, 3),
              'unitOverlapPct', round((t.overlap_ratio * 100.0)::numeric, 1),
              'bufferSharePct', round((t.buffer_share * 100.0)::numeric, 1),
              'population', t.population,
              'estimatedPopulation', case when t.population is not null then round(t.population::numeric * t.overlap_ratio::numeric)::bigint else null end,
              'estimatedHouseholds', case when t.households is not null then round(t.households::numeric * t.overlap_ratio::numeric)::bigint else null end,
              'incomePerCapitaMonthlyVnd', t.income_vnd,
              'periodStart', coalesce(t.pop_period_start, t.inc_period_start, t.hh_period_start),
              'periodEnd', coalesce(t.pop_period_end, t.inc_period_end, t.hh_period_end),
              'source', coalesce(t.pop_source, t.inc_source, t.hh_source)
            )
            order by t.inter_area_m2 desc, t.name asc
          )
          from top_units t
        ),
        '[]'::jsonb
      )
    into
      v_intersecting_count, v_covered_area_km2, v_land_coverage_pct, v_est_pop, v_est_hh, v_est_income,
      v_demo_period_start, v_demo_period_end, v_demo_source, v_inc_period_start, v_inc_period_end, v_inc_source,
      v_intersecting_units_arr
    from unit_slices s;
  end if;

  if v_est_pop is not null and v_covered_area_km2 > 0 then
    v_pop_density := round((v_est_pop::numeric / v_covered_area_km2), 1);
  end if;

  v_demographics_obj := jsonb_build_object(
    'spatialLevel', v_spatial_level,
    'intersectingUnitCount', v_intersecting_count,
    'coveredAreaKm2', v_covered_area_km2,
    'landCoveragePct', v_land_coverage_pct,
    'estimatedPopulation', v_est_pop,
    'populationDensityPerKm2', v_pop_density,
    'estimatedHouseholds', v_est_hh,
    'estimatedIncomeMonthlyVnd', v_est_income,
    'periodStart', v_demo_period_start,
    'periodEnd', v_demo_period_end,
    'source', v_demo_source,
    'incomePeriodStart', v_inc_period_start,
    'incomePeriodEnd', v_inc_period_end,
    'incomeSource', v_inc_source,
    'intersectingUnits', v_intersecting_units_arr
  );

  select max(g.period_start) into v_h3_period from public.h3_market_grid g;

  if v_h3_period is not null then
    v_h3_target_res := case when v_radius_m <= 1200 then 9 when v_radius_m <= 6000 then 8 else 7 end;

    select g.source into v_h3_source
    from public.h3_market_grid g
    where g.period_start = v_h3_period
    order by (g.source = 'webgis_h3_v2') desc, g.source asc
    limit 1;

    select sub.resolution into v_h3_res
    from (
      select distinct g.resolution
      from public.h3_market_grid g
      where g.period_start = v_h3_period
        and (v_h3_source is null or g.source = v_h3_source)
    ) sub
    order by abs(sub.resolution - v_h3_target_res), sub.resolution desc
    limit 1;

    select jsonb_build_object(
      'periodStart', v_h3_period,
      'source', v_h3_source,
      'resolution', v_h3_res,
      'cellCount', count(*)::bigint,
      'totalPoiMetric', coalesce(sum(public.extract_h3_metric_value(g.metrics, 'poiCount')), 0),
      'avgPoiMetric', round(coalesce(avg(public.extract_h3_metric_value(g.metrics, 'poiCount')), 0)::numeric, 2),
      'totalPopulationEst', case
        when count(public.extract_h3_metric_value(g.metrics, 'populationEst')) > 0
          then round(sum(public.extract_h3_metric_value(g.metrics, 'populationEst'))::numeric)::bigint
        else null
      end
    )
    into v_h3_summary_obj
    from public.h3_market_grid g
    where g.period_start = v_h3_period
      and (v_h3_source is null or g.source = v_h3_source)
      and (v_h3_res is null or g.resolution = v_h3_res)
      and g.geom && v_buffer_geom
      and st_intersects(g.geom, v_buffer_geom);
  else
    v_h3_summary_obj := jsonb_build_object(
      'periodStart', null, 'source', null, 'resolution', null, 'cellCount', 0,
      'totalPoiMetric', 0, 'avgPoiMetric', 0, 'totalPopulationEst', null
    );
  end if;

  return jsonb_build_object(
    'center', jsonb_build_array(round(p_lng::numeric, 6), round(p_lat::numeric, 6)),
    'asOfDate', v_effective_date,
    'radiusMeters', round(v_radius_m::numeric, 0),
    'areaKm2', v_area_km2,
    'sectorFilter', v_clean_sector,
    'categoryFilter', v_clean_category,
    'totalPois', v_total_pois,
    'densityPerKm2', case when v_area_km2 > 0 then round((v_total_pois::numeric / v_area_km2), 2) else 0 end,
    'poisPer10kPop', case when v_est_pop is not null and v_est_pop > 0 then round((v_total_pois::numeric * 10000.0) / v_est_pop::numeric, 2) else null end,
    'bySector', v_sectors_arr,
    'byCategory', v_categories_arr,
    'nearestPois', v_nearest_arr,
    'demographics', v_demographics_obj,
    'h3Summary', v_h3_summary_obj
  );
end;
$$;

revoke all on function public.analyze_buffer_zone(double precision, double precision, double precision, text, date, text)
  from public, anon, authenticated;
grant execute on function public.analyze_buffer_zone(double precision, double precision, double precision, text, date, text)
  to authenticated, service_role;

drop function if exists public.analyze_multi_ring_buffer(double precision, double precision, double precision[], text, date);

create or replace function public.analyze_multi_ring_buffer(
  p_lng double precision,
  p_lat double precision,
  p_radii_meters double precision[] default array[500, 1000, 3000, 5000],
  p_category text default null,
  p_as_of_date date default current_date,
  p_sector text default null
)
returns jsonb
language plpgsql
stable
security invoker
set search_path = extensions, pg_catalog
as $$
declare
  v_clean_category text := nullif(btrim(coalesce(p_category, '')), '');
  v_clean_sector text := nullif(btrim(coalesce(p_sector, '')), '');
  v_effective_date date := coalesce(p_as_of_date, current_date);
  v_clean_radii double precision[];
  v_max_radius double precision;
  v_center_geog geography;
  v_outer_geog geography;
  v_outer_geom geometry;
  v_outer_area_m2 double precision;
  v_spatial_level text := null;
  v_demo_period_start date := null;
  v_demo_period_end date := null;
  v_demo_source text := null;
  v_inc_period_start date := null;
  v_inc_period_end date := null;
  v_inc_source text := null;
  v_rings_arr jsonb := '[]'::jsonb;
  v_outer_units_arr jsonb := '[]'::jsonb;
begin
  if p_lng is null or p_lat is null
    or not (p_lng between -180 and 180 and p_lat between -90 and 90) then
    raise exception 'Invalid coordinates' using errcode = '22023';
  end if;

  select array_agg(dedup.r order by dedup.r asc)
  into v_clean_radii
  from (
    select distinct round(greatest(100.0, least(raw_r, 25000.0))::numeric, 0)::double precision as r
    from unnest(coalesce(p_radii_meters, array[500, 1000, 3000, 5000]::double precision[])) as raw_r
    where raw_r is not null and raw_r > 0
    order by 1 asc
    limit 6
  ) dedup;

  if v_clean_radii is null or array_length(v_clean_radii, 1) is null then
    v_clean_radii := array[500, 1000, 3000, 5000]::double precision[];
  end if;

  v_max_radius := v_clean_radii[array_length(v_clean_radii, 1)];
  v_center_geog := st_setsrid(st_makepoint(p_lng, p_lat), 4326)::geography;
  v_outer_geog := st_buffer(v_center_geog, v_max_radius, 16);
  v_outer_geom := v_outer_geog::geometry;
  v_outer_area_m2 := greatest(st_area(v_outer_geog), 1.0);

  select u.level into v_spatial_level
  from public.admin_units u
  where u.valid_during @> v_effective_date
    and u.geom && v_outer_geom
    and st_intersects(u.geom, v_outer_geom)
  order by case u.level when 'commune' then 1 when 'district' then 2 else 3 end
  limit 1;

  with ring_defs as materialized (
    select
      rd.ord::integer as ord,
      coalesce(lag(rd.radius_m) over (order by rd.ord), 0.0) as inner_radius_m,
      rd.radius_m as outer_radius_m,
      bg.geog::geometry as ring_geom,
      greatest(st_area(bg.geog), 1.0) as ring_area_m2,
      round((pi() * power(rd.radius_m / 1000.0, 2))::numeric, 3) as cum_area_km2
    from unnest(v_clean_radii) with ordinality as rd(radius_m, ord)
    cross join lateral (select st_buffer(v_center_geog, rd.radius_m, 16) as geog) bg
  ),
  outer_pois as materialized (
    select p.id, p.category, st_distance(p.geom::geography, v_center_geog) as distance_m
    from public.pois p
    where p.geom && v_outer_geom
      and st_dwithin(p.geom::geography, v_center_geog, v_max_radius)
      and (v_clean_sector is null or lower(coalesce(p.sector, '')) = lower(v_clean_sector))
      and (v_clean_category is null or lower(p.category) = lower(v_clean_category))
  ),
  outer_units_raw as (
    select
      u.id, u.code, u.name, u.level, p.name as parent_name,
      st_xmin(u.geom) as west, st_ymin(u.geom) as south, st_xmax(u.geom) as east, st_ymax(u.geom) as north,
      u.geom, st_makevalid(u.geom) as valid_geom, st_area(u.geom::geography) as unit_area_m2,
      (
        select l.from_unit_id from public.admin_lineage l
        join public.admin_units f on f.id = l.from_unit_id and f.level = u.level
        where l.to_unit_id = u.id
          and (select count(*) from public.admin_lineage li where li.to_unit_id = u.id) = 1
          and (select count(*) from public.admin_lineage lo where lo.from_unit_id = l.from_unit_id) = 1
        limit 1
      ) as pred_1to1_id
    from public.admin_units u
    left join public.admin_units p on p.id = u.parent_id
    where v_spatial_level is not null and u.valid_during @> v_effective_date and u.level = v_spatial_level
      and u.geom && v_outer_geom and st_intersects(u.geom, v_outer_geom)
  ),
  outer_units as materialized (
    select
      r.id, r.code, r.name, r.level, r.parent_name, r.west, r.south, r.east, r.north,
      r.geom, r.valid_geom, r.unit_area_m2,
      case
        when st_coveredby(r.geom, v_outer_geom) then r.unit_area_m2
        when st_coveredby(v_outer_geom, r.geom) then v_outer_area_m2
        else st_area(st_intersection(r.valid_geom, v_outer_geom)::geography)
      end as outer_inter_area_m2,
      d_pop.population, d_pop.period_start as pop_period_start, d_pop.period_end as pop_period_end, d_pop.source as pop_source,
      d_hh.households, d_hh.period_start as hh_period_start, d_hh.period_end as hh_period_end, d_hh.source as hh_source,
      d_inc.income_per_capita_monthly_vnd as income_vnd, d_inc.period_start as inc_period_start, d_inc.period_end as inc_period_end, d_inc.source as inc_source
    from outer_units_raw r
    left join lateral (
      select dt.population, dt.period_start, dt.period_end, dt.source from public.demographics_timeseries dt
      where (dt.admin_unit_id = r.id or (r.pred_1to1_id is not null and dt.admin_unit_id = r.pred_1to1_id)) and dt.population is not null
      order by (dt.admin_unit_id = r.id) desc, (dt.period_start <= v_effective_date) desc, dt.period_end desc, dt.period_start desc, dt.source asc limit 1
    ) d_pop on true
    left join lateral (
      select dt.households, dt.period_start, dt.period_end, dt.source from public.demographics_timeseries dt
      where (dt.admin_unit_id = r.id or (r.pred_1to1_id is not null and dt.admin_unit_id = r.pred_1to1_id)) and dt.households is not null
      order by (dt.admin_unit_id = r.id) desc, (dt.period_start <= v_effective_date) desc, dt.period_end desc, dt.period_start desc, dt.source asc limit 1
    ) d_hh on true
    left join lateral (
      select dt.income_per_capita_monthly_vnd, dt.period_start, dt.period_end, dt.source from public.demographics_timeseries dt
      where (dt.admin_unit_id = r.id or (r.pred_1to1_id is not null and dt.admin_unit_id = r.pred_1to1_id)) and dt.income_per_capita_monthly_vnd is not null
      order by (dt.admin_unit_id = r.id) desc, (dt.period_start <= v_effective_date) desc, dt.period_end desc, dt.period_start desc, dt.source asc limit 1
    ) d_inc on true
  ),
  ring_demo_slices as (
    select
      rd.ord, ou.id, ou.population, ou.households, ou.income_vnd, inter.inter_area_m2,
      least(1.0::double precision, greatest(0.0::double precision, inter.inter_area_m2 / nullif(ou.unit_area_m2, 0))) as overlap_ratio
    from ring_defs rd
    join outer_units ou on ou.geom && rd.ring_geom and st_intersects(ou.geom, rd.ring_geom)
    cross join lateral (
      select case
        when st_coveredby(ou.geom, rd.ring_geom) then ou.unit_area_m2
        when st_coveredby(rd.ring_geom, ou.geom) then rd.ring_area_m2
        else st_area(st_intersection(ou.valid_geom, rd.ring_geom)::geography)
      end as inter_area_m2
    ) inter
    where inter.inter_area_m2 > 0
  ),
  ring_cum as (
    select
      rd.ord, rd.inner_radius_m, rd.outer_radius_m, rd.cum_area_km2,
      (select count(*)::bigint from outer_pois op where op.distance_m <= rd.outer_radius_m) as cum_pois,
      coalesce(ds.covered_area_m2, 0.0) as cum_covered_area_m2,
      ds.cum_pop, ds.cum_hh, ds.cum_inc_pop_num, ds.cum_inc_pop_den, ds.cum_inc_area_num, ds.cum_inc_area_den,
      coalesce(
        (
          select jsonb_agg(jsonb_build_object('category', tc.category, 'count', tc.cnt) order by tc.cnt desc, tc.category asc)
          from (
            select op.category, count(*)::bigint as cnt from outer_pois op
            where op.distance_m > rd.inner_radius_m and op.distance_m <= rd.outer_radius_m
            group by op.category order by cnt desc, op.category asc limit 4
          ) tc
        ),
        '[]'::jsonb
      ) as band_top_categories
    from ring_defs rd
    left join lateral (
      select
        sum(s.inter_area_m2) as covered_area_m2,
        case when count(s.population) > 0 then round(sum(s.population::numeric * s.overlap_ratio::numeric))::bigint else null end as cum_pop,
        case when count(s.households) > 0 then round(sum(s.households::numeric * s.overlap_ratio::numeric))::bigint else null end as cum_hh,
        coalesce(sum(case when s.income_vnd is not null and s.population is not null and s.population > 0 then s.income_vnd * s.population::numeric * s.overlap_ratio::numeric else 0 end), 0) as cum_inc_pop_num,
        coalesce(sum(case when s.income_vnd is not null and s.population is not null and s.population > 0 then s.population::numeric * s.overlap_ratio::numeric else 0 end), 0) as cum_inc_pop_den,
        coalesce(sum(case when s.income_vnd is not null then s.income_vnd * s.inter_area_m2::numeric else 0 end), 0) as cum_inc_area_num,
        coalesce(sum(case when s.income_vnd is not null then s.inter_area_m2::numeric else 0 end), 0) as cum_inc_area_den
      from ring_demo_slices s where s.ord = rd.ord
    ) ds on true
  ),
  ring_with_band as (
    select
      rc.*,
      round((rc.cum_area_km2 - coalesce(lag(rc.cum_area_km2) over (order by rc.ord), 0))::numeric, 3) as band_area_km2,
      greatest(0::bigint, rc.cum_pois - coalesce(lag(rc.cum_pois) over (order by rc.ord), 0::bigint)) as band_pois,
      greatest(0.0, rc.cum_covered_area_m2 - coalesce(lag(rc.cum_covered_area_m2) over (order by rc.ord), 0.0)) as band_covered_area_m2,
      case when rc.cum_pop is not null then greatest(0::bigint, rc.cum_pop - coalesce(lag(rc.cum_pop) over (order by rc.ord), 0::bigint)) else null end as band_pop,
      case when rc.cum_hh is not null then greatest(0::bigint, rc.cum_hh - coalesce(lag(rc.cum_hh) over (order by rc.ord), 0::bigint)) else null end as band_hh,
      case when rc.cum_inc_pop_den > 0 then round(rc.cum_inc_pop_num / rc.cum_inc_pop_den) when rc.cum_inc_area_den > 0 then round(rc.cum_inc_area_num / rc.cum_inc_area_den) else null end as cum_income,
      case
        when (rc.cum_inc_pop_den - coalesce(lag(rc.cum_inc_pop_den) over (order by rc.ord), 0)) > 0
          then round((rc.cum_inc_pop_num - coalesce(lag(rc.cum_inc_pop_num) over (order by rc.ord), 0)) / (rc.cum_inc_pop_den - coalesce(lag(rc.cum_inc_pop_den) over (order by rc.ord), 0)))
        when (rc.cum_inc_area_den - coalesce(lag(rc.cum_inc_area_den) over (order by rc.ord), 0)) > 0
          then round((rc.cum_inc_area_num - coalesce(lag(rc.cum_inc_area_num) over (order by rc.ord), 0)) / (rc.cum_inc_area_den - coalesce(lag(rc.cum_inc_area_den) over (order by rc.ord), 0)))
        else null
      end as band_income
    from ring_cum rc
  ),
  top_outer_units as (
    select
      ou.*,
      least(1.0::double precision, greatest(0.0::double precision, ou.outer_inter_area_m2 / nullif(ou.unit_area_m2, 0))) as overlap_ratio,
      least(1.0::double precision, greatest(0.0::double precision, ou.outer_inter_area_m2 / nullif(v_outer_area_m2, 0))) as buffer_share
    from outer_units ou where ou.outer_inter_area_m2 > 0 order by ou.outer_inter_area_m2 desc, ou.name asc limit 12
  ),
  lead_pop_meta as (
    select ou.pop_period_start, ou.pop_period_end, ou.pop_source from outer_units ou where ou.population is not null and ou.outer_inter_area_m2 > 0 order by ou.outer_inter_area_m2 desc, ou.name asc limit 1
  ),
  lead_inc_meta as (
    select ou.inc_period_start, ou.inc_period_end, ou.inc_source from outer_units ou where ou.income_vnd is not null and ou.outer_inter_area_m2 > 0 order by ou.outer_inter_area_m2 desc, ou.name asc limit 1
  )
  select
    (select lpm.pop_period_start from lead_pop_meta lpm),
    (select lpm.pop_period_end from lead_pop_meta lpm),
    (select lpm.pop_source from lead_pop_meta lpm),
    (select lim.inc_period_start from lead_inc_meta lim),
    (select lim.inc_period_end from lead_inc_meta lim),
    (select lim.inc_source from lead_inc_meta lim),
    coalesce(
      (
        select jsonb_agg(
          jsonb_build_object(
            'innerRadiusMeters', round(rb.inner_radius_m::numeric, 0),
            'radiusMeters', round(rb.outer_radius_m::numeric, 0),
            'cumulative', jsonb_build_object(
              'areaKm2', rb.cum_area_km2, 'totalPois', rb.cum_pois,
              'densityPerKm2', case when rb.cum_area_km2 > 0 then round((rb.cum_pois::numeric / rb.cum_area_km2), 2) else 0 end,
              'poisPer10kPop', case when rb.cum_pop is not null and rb.cum_pop > 0 then round((rb.cum_pois::numeric * 10000.0) / rb.cum_pop::numeric, 2) else null end,
              'estimatedPopulation', rb.cum_pop,
              'populationDensityPerKm2', case when rb.cum_pop is not null and rb.cum_covered_area_m2 > 0 then round((rb.cum_pop::numeric / (rb.cum_covered_area_m2::numeric / 1000000.0)), 1) else null end,
              'estimatedHouseholds', rb.cum_hh, 'estimatedIncomeMonthlyVnd', rb.cum_income
            ),
            'band', jsonb_build_object(
              'areaKm2', rb.band_area_km2, 'totalPois', rb.band_pois,
              'densityPerKm2', case when rb.band_area_km2 > 0 then round((rb.band_pois::numeric / rb.band_area_km2), 2) else 0 end,
              'poisPer10kPop', case when rb.band_pop is not null and rb.band_pop > 0 then round((rb.band_pois::numeric * 10000.0) / rb.band_pop::numeric, 2) else null end,
              'estimatedPopulation', rb.band_pop,
              'populationDensityPerKm2', case when rb.band_pop is not null and rb.band_covered_area_m2 > 0 then round((rb.band_pop::numeric / (rb.band_covered_area_m2::numeric / 1000000.0)), 1) else null end,
              'estimatedHouseholds', rb.band_hh, 'estimatedIncomeMonthlyVnd', rb.band_income
            ),
            'topCategories', rb.band_top_categories
          )
          order by rb.ord asc
        )
        from ring_with_band rb
      ),
      '[]'::jsonb
    ),
    coalesce(
      (
        select jsonb_agg(
          jsonb_build_object(
            'id', t.id, 'code', t.code, 'name', t.name, 'level', t.level, 'parentName', t.parent_name,
            'bounds', jsonb_build_array(round(t.west::numeric, 6), round(t.south::numeric, 6), round(t.east::numeric, 6), round(t.north::numeric, 6)),
            'unitAreaKm2', round((t.unit_area_m2 / 1000000.0)::numeric, 3),
            'intersectionAreaKm2', round((t.outer_inter_area_m2 / 1000000.0)::numeric, 3),
            'unitOverlapPct', round((t.overlap_ratio * 100.0)::numeric, 1),
            'bufferSharePct', round((t.buffer_share * 100.0)::numeric, 1),
            'population', t.population,
            'estimatedPopulation', case when t.population is not null then round(t.population::numeric * t.overlap_ratio::numeric)::bigint else null end,
            'estimatedHouseholds', case when t.households is not null then round(t.households::numeric * t.overlap_ratio::numeric)::bigint else null end,
            'incomePerCapitaMonthlyVnd', t.income_vnd,
            'periodStart', coalesce(t.pop_period_start, t.inc_period_start, t.hh_period_start),
            'periodEnd', coalesce(t.pop_period_end, t.inc_period_end, t.hh_period_end),
            'source', coalesce(t.pop_source, t.inc_source, t.hh_source)
          )
          order by t.outer_inter_area_m2 desc, t.name asc
        )
        from top_outer_units t
      ),
      '[]'::jsonb
    )
  into v_demo_period_start, v_demo_period_end, v_demo_source, v_inc_period_start, v_inc_period_end, v_inc_source, v_rings_arr, v_outer_units_arr;

  return jsonb_build_object(
    'center', jsonb_build_array(round(p_lng::numeric, 6), round(p_lat::numeric, 6)),
    'asOfDate', v_effective_date,
    'sectorFilter', v_clean_sector,
    'categoryFilter', v_clean_category,
    'radiiMeters', coalesce((select jsonb_agg(round(u.r::numeric, 0) order by u.ord asc) from unnest(v_clean_radii) with ordinality as u(r, ord)), '[]'::jsonb),
    'spatialLevel', v_spatial_level,
    'demographicsPeriodStart', v_demo_period_start,
    'demographicsPeriodEnd', v_demo_period_end,
    'demographicsSource', v_demo_source,
    'incomePeriodStart', v_inc_period_start,
    'incomePeriodEnd', v_inc_period_end,
    'incomeSource', v_inc_source,
    'rings', v_rings_arr,
    'outerIntersectingUnits', v_outer_units_arr
  );
end;
$$;

revoke all on function public.analyze_multi_ring_buffer(double precision, double precision, double precision[], text, date, text)
  from public, anon, authenticated;
grant execute on function public.analyze_multi_ring_buffer(double precision, double precision, double precision[], text, date, text)
  to authenticated, service_role;

drop function if exists public.rank_market_units(date, text, uuid, text, bigint, numeric, text, integer);

create or replace function public.rank_market_units(
  p_as_of_date date default current_date,
  p_level text default 'province',
  p_parent_id uuid default null,
  p_poi_category text default null,
  p_min_population bigint default null,
  p_min_income numeric default null,
  p_sort_by text default 'population_desc',
  p_limit integer default 10,
  p_poi_sector text default null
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
  clean_sector text := nullif(btrim(coalesce(p_poi_sector, '')), '');
  clean_sort text := coalesce(nullif(btrim(coalesce(p_sort_by, '')), ''), 'population_desc');
  row_limit integer := greatest(1, least(coalesce(p_limit, 10), 20));
  items_arr jsonb := '[]'::jsonb;
begin
  if clean_level is not null and clean_level not in ('province', 'district', 'commune') then
    raise exception 'Invalid administrative level' using errcode = '22023';
  end if;

  if clean_sort not in ('population_desc', 'income_desc', 'pois_desc', 'pois_asc', 'underserved_desc') then
    raise exception 'Invalid sort_by option' using errcode = '22023';
  end if;

  with target_units as (
    select
      u.id, u.code, u.name, u.level, u.parent_id, p.name as parent_name, r.name as region_name, u.geom,
      st_xmin(u.geom) as west, st_ymin(u.geom) as south, st_xmax(u.geom) as east, st_ymax(u.geom) as north,
      u.source as admin_source
    from public.admin_units u
    left join public.admin_units p on p.id = u.parent_id
    left join public.admin_regions r on r.id = u.region_id
    where u.valid_during @> effective_date
      and (clean_level is null or u.level = clean_level)
      and (p_parent_id is null or u.parent_id = p_parent_id)
  ),
  enriched as (
    select
      u.id, u.code, u.name, u.level, u.parent_id, u.parent_name, u.region_name,
      u.west, u.south, u.east, u.north, u.admin_source,
      d.population, d.households, d.income_per_capita_monthly_vnd as income_vnd,
      d.period_start, d.period_end, d.source as demo_source,
      (
        select count(*)::bigint
        from public.pois poi
        where (clean_sector is null or lower(coalesce(poi.sector, '')) = lower(clean_sector))
          and (clean_category is null or lower(poi.category) = lower(clean_category))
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
      select dt.population, dt.households, dt.income_per_capita_monthly_vnd, dt.period_start, dt.period_end, dt.source
      from public.demographics_timeseries dt
      where dt.admin_unit_id = u.id
      order by dt.period_end desc, dt.period_start desc, dt.source asc
      limit 1
    ) d on true
  ),
  scored as (
    select
      e.*,
      case when e.population is not null and e.population > 0 then round((e.poi_count::numeric * 10000.0) / e.population::numeric, 2) else null end as pois_per_10k_pop,
      case when e.population is not null and e.population > 0 then (e.population::numeric * coalesce(e.income_vnd, 1000000::numeric)) / (e.poi_count::numeric + 1.0) else 0 end as underserved_score
    from enriched e
    where (p_min_population is null or (e.population is not null and e.population >= p_min_population))
      and (p_min_income is null or (e.income_vnd is not null and e.income_vnd >= p_min_income))
  ),
  ranked as (
    select * from scored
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
    'id', id, 'code', code, 'name', name, 'level', level, 'parentId', parent_id, 'parentName', parent_name,
    'regionName', region_name,
    'bounds', jsonb_build_array(round(west::numeric, 6), round(south::numeric, 6), round(east::numeric, 6), round(north::numeric, 6)),
    'population', population, 'households', households, 'incomePerCapitaMonthlyVnd', income_vnd,
    'periodStart', period_start, 'periodEnd', period_end, 'demographicsSource', demo_source,
    'poiCount', poi_count, 'poisPer10kPop', pois_per_10k_pop
  )), '[]'::jsonb)
  into items_arr
  from ranked;

  return jsonb_build_object(
    'asOfDate', effective_date,
    'level', clean_level,
    'parentId', p_parent_id,
    'poiSector', clean_sector,
    'poiCategory', clean_category,
    'sortBy', clean_sort,
    'items', items_arr
  );
end;
$$;

revoke all on function public.rank_market_units(date, text, uuid, text, bigint, numeric, text, integer, text)
  from public, anon, authenticated;
grant execute on function public.rank_market_units(date, text, uuid, text, bigint, numeric, text, integer, text)
  to authenticated, service_role;
