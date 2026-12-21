-- Publicly mapped sites, not legal entities. Keep them separate from POI / H3 totals.
create table public.hanoi_enterprise_locations (
  osm_ref text not null check (osm_ref ~ '^(node|way|relation)/[0-9]+$'),
  as_of date not null,
  name text not null check (btrim(name) <> ''),
  site_type text not null check (site_type in ('Văn phòng', 'Sản xuất và kho vận', 'Cơ sở doanh nghiệp')),
  address text,
  admin_unit_id uuid not null references public.admin_units(id),
  location_method text not null check (location_method in ('node', 'point_on_surface')),
  geom extensions.geometry(Point, 4326) not null,
  primary key (osm_ref, as_of),
  check (not extensions.st_isempty(geom) and
         extensions.st_covers(extensions.st_makeenvelope(105.27,20.53,106.09,21.42,4326), geom))
);
comment on table public.hanoi_enterprise_locations is
  '© OpenStreetMap contributors via Geofabrik, ODbL 1.0. as_of is the extract date.';
create index hanoi_enterprise_locations_ward on public.hanoi_enterprise_locations(admin_unit_id, as_of);
create index hanoi_enterprise_locations_geom on public.hanoi_enterprise_locations using gist(geom);

alter table public.hanoi_enterprise_locations enable row level security;
revoke all on public.hanoi_enterprise_locations from public, anon, authenticated;
grant select on public.hanoi_enterprise_locations to authenticated;
create policy read_hanoi_enterprise_sites on public.hanoi_enterprise_locations
  for select to authenticated using (exists (
    select 1 from public.admin_units u where u.id = admin_unit_id
      and u.parent_id = 'bfbb83d3-4861-5483-b844-2f49b301b48b' and u.level = 'commune'
  ));

create function public.get_hanoi_enterprises()
returns jsonb language sql stable security invoker set search_path = pg_catalog, extensions as $$
  select jsonb_build_object('type', 'FeatureCollection', 'features', coalesce(
    jsonb_agg(jsonb_build_object(
      'type', 'Feature', 'id', s.osm_ref, 'geometry', st_asgeojson(s.geom, 7, 0)::jsonb,
      'properties', jsonb_build_object(
        'name', s.name, 'siteType', s.site_type, 'address', s.address, 'asOf', s.as_of,
        'adminUnitId', u.id, 'adminUnitName', u.name, 'locationMethod', s.location_method
      )
    ) order by s.osm_ref), '[]'::jsonb))
  from public.hanoi_enterprise_locations s join public.admin_units u on u.id = s.admin_unit_id
  where s.as_of = (select max(as_of) from public.hanoi_enterprise_locations);
$$;
revoke all on function public.get_hanoi_enterprises() from public, anon;
grant execute on function public.get_hanoi_enterprises() to authenticated;
