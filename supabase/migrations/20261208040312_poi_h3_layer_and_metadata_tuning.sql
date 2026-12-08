-- Improve POI and H3 WebGIS layer rendering & dataset discovery:
-- 1. Add `public.list_h3_datasets()` so the UI and WebGIS AI fetch all available H3 periods, resolutions,
--    sources, cell counts, and max values in a single fast aggregate query instead of 500-row client pagination.
-- 2. Ensure `public.get_layer_geojson` for H3 always resolves to a single zoom-appropriate resolution (defaulting
--    `metricKey` to `poiCount`) even before the H3 filter panel is opened, preventing 16 resolutions from stacking
--    on top of each other, and raise the per-viewport H3 cell cap from 250 to 2000.
-- 3. Align `public.get_layer_geojson` POI scoping with `public.poi_resolve_scope` so selecting a province includes
--    venues linked to its child communes, and apply 20x20 viewport-stratified spatial sampling up to 2000 points
--    so zoomed-out views distribute clusters evenly across the map rather than cropping a small circle at center.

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
        'maxPoiCount', sub.max_poi_count
      )
      order by sub.period_start desc, sub.resolution asc, sub.source asc
    ),
    '[]'::jsonb
  )
  from (
    select
      g.period_start,
      g.resolution,
      g.source,
      count(*)::integer as cell_count,
      max(
        case
          when (g.metrics ->> 'poiCount') ~ '^-?\d+(\.\d+)?$'
            then (g.metrics ->> 'poiCount')::double precision
          else null
        end
      ) as max_poi_count
    from public.h3_market_grid g
    group by g.period_start, g.resolution, g.source
  ) sub;
$$;

revoke all on function public.list_h3_datasets() from public, anon, authenticated;
grant execute on function public.list_h3_datasets() to authenticated, service_role;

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
      -- Default to the latest single published period so H3 cells from different periods are never mixed.
      select max(g.period_start) into h3_period_start
      from public.h3_market_grid g
      where (h3_resolution is null or g.resolution = h3_resolution)
        and (h3_source is null or g.source = h3_source);
    end if;

    -- Guarantee a single zoom-appropriate resolution (urban default around res 7-10) when none was specified.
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
