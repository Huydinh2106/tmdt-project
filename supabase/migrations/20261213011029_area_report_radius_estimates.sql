create or replace function public.get_area_report_radius_estimates(
  p_lng double precision,
  p_lat double precision,
  p_radius_meters double precision
)
returns jsonb
language plpgsql
stable
security invoker
set search_path = extensions, pg_catalog
as $$
declare
  circle geometry;
  result jsonb;
  commune_period constant date := date '2025-07-01';
  province_period constant date := date '2024-01-01';
  commune_source constant text := 'Địa Chỉ Việt (HuyChuong/vietnam-administrative-units), xa.csv; quy mô dân số từ đề án sắp xếp xã 2025, ước tính, không phải điều tra dân số; CC BY 4.0';
  province_population_source constant text := 'Cục Thống kê, Niên giám thống kê 2025, bảng Dân số trung bình phân theo địa phương; nghìn người đổi sang người';
  province_income_source constant text := 'Cục Thống kê, Tư liệu kinh tế - xã hội 63 tỉnh, thành phố 2020-2024, chỉ tiêu Thu nhập bình quân đầu người một tháng theo giá hiện hành; nghìn đồng đổi sang VND';
begin
  if p_lng is null or p_lat is null or p_radius_meters is null
    or not (p_lng between -180 and 180 and p_lat between -90 and 90
      and p_radius_meters between 100 and 25000) then
    raise exception 'Invalid radius scope' using errcode = '22023';
  end if;

  circle := st_buffer(st_setsrid(st_makepoint(p_lng, p_lat), 4326)::geography, p_radius_meters)::geometry;

  with shares as materialized (
    select u.id, u.level,
      (st_area(st_collectionextract(st_intersection(u.geom, circle), 3)::geography)
        / nullif(st_area(u.geom::geography), 0))::numeric as fraction
    from public.admin_units u
    where ((u.level = 'commune' and u.valid_during @> commune_period)
        or (u.level = 'province' and u.valid_during @> province_period))
      and st_intersects(u.geom, circle)
  ),
  commune_estimate as (
    select case when count(*) = count(d.population)
      then round(sum(d.population * s.fraction)) end as population
    from shares s
    left join public.demographics_timeseries d on d.admin_unit_id = s.id
      and d.period_start = commune_period and d.period_end = date '2026-07-01' and d.source = commune_source
    where s.level = 'commune' and s.fraction > 0
  ),
  province_weights as (
    select p.population * s.fraction as weight, i.income_per_capita_monthly_vnd as income
    from shares s
    left join public.demographics_timeseries p on p.admin_unit_id = s.id
      and p.period_start = province_period and p.period_end = date '2025-01-01' and p.source = province_population_source
    left join public.demographics_timeseries i on i.admin_unit_id = s.id
      and i.period_start = province_period and i.period_end = date '2025-01-01' and i.source = province_income_source
    where s.level = 'province' and s.fraction > 0
  ),
  province_estimate as (
    select case when count(*) = count(weight * income)
      then round(sum(weight * income) / nullif(sum(weight), 0)) end as income
    from province_weights
  )
  select jsonb_build_object(
    'population', c.population,
    'populationPeriod', '01/07/2025 – 30/06/2026',
    'populationSource', commune_source,
    'income', p.income,
    'incomePeriod', 'Năm 2024 (sơ bộ)',
    'incomeSource', province_income_source || '. Trọng số dân số: ' || province_population_source
  )
  into result
  from commune_estimate c cross join province_estimate p;

  return result;
end;
$$;

revoke all on function public.get_area_report_radius_estimates(double precision, double precision, double precision)
  from public, anon, authenticated;
grant execute on function public.get_area_report_radius_estimates(double precision, double precision, double precision)
  to authenticated, service_role;
