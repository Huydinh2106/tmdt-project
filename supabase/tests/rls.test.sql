begin;

create extension if not exists pgtap with schema extensions;
set local search_path = public, extensions;
select plan(30);

insert into auth.users (id, email) values
  ('00000000-0000-4000-8000-000000000001', 'owner@example.test'),
  ('00000000-0000-4000-8000-000000000002', 'other@example.test');

insert into public.admin_units (id, code, name, level, valid_during, source, geom) values
  (
    '10000000-0000-4000-8000-000000000001',
    'TEST-01',
    'Tỉnh Thử Nghiệm Đắk Lắk',
    'province',
    daterange('1990-01-01', '1995-07-01', '[)'),
    'Test source v1',
    st_multi(st_setsrid(st_makeenvelope(105.5, 20.8, 106.0, 21.3, 4326), 4326))
  ),
  (
    '10000000-0000-4000-8000-000000000002',
    'TEST-01',
    'Tỉnh Thử Nghiệm Đắk Lắk',
    'province',
    daterange('1995-07-01', '1999-01-01', '[)'),
    'Test source v2',
    st_multi(st_setsrid(st_makeenvelope(105.4, 20.7, 106.1, 21.4, 4326), 4326))
  ),
  (
    '10000000-0000-4000-8000-000000000003',
    'TEST-01-001',
    'Phường Thử Nghiệm 1',
    'commune',
    daterange('1995-07-01', '1999-01-01', '[)'),
    'Test source v2',
    st_multi(st_setsrid(st_makeenvelope(105.5, 20.8, 105.8, 21.1, 4326), 4326))
  );
update public.admin_units
set parent_id = '10000000-0000-4000-8000-000000000002'
where id = '10000000-0000-4000-8000-000000000003';
insert into public.admin_lineage (from_unit_id, to_unit_id, effective_on, change_type, area_fraction, source) values
  (
    '10000000-0000-4000-8000-000000000001',
    '10000000-0000-4000-8000-000000000002',
    '1995-07-01',
    'boundary_adjustment',
    1,
    'Test lineage'
  );

insert into public.layer_catalog (slug, name, kind, owner_id) values
  ('owner-layer', 'Owner layer', 'custom', '00000000-0000-4000-8000-000000000001'),
  ('other-layer', 'Other layer', 'custom', '00000000-0000-4000-8000-000000000002');
insert into public.custom_layer_features (layer_id, geom)
select id, st_setsrid(st_makepoint(106, 16), 4326)
from public.layer_catalog where slug in ('owner-layer', 'other-layer');
insert into public.sdss_scenarios (owner_id, name, model) values
  ('00000000-0000-4000-8000-000000000001', 'Owner scenario', 'ahp'),
  ('00000000-0000-4000-8000-000000000002', 'Other scenario', 'ahp');
insert into storage.objects (bucket_id, name, owner_id) values
  ('gis-uploads', '00000000-0000-4000-8000-000000000001/map.geojson', '00000000-0000-4000-8000-000000000001'),
  ('gis-uploads', '00000000-0000-4000-8000-000000000002/map.geojson', '00000000-0000-4000-8000-000000000002');

set local role anon;
select throws_ok('select id from public.profiles', '42501', null, 'Anonymous sessions cannot read profiles');
select throws_ok('select public.get_workspace_summary()', '42501', null, 'Anonymous sessions cannot call workspace RPC');
select throws_ok($q$select public.get_layer_geojson('owner-layer', 100, 10, 110, 20, 8)$q$,
  '42501', null, 'Anonymous sessions cannot call geometry RPC');
select throws_ok($q$select public.search_admin_units('ha noi')$q$,
  '42501', null, 'Anonymous sessions cannot search admin units');
select throws_ok($q$select public.get_admin_unit_detail('10000000-0000-4000-8000-000000000002')$q$,
  '42501', null, 'Anonymous sessions cannot read admin unit detail');
select throws_ok('select public.get_poi_summary()',
  '42501', null, 'Anonymous sessions cannot call POI summary RPC');
select throws_ok('select public.analyze_buffer_zone(105.8, 21.0, 1000)',
  '42501', null, 'Anonymous sessions cannot call buffer analysis RPC');
select throws_ok('select public.rank_market_units()',
  '42501', null, 'Anonymous sessions cannot call market ranking RPC');
