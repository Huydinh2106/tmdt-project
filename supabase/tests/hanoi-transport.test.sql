begin;
create extension if not exists pgtap with schema extensions;
set local search_path = public, extensions;
select plan(10);
select ok((select relrowsecurity from pg_class where oid = 'public.hanoi_transport_points'::regclass), 'RLS enabled');
select ok(not has_any_column_privilege('anon', 'public.hanoi_transport_points', 'SELECT'), 'No guest access');
select ok(not has_function_privilege('anon', 'public.get_hanoi_transport(uuid,text)', 'EXECUTE'), 'No guest RPC');
select ok(not has_table_privilege('authenticated', 'public.hanoi_transport_points', 'INSERT, UPDATE, DELETE'), 'Read only');
select ok(not has_column_privilege('authenticated', 'public.hanoi_transport_points', 'original_poi', 'SELECT'), 'Archive private');
select ok(not (select prosecdef from pg_proc where oid='public.get_hanoi_transport(uuid,text)'::regprocedure), 'Invoker rights');

insert into public.admin_units(id, code, name, level, valid_during, source, geom)
values ('bfbb83d3-4861-5483-b844-2f49b301b48b', 'TEST-HN', 'Test city', 'province', '[2025-07-01,)', 'test',
        st_multi(st_makeenvelope(105.7,20.9,105.9,21.1,4326)));
insert into public.admin_units(id, parent_id, code, name, level, valid_during, source, geom)
values ('31000000-0000-4000-8000-000000000001', 'bfbb83d3-4861-5483-b844-2f49b301b48b',
        'TEST-W', 'Test ward', 'commune', '[2025-07-01,)', 'test', st_multi(st_makeenvelope(105.7,20.9,105.9,21.1,4326)));
insert into public.hanoi_transport_points(osm_ref, name, category, admin_unit_id, as_of, published, geom)
select ref, 'Test', cat, id, '2026-12-12', visible, st_setsrid(st_makepoint(105.8,21),4326)
from public.admin_units join (values
  ('node/1','Ga metro','TEST-W',true), ('node/2','Bến xe','TEST-W',true),
  ('node/3','Ga metro','TEST-W',false), ('node/4','Ga metro','TEST-HN',true)
) as t(ref,cat,unit_code,visible) on code=unit_code;
set local role authenticated;
select is((select count(osm_ref) from public.hanoi_transport_points), 2::bigint, 'Published ward locations only');
select is(jsonb_array_length(public.get_hanoi_transport('bfbb83d3-4861-5483-b844-2f49b301b48b','Ga metro')->'features'),
          1, 'City and category filters');
select is(public.get_hanoi_transport('31000000-0000-4000-8000-000000000001')#>'{features,0,geometry,coordinates}',
          '[105.8,21]'::jsonb, 'Longitude first');
select is(public.get_hanoi_transport('31000000-0000-4000-8000-000000000002')->'features', '[]'::jsonb, 'Empty outside ward');
select * from finish();
rollback;
