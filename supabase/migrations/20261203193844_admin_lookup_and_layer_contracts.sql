create extension if not exists unaccent with schema extensions;
create extension if not exists pg_trgm with schema extensions;

-- Vietnamese accent-insensitive search helper shared across admin units and POI features.
create or replace function public.normalize_vi_search(input text)
returns text language sql immutable strict set search_path = '' as $$
  select lower(
    extensions.unaccent(
      'extensions.unaccent'::regdictionary,
      replace(replace(btrim(input), 'đ', 'd'), 'Đ', 'd')
    )
  );
$$;

create index if not exists admin_units_name_search_trgm_idx
  on public.admin_units using gin (public.normalize_vi_search(name) extensions.gin_trgm_ops);
create index if not exists admin_units_code_lower_idx
  on public.admin_units (lower(code));
create index if not exists pois_name_search_trgm_idx
  on public.pois using gin (public.normalize_vi_search(name) extensions.gin_trgm_ops);
create index if not exists h3_market_grid_period_res_idx
  on public.h3_market_grid (period_start desc, resolution, source);

-- Server-side administrative boundary search with reference date and coverage info (ADM-01..ADM-04).
create or replace function public.search_admin_units(
  search_query text default '',
  as_of_date date default current_date,
  level_filter text default null,
  max_results integer default 25
)
returns jsonb language plpgsql stable security invoker set search_path = extensions, pg_catalog as $$
declare
  effective_date date := coalesce(as_of_date, current_date);
  clean_level text := nullif(btrim(coalesce(level_filter, '')), '');
  clean_query text := btrim(coalesce(search_query, ''));
  norm_query text := case when clean_query = '' then '' else public.normalize_vi_search(clean_query) end;
  row_limit integer := greatest(1, least(coalesce(max_results, 25), 100));
  coverage_obj jsonb;
  items_arr jsonb;
begin
  if clean_level is not null and clean_level not in ('province', 'district', 'commune') then
    raise exception 'Invalid administrative level' using errcode = '22023';
  end if;

  select jsonb_build_object(
    'minDate', min(lower(valid_during)),
    'maxDate', max(case when upper_inf(valid_during) then null else upper(valid_during) end),
    'hasOpenEnded', coalesce(bool_or(upper_inf(valid_during)), false),
    'hasAnyUnits', count(*) > 0,
    'hasUnitsOnDate', coalesce(bool_or(valid_during @> effective_date), false)
  )
  into coverage_obj
  from public.admin_units;

  with matched as (
    select
      u.id,
      u.code,
      u.name,
      u.level,
      u.parent_id,
      p.name as parent_name,
      r.name as region_name,
      lower(u.valid_during) as valid_from,
      case when upper_inf(u.valid_during) then null else upper(u.valid_during) end as valid_to,
      u.source,
      st_xmin(u.geom) as west,
      st_ymin(u.geom) as south,
      st_xmax(u.geom) as east,
      st_ymax(u.geom) as north,
      case
        when norm_query = '' then 3
        when lower(u.code) = lower(clean_query) then 0
        when public.normalize_vi_search(u.name) = norm_query then 1
        when public.normalize_vi_search(u.name) like norm_query || '%' then 2
        else 3
      end as rank_score,
      case u.level when 'province' then 1 when 'district' then 2 else 3 end as level_rank
    from public.admin_units u
    left join public.admin_units p on p.id = u.parent_id
    left join public.admin_regions r on r.id = u.region_id
    where u.valid_during @> effective_date
      and (clean_level is null or u.level = clean_level)
      and (
        norm_query = ''
        or public.normalize_vi_search(u.name) like '%' || norm_query || '%'
        or lower(u.code) like '%' || lower(clean_query) || '%'
      )
    order by rank_score, level_rank, u.name, u.code
    limit row_limit
  )
  select coalesce(jsonb_agg(
    jsonb_build_object(
      'id', id,
      'code', code,
      'name', name,
      'level', level,
      'parentId', parent_id,
      'parentName', parent_name,
      'regionName', region_name,
      'validFrom', valid_from,
      'validTo', valid_to,
      'source', source,
      'bounds', jsonb_build_array(west, south, east, north)
    ) order by rank_score, level_rank, name, code
  ), '[]'::jsonb)
  into items_arr
  from matched;

  return jsonb_build_object(
    'asOfDate', effective_date,
    'coverage', coverage_obj,
    'items', items_arr
  );
