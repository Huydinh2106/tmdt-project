begin;
create extension if not exists pgtap with schema extensions;
set local search_path = public, extensions;
select plan(7);
select ok((select relrowsecurity from pg_class where oid = 'public.hanoi_enterprise_locations'::regclass), 'RLS enabled');
select ok(not has_table_privilege('anon', 'public.hanoi_enterprise_locations', 'SELECT'), 'No anonymous table read');
select ok(not has_function_privilege('anon', 'public.get_hanoi_enterprises()', 'EXECUTE'), 'No anonymous RPC');
select ok(not has_table_privilege('authenticated', 'public.hanoi_enterprise_locations', 'INSERT, UPDATE, DELETE'), 'Read only');

insert into public.admin_units(id, code, name, level, valid_during, source, geom)
values ('bfbb83d3-4861-5483-b844-2f49b301b48b', 'TEST-HN', 'Test city', 'province', '[2025-07-01,)', 'test',
        st_multi(st_makeenvelope(105.7,20.9,105.9,21.1,4326)));
insert into public.admin_units(id, parent_id, code, name, level, valid_during, source, geom)
values ('31000000-0000-4000-8000-000000000001', 'bfbb83d3-4861-5483-b844-2f49b301b48b',
        'TEST-W', 'Test ward', 'commune', '[2025-07-01,)', 'test', st_multi(st_makeenvelope(105.7,20.9,105.9,21.1,4326)));
insert into public.hanoi_enterprise_locations(osm_ref, name, site_type, admin_unit_id, as_of, location_method, geom)
select 'node/1', 'Test', 'Văn phòng', id, d, 'node', st_setsrid(st_makepoint(105.8,21),4326)
from public.admin_units cross join (values (date '2026-01-01'), (date '2026-02-01')) as dates(d)
where code='TEST-W';
insert into public.hanoi_enterprise_locations(osm_ref, name, site_type, admin_unit_id, as_of, location_method, geom)
values ('node/2', 'No ward', 'Văn phòng', 'bfbb83d3-4861-5483-b844-2f49b301b48b', '2026-03-01', 'node',
        st_setsrid(st_makepoint(105.8,21),4326));
set local role authenticated;
select is((select count(*) from public.hanoi_enterprise_locations), 2::bigint, 'Only sites in Hanoi wards');
select is(jsonb_array_length(public.get_hanoi_enterprises()->'features'), 1, 'Latest visible snapshot only');
select is(public.get_hanoi_enterprises()#>'{features,0,geometry,coordinates}', '[105.8,21]'::jsonb, 'Longitude first');
select * from finish();
rollback;
