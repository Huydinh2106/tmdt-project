begin;

create extension if not exists pgtap with schema extensions;
set local search_path = public, extensions;
select plan(9);

insert into auth.users (id, email) values
  ('00000000-0000-4000-8000-000000000021', 'style-owner@example.test'),
  ('00000000-0000-4000-8000-000000000022', 'style-other@example.test');

create temporary table imported (result jsonb) on commit drop;
grant select, insert on imported to authenticated;

select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-000000000021', true);
set local role authenticated;
insert into imported select public.import_custom_layer('Điểm khảo sát', $j${
  "type": "FeatureCollection",
  "features": [
    {"type": "Feature", "properties": {"ten": "A", "doanh_thu": 120}, "geometry": {"type": "Point", "coordinates": [105.85, 21.03]}},
    {"type": "Feature", "properties": {"ten": "B"}, "geometry": {"type": "Point", "coordinates": [106.70, 10.77]}}
  ]
}$j$::jsonb);

select is((select color from public.layer_catalog where kind = 'custom'), null, 'New custom layers use the default colour');

update public.layer_catalog set color = '#2563eb' where kind = 'custom';
select is((select color from public.layer_catalog where kind = 'custom'), '#2563eb', 'Owner can set a layer colour');

select throws_ok($q$update public.layer_catalog set color = 'red' where kind = 'custom'$q$,
  '23514', null, 'Colour must be a #rrggbb hex value');

select is(jsonb_array_length(public.export_custom_layer((select (result->>'id')::uuid from imported))->'features'), 2,
  'Export returns every feature of the layer');
select ok(public.export_custom_layer((select (result->>'id')::uuid from imported))->'features'
  @> '[{"properties": {"ten": "A", "doanh_thu": 120}}]'::jsonb, 'Export keeps feature properties');
select is(public.export_custom_layer((select (result->>'id')::uuid from imported))->'features'->0->'geometry'->>'type',
  'Point', 'Export writes GeoJSON geometry');
select is(public.export_custom_layer((select (result->>'id')::uuid from imported))->>'name',
  'Điểm khảo sát', 'Export carries the layer name');
reset role;

select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-000000000022', true);
set local role authenticated;
select is(public.export_custom_layer((select (result->>'id')::uuid from imported)), null,
  'Other users cannot export someone else''s layer');
update public.layer_catalog set color = '#000000' where kind = 'custom';
reset role;

select is((select color from public.layer_catalog where kind = 'custom'), '#2563eb',
  'Other users cannot change someone else''s layer colour');

select * from finish();
rollback;