end;
$$;

-- Full metadata, boundary geometry, lineage, and version history for a selected admin unit version.
create or replace function public.get_admin_unit_detail(unit_id uuid)
returns jsonb language plpgsql stable security invoker set search_path = extensions, pg_catalog as $$
declare
  unit_row record;
  predecessors_arr jsonb;
  successors_arr jsonb;
  versions_arr jsonb;
begin
  select
    u.id,
    u.code,
    u.name,
    u.level,
    u.parent_id,
    p.name as parent_name,
    r.name as region_name,
    lower(u.valid_during) as valid_from,
    case when upper_inf(u.valid_during) then null else upper(u.valid_during) end as valid_to,
    u.source,
    st_xmin(u.geom) as west,
    st_ymin(u.geom) as south,
    st_xmax(u.geom) as east,
    st_ymax(u.geom) as north,
    st_asgeojson(u.geom, 9, 0)::jsonb as geometry
  into unit_row
  from public.admin_units u
  left join public.admin_units p on p.id = u.parent_id
  left join public.admin_regions r on r.id = u.region_id
  where u.id = unit_id;

  if not found then
    return null;
  end if;

  select coalesce(jsonb_agg(
    jsonb_build_object(
      'unitId', l.from_unit_id,
      'code', f.code,
      'name', f.name,
      'level', f.level,
      'effectiveOn', l.effective_on,
      'changeType', l.change_type,
      'areaFraction', l.area_fraction,
      'source', l.source
    ) order by l.effective_on desc, f.name
  ), '[]'::jsonb)
  into predecessors_arr
  from public.admin_lineage l
  join public.admin_units f on f.id = l.from_unit_id
  where l.to_unit_id = unit_id;

  select coalesce(jsonb_agg(
    jsonb_build_object(
      'unitId', l.to_unit_id,
      'code', t.code,
      'name', t.name,
      'level', t.level,
      'effectiveOn', l.effective_on,
      'changeType', l.change_type,
      'areaFraction', l.area_fraction,
      'source', l.source
    ) order by l.effective_on asc, t.name
  ), '[]'::jsonb)
  into successors_arr
  from public.admin_lineage l
  join public.admin_units t on t.id = l.to_unit_id
  where l.from_unit_id = unit_id;

  select coalesce(jsonb_agg(
    jsonb_build_object(
      'id', v.id,
      'name', v.name,
      'validFrom', lower(v.valid_during),
      'validTo', case when upper_inf(v.valid_during) then null else upper(v.valid_during) end,
      'source', v.source
    ) order by lower(v.valid_during) desc
  ), '[]'::jsonb)
  into versions_arr
  from public.admin_units v
  where v.level = unit_row.level and v.code = unit_row.code;

  return jsonb_build_object(
    'id', unit_row.id,
    'code', unit_row.code,
    'name', unit_row.name,
    'level', unit_row.level,
    'parentId', unit_row.parent_id,
    'parentName', unit_row.parent_name,
    'regionName', unit_row.region_name,
    'validFrom', unit_row.valid_from,
    'validTo', unit_row.valid_to,
    'source', unit_row.source,
    'bounds', jsonb_build_array(unit_row.west, unit_row.south, unit_row.east, unit_row.north),
    'geometry', unit_row.geometry,
    'predecessors', predecessors_arr,
    'successors', successors_arr,
    'versions', versions_arr
  );
end;
$$;

