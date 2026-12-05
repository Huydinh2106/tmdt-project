-- Read-only analytical RPCs powering AI Copilot MCP tools & market analysis.
-- All functions are STABLE + SECURITY INVOKER so Postgres RLS remains strictly enforced per user.

create or replace function public.get_poi_summary(
  p_admin_unit_id uuid default null,
  p_west double precision default null,
  p_south double precision default null,
  p_east double precision default null,
  p_north double precision default null,
  p_category text default null,
  p_query text default null
)
returns jsonb
language plpgsql
stable
security invoker
set search_path = extensions, pg_catalog
as $$
declare
  clean_category text := nullif(btrim(coalesce(p_category, '')), '');
  clean_query text := nullif(btrim(coalesce(p_query, '')), '');
  norm_query text := case when clean_query is null then null else public.normalize_vi_search(clean_query) end;
  admin_geom geometry;
  admin_name text;
  bbox geometry;
  scope_label text := 'Toàn bộ dữ liệu';
  total_count bigint := 0;
  categories_arr jsonb := '[]'::jsonb;
  samples_arr jsonb := '[]'::jsonb;
begin
  if p_admin_unit_id is not null then
    select geom, name into admin_geom, admin_name
    from public.admin_units
    where id = p_admin_unit_id;

    if not found then
      return jsonb_build_object(
        'scope', 'Không tìm thấy địa bàn',
        'total', 0,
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
      p.source,
      p.admin_unit_id,
      u.name as admin_unit_name,
      st_x(p.geom) as lng,
      st_y(p.geom) as lat
    from public.pois p
    left join public.admin_units u on u.id = p.admin_unit_id
    where (clean_category is null or lower(p.category) = lower(clean_category))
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
    limit 15
  ),
  samples as (
    select id, name, category, source, admin_unit_name, lng, lat
    from filtered
    order by name asc, id asc
    limit 15
  )
  select
    (select count(*) from filtered),
    coalesce((select jsonb_agg(jsonb_build_object('category', category, 'count', total) order by total desc, category asc) from cat_counts), '[]'::jsonb),
    coalesce((select jsonb_agg(jsonb_build_object(
      'id', id,
      'name', name,
      'category', category,
      'source', source,
      'adminUnitName', admin_unit_name,
      'lng', round(lng::numeric, 6),
      'lat', round(lat::numeric, 6)
    ) order by name asc, id asc) from samples), '[]'::jsonb)
  into total_count, categories_arr, samples_arr;

  return jsonb_build_object(
    'scope', scope_label,
    'categoryFilter', clean_category,
    'queryFilter', clean_query,
    'total', total_count,
    'byCategory', categories_arr,
    'samplePois', samples_arr
  );
end;
$$;

create or replace function public.analyze_buffer_zone(
  p_lng double precision,
  p_lat double precision,
  p_radius_meters double precision default 2000,
  p_category text default null
)
returns jsonb
language plpgsql
stable
security invoker
set search_path = extensions, pg_catalog
as $$
declare
  radius_m double precision := greatest(100, least(coalesce(p_radius_meters, 2000), 25000));
  clean_category text := nullif(btrim(coalesce(p_category, '')), '');
  center_geog geography;
  buffer_geom geometry;
  area_km2 numeric;
  total_pois bigint := 0;
  categories_arr jsonb := '[]'::jsonb;
  nearest_arr jsonb := '[]'::jsonb;
  h3_period date;
  h3_summary_obj jsonb;