reset role;

select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-000000000001', true);
set local role authenticated;
select is((select count(*) from public.profiles), 1::bigint, 'Profile trigger and own-profile policy');
select is((select count(*) from public.layer_catalog where owner_id is null), 4::bigint, 'Shared layer metadata is visible');
select is((select count(*) from public.layer_catalog where kind = 'custom'), 1::bigint, 'Custom layers are private');
select is((select count(*) from public.custom_layer_features), 1::bigint, 'Custom geometries are private');
select is((select count(*) from public.sdss_scenarios), 1::bigint, 'Scenarios are private');
select is((select count(*) from storage.objects where bucket_id = 'gis-uploads'), 1::bigint, 'Uploads are private');
select throws_ok($q$insert into public.layer_catalog (slug, name, kind) values ('forged', 'Forged', 'admin')$q$,
  '42501', null, 'Clients cannot create built-in layers');
select throws_ok('select id from public.audit_logs', '42501', null, 'Audit logs are restricted to trusted writers');
select is(jsonb_array_length(public.get_layer_geojson('owner-layer', 100, 10, 110, 20, 8)->'features'), 1,
  'Geometry RPC returns an owned feature in the viewport');
select is(jsonb_array_length(public.get_layer_geojson('other-layer', 100, 10, 110, 20, 8)->'features'), 0,
  'Geometry RPC honors layer RLS');
select throws_ok($q$select public.get_layer_geojson('owner-layer', 110, 10, 100, 20, 8)$q$,
  '22023', null, 'Geometry RPC rejects invalid bounds');
select ok(public.get_workspace_summary() ? 'poiCategories', 'Authenticated sessions can read workspace aggregates');
select is(
  public.search_admin_units('thu nghiem dak lak', date '1992-06-01', 'province', 10)->'items'->0->>'id',
  '10000000-0000-4000-8000-000000000001',
  'Admin search matches Vietnamese diacritic-insensitive names by reference date'
);
select is(
  public.search_admin_units('thu nghiem dak lak', date '1996-01-01', 'province', 10)->'items'->0->>'id',
  '10000000-0000-4000-8000-000000000002',
  'Admin search resolves newer version on later reference date'
);
select is(
  (public.search_admin_units('', date '1980-01-01', null, 10)->'coverage'->>'hasUnitsOnDate')::boolean,
  false,
  'Admin search reports out-of-coverage reference dates'
);
select is(
  jsonb_array_length(public.get_admin_unit_detail('10000000-0000-4000-8000-000000000002')->'predecessors'),
  1,
  'Admin detail includes lineage predecessors'
);
select is(
  public.get_layer_geojson('dia-gioi', 105, 20, 107, 22, 6, date '1992-06-01', 'province', '{}'::jsonb)->'features'->0->'properties'->>'source',
  'Test source v1',
  'Geometry RPC supports historical as_of_date and returns enriched admin metadata'
);
select is(
  public.get_layer_geojson('dia-gioi', 101, 7, 118, 24, 6, date '1996-01-01', null, '{"parentId":"10000000-0000-4000-8000-000000000002"}'::jsonb)->'features'->0->>'id',
  '10000000-0000-4000-8000-000000000003',
  'Geometry RPC scopes admin layer to child communes when parentId filter is provided'
);
select throws_ok(
  $q$select public.get_layer_geojson('dia-gioi', 105, 20, 107, 22, 9, date '1996-01-01', null, '{"parentId":"not-a-uuid"}'::jsonb)$q$,
  '22023',
  null,
  'Geometry RPC rejects malformed parentId filter'
);
select ok(
  public.get_poi_summary('10000000-0000-4000-8000-000000000002'::uuid) ? 'byCategory',
  'Authenticated sessions can call POI summary RPC'
);
select is(
  (public.analyze_buffer_zone(105.7, 21.0, 2000)->>'radiusMeters')::numeric,
  2000::numeric,
  'Authenticated sessions can analyze a geographic buffer zone'
);
select is(
  public.rank_market_units(date '1996-01-01', 'province', null, null, null, null, 'population_desc', 5)->'items'->0->>'id',
  '10000000-0000-4000-8000-000000000002',
  'Authenticated sessions can rank market admin units by reference date'
);
reset role;

select * from finish();
rollback;
