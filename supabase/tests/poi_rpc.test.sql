begin;

create extension if not exists pgtap with schema extensions;
set local search_path = public, extensions;
select plan(19);

-- Fixture: one province with one ward; four venues (three inside the ward, one outside).
insert into public.admin_units (id, code, name, level, valid_during, source, geom) values
  ('30000000-0000-4000-8000-000000000001', 'POI-TEST', 'Tỉnh Thử POI', 'province',
   daterange('2025-07-01', null, '[)'), 'Test',
   st_multi(st_setsrid(st_makeenvelope(0.0, 10.0, 1.0, 11.0, 4326), 4326))),
  ('30000000-0000-4000-8000-000000000002', 'POI-TEST-01', 'Phường Thử POI', 'commune',
   daterange('2025-07-01', null, '[)'), 'Test',
   st_multi(st_setsrid(st_makeenvelope(0.0, 10.0, 0.5, 10.5, 4326), 4326)));
update public.admin_units set parent_id = '30000000-0000-4000-8000-000000000001'
where id = '30000000-0000-4000-8000-000000000002';

insert into public.pois (id, name, category, admin_unit_id, source, external_id, geom, sector, attributes) values
  ('31000000-0000-4000-8000-000000000001', 'Phở Thử Nghiệm', 'Quán ăn bình dân',
   '30000000-0000-4000-8000-000000000002', 'test', 'poi-1',
   st_setsrid(st_makepoint(0.1, 10.1), 4326), 'fnb', '{"address": "1 Phố Thử"}'),
  ('31000000-0000-4000-8000-000000000002', 'Cà Phê Thử', 'Quán cà phê',
   '30000000-0000-4000-8000-000000000002', 'test', 'poi-2',
   st_setsrid(st_makepoint(0.1005, 10.1), 4326), 'fnb', '{}'),
  ('31000000-0000-4000-8000-000000000003', 'Phở Không Gắn Phường', 'Quán ăn bình dân',
   null, 'test', 'poi-3',
   st_setsrid(st_makepoint(0.2, 10.2), 4326), 'fnb', '{}'),
  ('31000000-0000-4000-8000-000000000004', 'Phở Ngoài Phường', 'Quán ăn bình dân',
   null, 'test', 'poi-4',
   st_setsrid(st_makepoint(0.8, 10.8), 4326), 'fnb', '{}');

-- Anonymous visitors cannot call the RPCs.
set local role anon;
select throws_ok($$select public.search_pois()$$, '42501', null, 'anon cannot search POIs');
select throws_ok($$select public.get_poi_stats()$$, '42501', null, 'anon cannot read POI stats');
select throws_ok(
  $$select public.get_poi_detail('31000000-0000-4000-8000-000000000001')$$, '42501', null, 'anon cannot read POI detail'
);
reset role;

select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-000000000001', true);
set local role authenticated;

-- POI-01: accent-insensitive search, admin scope including the ST_Intersects fallback.
select is(
  (public.search_pois(p_query => 'pho', p_admin_unit_id => '30000000-0000-4000-8000-000000000002'))->>'total',
  '2',
  'search "pho" in the ward finds the linked venue and the unlinked venue inside the ward'
);
select is(
  (public.search_pois(p_query => 'pho', p_admin_unit_id => '30000000-0000-4000-8000-000000000001'))->>'total',
  '3',
  'province scope covers venues linked to its child wards plus unlinked venues inside the province'
);
select is(
  (public.search_pois(p_category => 'Quán cà phê', p_admin_unit_id => '30000000-0000-4000-8000-000000000002'))->>'total',
  '1',
  'category filter narrows the result'
);

-- POI-03: total covers the whole result set while items follow the page size.
select is(
  (public.search_pois(p_west => 0.0, p_south => 10.0, p_east => 1.0, p_north => 11.0, p_limit => 1))->>'total',
  '4',
  'viewport scope counts every venue inside the bounds'
);
select is(
  jsonb_array_length(
    (public.search_pois(p_west => 0.0, p_south => 10.0, p_east => 1.0, p_north => 11.0, p_limit => 1))->'items'
  ),
  1,
  'items are limited to one page'
);
select is(
  (public.search_pois(p_west => 0.0, p_south => 10.0, p_east => 0.2, p_north => 10.2, p_limit => 1, p_offset => 1))
    #>> '{items,0,id}',
  '31000000-0000-4000-8000-000000000002',
  'viewport results are ordered by distance to the viewport centre and paginate with offset'
);
select is(
  (public.search_pois(p_query => 'phở thử nghiệm', p_admin_unit_id => '30000000-0000-4000-8000-000000000002'))
    #>> '{items,0,address}',
  '1 Phố Thử',
  'items expose the address attribute'
);

select is(
  (public.get_poi_stats(p_admin_unit_id => '30000000-0000-4000-8000-000000000002'))->>'total',
  '3',
  'stats total for the ward'
);
select is(
  (public.get_poi_stats(p_admin_unit_id => '30000000-0000-4000-8000-000000000002')) #>> '{byCategory,0,category}',
  'Quán ăn bình dân',
  'stats rank categories by count'
);
select is(
  (public.get_poi_stats(p_admin_unit_id => '30000000-0000-4000-8000-000000000002')) #>> '{byWard,0,count}',
  '2',
  'ward ranking counts only venues linked to the ward'
);
select ok(
  ((public.get_poi_stats(p_admin_unit_id => '30000000-0000-4000-8000-000000000002')) ->> 'scopeAreaKm2')::numeric > 0
    and (public.get_poi_stats(p_admin_unit_id => '30000000-0000-4000-8000-000000000002')) ? 'densityPerKm2',
  'stats report the scope area and density'
);

-- POI-02: detail with nearby counts.
select is(
  (public.get_poi_detail('31000000-0000-4000-8000-000000000001')) ->> 'adminUnitName',
  'Phường Thử POI',
  'detail includes the ward name'
);
select is(
  (public.get_poi_detail('31000000-0000-4000-8000-000000000001')) ->> 'nearbyTotal',
  '1',
  'detail counts venues within 500 m'
);
select ok(
  public.get_poi_detail('31000000-0000-4000-8000-0000000000ff') is null,
  'detail of an unknown id is null'
);

-- Invalid input is rejected.
select throws_ok($$select public.search_pois(p_west => 0.0)$$, '22023', 'Invalid map viewport', 'partial viewport is rejected');
select throws_ok(
  $$select public.search_pois(p_admin_unit_id => '30000000-0000-4000-8000-0000000000ff')$$,
  '22023', 'Unknown administrative unit', 'unknown admin unit is rejected'
);

reset role;
select * from finish();
rollback;
