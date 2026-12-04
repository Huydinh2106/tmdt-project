-- Tune administrative boundary layer queries:
-- 1. Support optional `filters->>'parentId'` so selecting a province displays only its child communes cleanly.
-- 2. Raise the administrative/demographics feature cap from 250 to 1500 and order spatially from viewport center
--    so browsing communes without a province filter never drops random Swiss-cheese gaps.
-- 3. Preserve exact topological commune edges (no per-polygon simplification on communes) and serialize at 6 decimals.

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
  effective_date date := coalesce(as_of_date, current_date);
  clean_level text := nullif(btrim(coalesce(admin_level, '')), '');
  target_level text;
  safe_filters jsonb := coalesce(filters, '{}'::jsonb);
  admin_parent_id uuid;
  use_parent_communes boolean := false;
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
  view_center := st_setsrid(st_makepoint((west + east) / 2.0, (south + north) / 2.0), 4326);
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
      order by p.geom <-> view_center, p.id
      limit 250)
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
      order by g.geom <-> view_center, g.id
      limit 250)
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
