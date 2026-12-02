begin;

create extension if not exists pgtap with schema extensions;
set local search_path = public, extensions;
select plan(14);

insert into auth.users (id, email) values
  ('00000000-0000-4000-8000-000000000011', 'layer-owner@example.test'),
  ('00000000-0000-4000-8000-000000000012', 'layer-other@example.test');

create temporary table imported (owner text, result jsonb) on commit drop;
grant select, insert on imported to anon, authenticated;

set local role anon;
select throws_ok($q$select public.import_custom_layer('Anon', '{"type":"FeatureCollection","features":[]}')$q$,
  '42501', null, 'Anonymous sessions cannot import layers');
reset role;

select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-000000000011', true);
set local role authenticated;
insert into imported select 'owner', public.import_custom_layer('  Cửa hàng thử  ', $j${
  "type": "FeatureCollection",
  "features": [
    {"type": "Feature", "properties": {"name": "A"}, "geometry": {"type": "Point", "coordinates": [105.85, 21.03]}},
    {"type": "Feature", "properties": null, "geometry": {"type": "LineString", "coordinates": [[105.8, 21.0], [105.9, 21.1]]}}
  ]
}$j$::jsonb);
select is((select result->>'name' from imported where owner = 'owner'), 'Cửa hàng thử', 'Import trims the layer name');
select is((select (result->>'features')::int from imported where owner = 'owner'), 2, 'Import reports the feature count');
select ok((select result->>'slug' ~ '^u-[a-f0-9]{16}$' from imported where owner = 'owner'), 'Import generates a private slug');
select is((select count(*) from public.custom_layer_features), 2::bigint, 'Owner sees the imported features');
select is((select properties from public.custom_layer_features where properties ? 'name'), '{"name":"A"}'::jsonb,
  'Feature properties are kept');
select is(jsonb_array_length(public.get_layer_geojson((select result->>'slug' from imported where owner = 'owner'),
  105, 20, 107, 22, 10)->'features'), 2, 'Imported layer renders through the geometry RPC');

select throws_ok($q$select public.import_custom_layer('', '{"type":"FeatureCollection","features":[{"type":"Feature","geometry":{"type":"Point","coordinates":[0,0]}}]}')$q$,
  '22023', null, 'Import rejects an empty name');
select throws_ok($q$select public.import_custom_layer('Bad', '{"type":"Feature","geometry":null}')$q$,
  '22023', null, 'Import rejects input that is not a FeatureCollection');
select throws_ok($q$select public.import_custom_layer('Bad', '{"type":"FeatureCollection","features":[{"type":"Feature","geometry":{"type":"Point","coordinates":[500000,2300000]}}]}')$q$,
  '22023', null, 'Import rejects projected coordinates');
select is((select count(*) from public.layer_catalog where kind = 'custom'), 1::bigint,
  'Failed imports leave no partial layer');

update public.layer_catalog set name = 'Đổi tên' where kind = 'custom';
select is((select name from public.layer_catalog where kind = 'custom'), 'Đổi tên', 'Owner can rename a custom layer');
reset role;

select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-000000000012', true);
set local role authenticated;
update public.layer_catalog set name = 'Hijack' where kind = 'custom';
delete from public.layer_catalog where kind = 'custom';
reset role;
select is((select name from public.layer_catalog where kind = 'custom'), 'Đổi tên',
  'Other users cannot rename or delete the layer');

select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-000000000011', true);
set local role authenticated;
delete from public.layer_catalog where kind = 'custom';
reset role;
select is((select count(*) from public.custom_layer_features), 0::bigint, 'Deleting a layer removes its features');

select * from finish();
rollback;