-- Upgrade shared geometry RPC with backward-compatible optional filters so features 2-5 do not conflict.
drop function public.get_layer_geojson(text, double precision, double precision, double precision, double precision, double precision);

create function public.get_layer_geojson(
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
  effective_date date := coalesce(as_of_date, current_date);
  clean_level text := nullif(btrim(coalesce(admin_level, '')), '');
  target_level text;
  safe_filters jsonb := coalesce(filters, '{}'::jsonb);
  poi_category text;
  poi_query text;
  poi_admin_unit_id uuid;
  poi_admin_geom geometry;
  demo_period_start date;
  demo_source text;
  h3_period_start date;
  h3_resolution smallint;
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
  target_level := coalesce(clean_level, case when map_zoom >= 8 then 'commune' else 'province' end);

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
      select geom into poi_admin_geom from public.admin_units where id = poi_admin_unit_id;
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
    h3_metric := nullif(btrim(coalesce(safe_filters->>'metric', '')), '');
    if nullif(btrim(coalesce(safe_filters->>'periodStart', '')), '') is not null then
      if (safe_filters->>'periodStart') !~ '^\d{4}-\d{2}-\d{2}$' then
        raise exception 'Invalid periodStart filter' using errcode = '22023';
      end if;
      h3_period_start := (safe_filters->>'periodStart')::date;
    else
      -- Default to the latest single published period so H3 cells from different periods are never mixed.
      select max(g.period_start) into h3_period_start
      from public.h3_market_grid g
      where (h3_resolution is null or g.resolution = h3_resolution)
        and (h3_source is null or g.source = h3_source);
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
        and u.geom && bounds
        and u.valid_during @> effective_date
        and u.level = target_level
      order by u.id limit 250)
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
        and u.geom && bounds
        and u.valid_during @> effective_date
        and u.level = target_level
      order by u.id limit 250)
    union all
    (select p.id, p.geom, jsonb_build_object(
          'name', p.name,
          'category', p.category,
          'source', p.source,
          'externalId', p.external_id,
          'adminUnitId', p.admin_unit_id,
          'adminUnitName', u.name,
          'region', r.name
        )
      from public.pois p
      left join public.admin_units u on u.id = p.admin_unit_id
      left join public.admin_regions r on r.id = u.region_id
      where layer_row.kind = 'poi'
        and p.geom && bounds
        and (poi_category is null or p.category = poi_category)
        and (poi_query is null or public.normalize_vi_search(p.name) like '%' || poi_query || '%')
        and (
          poi_admin_unit_id is null
          or p.admin_unit_id = poi_admin_unit_id
          or (p.admin_unit_id is null and poi_admin_geom is not null and st_intersects(p.geom, poi_admin_geom))
        )
      order by p.id limit 250)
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
        and (h3_resolution is null or g.resolution = h3_resolution)
        and (h3_source is null or g.source = h3_source)
      order by g.id limit 250)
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
        case when map_zoom < 8 then st_simplifypreservetopology(geom, 0.004) else geom end, 9, 0
      )::jsonb)
  ), '[]'::jsonb)) into result from features;
  return result;
end;
$$;

revoke all on function public.normalize_vi_search(text) from public, anon, authenticated;
revoke all on function public.search_admin_units(text, date, text, integer) from public, anon, authenticated;
revoke all on function public.get_admin_unit_detail(uuid) from public, anon, authenticated;
revoke all on function public.get_layer_geojson(text, double precision, double precision, double precision, double precision, double precision, date, text, jsonb)
  from public, anon, authenticated;

grant execute on function public.normalize_vi_search(text) to authenticated, service_role;
grant execute on function public.search_admin_units(text, date, text, integer) to authenticated, service_role;
grant execute on function public.get_admin_unit_detail(uuid) to authenticated, service_role;
grant execute on function public.get_layer_geojson(text, double precision, double precision, double precision, double precision, double precision, date, text, jsonb)
  to authenticated, service_role;
