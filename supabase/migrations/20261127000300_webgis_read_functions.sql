create function public.get_workspace_summary()
returns jsonb language sql stable security invoker set search_path = '' as $$
  select jsonb_build_object(
    'adminUnits', (select count(*) from public.admin_units where valid_during @> current_date and level <> 'district'),
    'pois', (select count(*) from public.pois),
    'demographics', (select count(*) from public.demographics_timeseries),
    'poiCategories', coalesce((
      select jsonb_agg(jsonb_build_object('category', category, 'count', total) order by total desc, category)
      from (select category, count(*) as total from public.pois group by category order by total desc, category limit 6) ranked
    ), '[]'::jsonb)
  );
$$;

-- The viewport determines the available layer records. Keep the response bounded for the SDK.
create function public.get_layer_geojson(
  layer_slug text, west double precision, south double precision,
  east double precision, north double precision, map_zoom double precision
)
returns jsonb language plpgsql stable security invoker set search_path = extensions, pg_catalog as $$
declare
  layer_row public.layer_catalog%rowtype;
  bounds geometry;
  result jsonb;
begin
  if west is null or east is null or south is null or north is null or map_zoom is null
    or not (west >= -180 and east <= 180 and west < east and south >= -90 and north <= 90
            and south < north and map_zoom between 0 and 24) then
    raise exception 'Invalid map viewport' using errcode = '22023';
  end if;

  select * into layer_row from public.layer_catalog where slug = layer_slug;
  if not found then
    return jsonb_build_object('type', 'FeatureCollection', 'features', '[]'::jsonb);
  end if;

  bounds := st_makeenvelope(west, south, east, north, 4326);
  with features as (
    (select u.id, u.geom, jsonb_build_object('name', u.name, 'code', u.code) as props
      from public.admin_units u
      where layer_row.kind = 'admin' and u.geom && bounds and u.valid_during @> current_date
        and u.level = case when map_zoom >= 8 then 'commune' else 'province' end
      order by u.id limit 250)
    union all
    (select u.id, u.geom, jsonb_build_object('name', u.name, 'population', d.population,
          'households', d.households, 'incomePerCapitaMonthlyVnd', d.income_per_capita_monthly_vnd,
          'periodEnd', d.period_end, 'source', d.source)
      from public.admin_units u
      cross join lateral (
        select * from public.demographics_timeseries d where d.admin_unit_id = u.id
        order by d.period_end desc, d.period_start desc, d.source limit 1
      ) d
      where layer_row.kind = 'demographics' and u.geom && bounds and u.valid_during @> current_date
        and u.level = case when map_zoom >= 8 then 'commune' else 'province' end
      order by u.id limit 250)
    union all
    (select p.id, p.geom, jsonb_build_object('name', p.name, 'category', p.category)
      from public.pois p where layer_row.kind = 'poi' and p.geom && bounds order by p.id limit 250)
    union all
    (select g.id, g.geom, jsonb_build_object('h3Index', g.h3_index, 'resolution', g.resolution,
          'periodStart', g.period_start, 'source', g.source, 'metrics', g.metrics)
      from public.h3_market_grid g where layer_row.kind = 'h3' and map_zoom >= 8 and g.geom && bounds
      order by g.period_start desc, g.id limit 250)
    union all
    (select f.id, f.geom, f.properties from public.custom_layer_features f
      where layer_row.kind = 'custom' and f.layer_id = layer_row.id and f.geom && bounds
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

revoke all on function public.get_workspace_summary() from public, anon, authenticated;
revoke all on function public.get_layer_geojson(text, double precision, double precision, double precision, double precision, double precision)
  from public, anon, authenticated;
grant execute on function public.get_workspace_summary() to authenticated, service_role;
grant execute on function public.get_layer_geojson(text, double precision, double precision, double precision, double precision, double precision)
  to authenticated, service_role;
