-- POI module (Người 3 · POI-01..POI-04): paginated search, statistics by category/ward and venue detail.
-- All functions are STABLE + SECURITY INVOKER so RLS on public.pois/admin_units stays in force.
-- Scope rules mirror the map layer (get_layer_geojson, kind = 'poi'):
--   * admin scope: venues linked to the selected unit or its child units; venues without a unit fall back to
--     ST_Intersects with the unit geometry; historical districts (no linked venues) use ST_Intersects only;
--   * viewport scope: venues inside the map bounds;
--   * neither: every venue.
-- See docs/guides/03-the-poi-fnb-tien-do.md.

create or replace function public.poi_resolve_scope(
  p_admin_unit_id uuid,
  out unit_ids uuid[],
  out unit_geom geometry,
  out geom_only boolean,
  out unit_name text,
  out unit_area_km2 double precision
)
language plpgsql
stable
security invoker
set search_path = extensions, pg_catalog
as $$
declare
  unit_level text;
begin
  geom_only := false;
  if p_admin_unit_id is null then
    return;
  end if;

  select u.geom, u.level, u.name, st_area(u.geom::geography) / 1e6
    into unit_geom, unit_level, unit_name, unit_area_km2
  from public.admin_units u
  where u.id = p_admin_unit_id;

  if not found then
    raise exception 'Unknown administrative unit' using errcode = '22023';
  end if;

  select array_agg(c.id) || p_admin_unit_id
    into unit_ids
  from public.admin_units c
  where c.parent_id = p_admin_unit_id;
  unit_ids := coalesce(unit_ids, array[p_admin_unit_id]);
  geom_only := unit_level = 'district';
end;
$$;

create or replace function public.poi_check_viewport(
  p_west double precision,
  p_south double precision,
  p_east double precision,
  p_north double precision
)
returns geometry
language plpgsql
immutable
security invoker
set search_path = extensions, pg_catalog
as $$
begin
  if p_west is null and p_south is null and p_east is null and p_north is null then
    return null;
  end if;
  if p_west is null or p_south is null or p_east is null or p_north is null
    or not (p_west >= -180 and p_east <= 180 and p_west < p_east and p_south >= -90 and p_north <= 90
            and p_south < p_north) then
    raise exception 'Invalid map viewport' using errcode = '22023';
  end if;
  return st_makeenvelope(p_west, p_south, p_east, p_north, 4326);
end;
$$;

