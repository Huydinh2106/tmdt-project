begin;

create extension if not exists pgtap with schema extensions;
set local search_path = public, extensions;
select plan(15);

insert into auth.users (id, email) values
  ('00000000-0000-4000-8000-000000000001', 'owner@example.test'),
  ('00000000-0000-4000-8000-000000000002', 'other@example.test');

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
reset role;

select * from finish();
rollback;
