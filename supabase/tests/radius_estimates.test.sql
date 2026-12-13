begin;

create extension if not exists pgtap with schema extensions;
set local search_path = public, extensions;
select plan(4);

insert into public.admin_units (id, code, name, level, valid_during, source, geom) values
  ('40000000-0000-4000-8000-000000000001', 'EST-01', 'Test commune', 'commune',
    daterange('2025-07-01', null), 'Test boundary', st_multi(st_makeenvelope(108.000, 16.000, 108.010, 16.010, 4326))),
  ('40000000-0000-4000-8000-000000000002', 'EST-02', 'Test province', 'province',
    daterange('2020-01-01', '2025-07-01'), 'Test boundary', st_multi(st_makeenvelope(108.000, 16.000, 108.010, 16.010, 4326)));

insert into public.demographics_timeseries
  (admin_unit_id, period_start, period_end, source, population, income_per_capita_monthly_vnd)
values
  ('40000000-0000-4000-8000-000000000001', '2025-07-01', '2026-07-01',
    'Địa Chỉ Việt (HuyChuong/vietnam-administrative-units), xa.csv; quy mô dân số từ đề án sắp xếp xã 2025, ước tính, không phải điều tra dân số; CC BY 4.0', 10000, null),
  ('40000000-0000-4000-8000-000000000002', '2024-01-01', '2025-01-01',
    'Cục Thống kê, Niên giám thống kê 2025, bảng Dân số trung bình phân theo địa phương; nghìn người đổi sang người', 20000, null),
  ('40000000-0000-4000-8000-000000000002', '2024-01-01', '2025-01-01',
    'Cục Thống kê, Tư liệu kinh tế - xã hội 63 tỉnh, thành phố 2020-2024, chỉ tiêu Thu nhập bình quân đầu người một tháng theo giá hiện hành; nghìn đồng đổi sang VND', null, 5000000);

set local role authenticated;
select is((public.get_area_report_radius_estimates(108.005, 16.005, 2000)->>'population')::numeric,
  10000::numeric, 'A circle covering the entire commune preserves the source population');
select is((public.get_area_report_radius_estimates(108.005, 16.005, 2000)->>'income')::numeric,
  5000000::numeric, 'One historical province preserves the source income');
select is(public.get_area_report_radius_estimates(0, 0, 100)->'population',
  'null'::jsonb, 'No intersecting geography yields no population estimate');
select throws_ok('select public.get_area_report_radius_estimates(108, 16, 99)', '22023', null,
  'Invalid radius is rejected');
reset role;

select * from finish();
rollback;