begin
  if p_lng is null or p_lat is null
    or not (p_lng between -180 and 180 and p_lat between -90 and 90) then
    raise exception 'Invalid coordinates' using errcode = '22023';
  end if;

  center_geog := st_setsrid(st_makepoint(p_lng, p_lat), 4326)::geography;
  buffer_geom := st_buffer(center_geog, radius_m)::geometry;
  area_km2 := round((pi() * power(radius_m / 1000.0, 2))::numeric, 3);

  with in_buffer as (
    select
      p.id,
      p.name,
      p.category,
      p.source,
      u.name as admin_unit_name,
      st_x(p.geom) as lng,
      st_y(p.geom) as lat,
      st_distance(p.geom::geography, center_geog) as distance_m
    from public.pois p
    left join public.admin_units u on u.id = p.admin_unit_id
    where p.geom && buffer_geom
      and st_dwithin(p.geom::geography, center_geog, radius_m)
      and (clean_category is null or lower(p.category) = lower(clean_category))
  ),
  cat_counts as (
    select category, count(*)::bigint as total
    from in_buffer
    group by category
    order by total desc, category asc
    limit 12
  ),
  nearest as (
    select id, name, category, source, admin_unit_name, lng, lat, distance_m
    from in_buffer
    order by distance_m asc, name asc
    limit 10
  )
  select
    (select count(*) from in_buffer),
    coalesce((select jsonb_agg(jsonb_build_object('category', category, 'count', total) order by total desc, category asc) from cat_counts), '[]'::jsonb),
    coalesce((select jsonb_agg(jsonb_build_object(
      'id', id,
      'name', name,
      'category', category,
      'source', source,
      'adminUnitName', admin_unit_name,
      'lng', round(lng::numeric, 6),
      'lat', round(lat::numeric, 6),
      'distanceMeters', round(distance_m::numeric, 0)
    ) order by distance_m asc, name asc) from nearest), '[]'::jsonb)
  into total_pois, categories_arr, nearest_arr;

  select max(period_start) into h3_period from public.h3_market_grid;

  if h3_period is not null then
    select jsonb_build_object(
      'periodStart', h3_period,
      'cellCount', count(*)::bigint,
      'totalPoiMetric', coalesce(sum(case when (g.metrics->>'poiCount') ~ '^-?\d+(\.\d+)?$' then (g.metrics->>'poiCount')::numeric else 0 end), 0),
      'avgPoiMetric', round(coalesce(avg(case when (g.metrics->>'poiCount') ~ '^-?\d+(\.\d+)?$' then (g.metrics->>'poiCount')::numeric else null end), 0), 2)
    )
    into h3_summary_obj
    from public.h3_market_grid g
    where g.period_start = h3_period
      and g.geom && buffer_geom
      and st_intersects(g.geom, buffer_geom);
  else
    h3_summary_obj := jsonb_build_object('periodStart', null, 'cellCount', 0, 'totalPoiMetric', 0, 'avgPoiMetric', 0);
  end if;

  return jsonb_build_object(
    'center', jsonb_build_array(round(p_lng::numeric, 6), round(p_lat::numeric, 6)),
    'radiusMeters', round(radius_m::numeric, 0),
    'areaKm2', area_km2,
    'categoryFilter', clean_category,
    'totalPois', total_pois,
    'densityPerKm2', case when area_km2 > 0 then round((total_pois::numeric / area_km2), 2) else 0 end,
    'byCategory', categories_arr,
    'nearestPois', nearest_arr,
    'h3Summary', h3_summary_obj
  );
end;
$$;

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
      d.population,
      d.households,
      d.income_per_capita_monthly_vnd as income_vnd,
      d.period_start,
      d.period_end,
      d.source as demo_source,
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

revoke all on function public.get_poi_summary(uuid, double precision, double precision, double precision, double precision, text, text) from public, anon, authenticated;
grant execute on function public.get_poi_summary(uuid, double precision, double precision, double precision, double precision, text, text) to authenticated, service_role;

revoke all on function public.analyze_buffer_zone(double precision, double precision, double precision, text) from public, anon, authenticated;
grant execute on function public.analyze_buffer_zone(double precision, double precision, double precision, text) to authenticated, service_role;

revoke all on function public.rank_market_units(date, text, uuid, text, bigint, numeric, text, integer) from public, anon, authenticated;
grant execute on function public.rank_market_units(date, text, uuid, text, bigint, numeric, text, integer) to authenticated, service_role;