-- POI-01/POI-02/POI-03: filtered venues with the total over the whole result set and one page of items.
create or replace function public.search_pois(
  p_query text default null,
  p_category text default null,
  p_admin_unit_id uuid default null,
  p_west double precision default null,
  p_south double precision default null,
  p_east double precision default null,
  p_north double precision default null,
  p_limit integer default 20,
  p_offset integer default 0,
  p_sector text default null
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
  page_size integer := least(greatest(coalesce(p_limit, 20), 1), 100);
  page_offset integer := greatest(coalesce(p_offset, 0), 0);
  scope record;
  bbox geometry;
  center geometry;
  total_count bigint;
  items jsonb;
begin
  if page_offset > 10000 then
    raise exception 'Page offset too large' using errcode = '22023';
  end if;
  select * into scope from public.poi_resolve_scope(p_admin_unit_id);
  bbox := case when p_admin_unit_id is null then public.poi_check_viewport(p_west, p_south, p_east, p_north) end;
  center := case when bbox is not null then st_centroid(bbox) end;

  with hits as materialized (
    select p.id, p.name, case when center is null then null else p.geom <-> center end as dist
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
  page as (
    select h.*
    from hits h
    order by h.dist nulls last, h.name, h.id
    limit page_size offset page_offset
  )
  select
    (select count(*) from hits),
    coalesce((
      select jsonb_agg(jsonb_build_object(
          'id', p.id,
          'name', p.name,
          'category', p.category,
          'sector', p.sector,
          'address', nullif(p.attributes->>'address', ''),
          'adminUnitId', p.admin_unit_id,
          'adminUnitName', u.name,
          'lng', st_x(p.geom),
          'lat', st_y(p.geom)
        ) order by pg.dist nulls last, pg.name, pg.id)
      from page pg
      join public.pois p on p.id = pg.id
      left join public.admin_units u on u.id = p.admin_unit_id
    ), '[]'::jsonb)
    into total_count, items;

  return jsonb_build_object('total', total_count, 'limit', page_size, 'offset', page_offset, 'items', items);
end;
$$;

-- POI-03: statistics by category and by ward over the whole filtered scope (not limited to map points).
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
  by_ward jsonb;
begin
  select * into scope from public.poi_resolve_scope(p_admin_unit_id);
  bbox := case when p_admin_unit_id is null then public.poi_check_viewport(p_west, p_south, p_east, p_north) end;
  scope_area := coalesce(scope.unit_area_km2, case when bbox is not null then st_area(bbox::geography) / 1e6 end);

  with hits as materialized (
    select p.category, p.admin_unit_id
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
    coalesce((select jsonb_agg(jsonb_build_object(
                'adminUnitId', admin_unit_id,
                'name', name,
                'count', n,
                'areaKm2', round(area_km2::numeric, 2),
                'densityPerKm2', case when area_km2 > 0 then round((n / area_km2)::numeric, 1) end
              ) order by n desc, name)
              from wards), '[]'::jsonb)
    into total_count, by_category, by_ward;

  return jsonb_build_object(
    'total', total_count,
    'scopeName', scope.unit_name,
    'scopeAreaKm2', round(scope_area::numeric, 2),
    'densityPerKm2', case when scope_area > 0 then round((total_count / scope_area)::numeric, 1) end,
    'byCategory', by_category,
    'byWard', by_ward
  );
end;
$$;

-- POI-02: venue detail with its address attributes and nearby counts (500 m) for quick competition reading.
create or replace function public.get_poi_detail(p_id uuid, p_radius_m integer default 500)
returns jsonb
language plpgsql
stable
security invoker
set search_path = extensions, pg_catalog
as $$
declare
  radius double precision := least(greatest(coalesce(p_radius_m, 500), 50), 3000);
  poi public.pois%rowtype;
  result jsonb;
begin
  select * into poi from public.pois where id = p_id;
  if not found then
    return null;
  end if;

  select jsonb_build_object(
      'id', poi.id,
      'name', poi.name,
      'category', poi.category,
      'sector', poi.sector,
      'source', poi.source,
      'externalId', poi.external_id,
      'attributes', poi.attributes,
      'adminUnitId', poi.admin_unit_id,
      'adminUnitName', u.name,
      'parentName', parent.name,
      'lng', st_x(poi.geom),
      'lat', st_y(poi.geom),
      'updatedAt', poi.updated_at,
      'radiusM', radius,
      'nearbyTotal', coalesce(n.total, 0),
      'nearbySameCategory', coalesce(n.same_category, 0)
    )
    into result
  from (select 1) one
  left join public.admin_units u on u.id = poi.admin_unit_id
  left join public.admin_units parent on parent.id = u.parent_id
  cross join lateral (
    select count(*) as total, count(*) filter (where p.category = poi.category) as same_category
    from public.pois p
    where p.id <> poi.id
      and p.geom && st_expand(poi.geom, radius / 100000.0)
      and st_dwithin(p.geom::geography, poi.geom::geography, radius)
  ) n;

  return result;
end;
$$;

revoke all on function public.poi_resolve_scope(uuid) from public, anon, authenticated;
grant execute on function public.poi_resolve_scope(uuid) to authenticated, service_role;
revoke all on function public.poi_check_viewport(double precision, double precision, double precision, double precision)
  from public, anon, authenticated;
grant execute on function public.poi_check_viewport(double precision, double precision, double precision, double precision)
  to authenticated, service_role;

revoke all on function public.search_pois(text, text, uuid, double precision, double precision, double precision, double precision, integer, integer, text)
  from public, anon, authenticated;
grant execute on function public.search_pois(text, text, uuid, double precision, double precision, double precision, double precision, integer, integer, text)
  to authenticated, service_role;

revoke all on function public.get_poi_stats(text, text, uuid, double precision, double precision, double precision, double precision, text, integer)
  from public, anon, authenticated;
grant execute on function public.get_poi_stats(text, text, uuid, double precision, double precision, double precision, double precision, text, integer)
  to authenticated, service_role;

revoke all on function public.get_poi_detail(uuid, integer) from public, anon, authenticated;
grant execute on function public.get_poi_detail(uuid, integer) to authenticated, service_role;
