create or replace function public.get_area_report_poi(
  p_admin_unit_id uuid default null,
  p_reference_date date default null,
  p_lng double precision default null,
  p_lat double precision default null,
  p_radius_meters double precision default null
)
returns jsonb
language plpgsql
stable
security invoker
set search_path = extensions, pg_catalog
as $$
declare
  admin_geom geometry;
  center_geog geography;
  report jsonb;
begin
  if p_admin_unit_id is not null then
    if p_reference_date is null or p_lng is not null or p_lat is not null or p_radius_meters is not null then
      raise exception 'Invalid administrative scope' using errcode = '22023';
    end if;

    select u.geom into admin_geom
    from public.admin_units u
    where u.id = p_admin_unit_id and u.valid_during @> p_reference_date;

    if not found then
      raise exception 'Administrative boundary not available on reference date' using errcode = '22023';
    end if;
  else
    if p_reference_date is not null or p_lng is null or p_lat is null or p_radius_meters is null
      or not (p_lng between -180 and 180 and p_lat between -90 and 90
        and p_radius_meters between 100 and 25000) then
      raise exception 'Invalid radius scope' using errcode = '22023';
    end if;

    center_geog := st_setsrid(st_makepoint(p_lng, p_lat), 4326)::geography;
  end if;

  with scoped_pois as (
    select p.category, p.source
    from public.pois p
    where admin_geom is not null and st_covers(admin_geom, p.geom)
    union all
    select p.category, p.source
    from public.pois p
    where center_geog is not null and st_dwithin(p.geom::geography, center_geog, p_radius_meters)
  ),
  grouped as (
    select coalesce(nullif(btrim(category), ''), 'Chưa phân nhóm') as category,
           count(*) as total, array_agg(distinct source order by source) as sources
    from scoped_pois
    group by 1
  )
  select coalesce(jsonb_agg(jsonb_build_object('category', category, 'count', total, 'sources', sources)
    order by total desc, category), '[]'::jsonb)
  into report
  from grouped;

  return report;
end;
$$;

create index if not exists pois_geography_gix on public.pois using gist ((geom::extensions.geography));

revoke all on function public.get_area_report_poi(uuid, date, double precision, double precision, double precision)
  from public, anon, authenticated;
grant execute on function public.get_area_report_poi(uuid, date, double precision, double precision, double precision)
  to authenticated, service_role;
