-- Independent from business supply. The original row is preserved for points moved out of pois.
create table public.hanoi_transport_points (
  osm_ref text primary key check (osm_ref ~ '^(node|way|relation)/[0-9]+$'),
  as_of date not null,
  name text not null check (btrim(name) <> ''),
  category text not null check (btrim(category) <> ''),
  admin_unit_id uuid references public.admin_units(id),
  geom extensions.geometry(Point,4326) not null,
  address text,
  stop_ref text,
  operator_name text,
  published boolean not null default true,
  original_poi jsonb,
  check (not published or admin_unit_id is not null),
  check (not extensions.st_isempty(geom) and
    extensions.st_covers(extensions.st_makeenvelope(105.27,20.53,106.09,21.42,4326),geom))
);
comment on table public.hanoi_transport_points is
  'Hanoi transport points. © OpenStreetMap contributors, Geofabrik, ODbL 1.0. Not a live service schedule.';
create index hanoi_transport_ward on public.hanoi_transport_points(admin_unit_id,category);
create index hanoi_transport_geom on public.hanoi_transport_points using gist(geom);
alter table public.hanoi_transport_points enable row level security;
revoke all on public.hanoi_transport_points from public, anon, authenticated;
grant select (osm_ref,as_of,name,category,admin_unit_id,geom,address,stop_ref,operator_name,published)
  on public.hanoi_transport_points to authenticated, service_role;
create policy read_hanoi_transport on public.hanoi_transport_points for select to authenticated
  using (published and exists (
    select 1 from public.admin_units u where u.id=admin_unit_id
      and u.parent_id='bfbb83d3-4861-5483-b844-2f49b301b48b' and u.level='commune'
  ));

create function public.get_hanoi_transport(p_unit_id uuid default null, p_category text default null)
returns jsonb language sql stable security invoker set search_path = pg_catalog, extensions as $$
  select jsonb_build_object('type','FeatureCollection','features',coalesce(
    jsonb_agg(jsonb_build_object(
      'type','Feature','id',s.osm_ref,'geometry',st_asgeojson(s.geom,7,0)::jsonb,
      'properties',jsonb_strip_nulls(jsonb_build_object(
        'name',s.name,'category',s.category,'address',s.address,'asOf',s.as_of,
        'adminUnitId',u.id,'adminUnitName',u.name,'stopRef',s.stop_ref,'operator',s.operator_name
      ))
    ) order by s.osm_ref), '[]'::jsonb))
  from public.hanoi_transport_points s join public.admin_units u on u.id=s.admin_unit_id
  where s.published and u.parent_id='bfbb83d3-4861-5483-b844-2f49b301b48b' and u.level='commune'
    and (p_unit_id is null or p_unit_id in (u.id,u.parent_id))
    and (p_category is null or s.category=p_category);
$$;
revoke all on function public.get_hanoi_transport(uuid,text) from public, anon;
grant execute on function public.get_hanoi_transport(uuid,text) to authenticated, service_role;
