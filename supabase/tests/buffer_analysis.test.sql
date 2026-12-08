begin;

create extension if not exists pgtap with schema extensions;
set local search_path = public, extensions;
select plan(11);

insert into auth.users (id, email) values
  ('00000000-0000-4000-8000-000000000091', 'buffer-tester@example.test');

-- Fixture placed around isolated synthetic coordinates (109.00, 15.00) so it does not collide with seed rows.
-- Two adjacent communes meeting symmetrically along longitude 109.00 inside a parent province:
--   * Ward West: [108.90, 14.90, 109.00, 15.10], pop = 100,000, hh = 25,000, income = 6,000,000
--   * Ward East: [109.00, 14.90, 109.10, 15.10], pop = 300,000, hh = 75,000, income = 10,000,000
--   * Parent Province (post-2025): [108.90, 14.90, 109.10, 15.10], pop = 400,000 (must NOT double-count!)
--   * Historical Province (pre-2025): [108.90, 14.90, 109.10, 15.10], pop = 360,000, income = 7,200,000
insert into public.admin_units (id, code, name, level, parent_id, valid_during, source, geom) values
  (
    '91000000-0000-4000-8000-000000000001',
    'BUF-PROV-OLD',
    'Tỉnh Khảo Sát Cũ',
    'province',
    null,
    daterange('2020-01-01', '2025-07-01', '[)'),
    'Buffer test suite',
    st_multi(st_setsrid(st_makeenvelope(108.90, 14.90, 109.10, 15.10, 4326), 4326))
  ),
  (
    '91000000-0000-4000-8000-000000000002',
    'BUF-PROV-NEW',
    'Tỉnh Khảo Sát Mới',
    'province',
    null,
    daterange('2025-07-01', null, '[)'),
    'Buffer test suite',
    st_multi(st_setsrid(st_makeenvelope(108.90, 14.90, 109.10, 15.10, 4326), 4326))
  ),
  (
    '91000000-0000-4000-8000-000000000003',
    'BUF-WARD-W',
    'Phường Tây Thử Nghiệm',
    'commune',
    '91000000-0000-4000-8000-000000000002',
    daterange('2025-07-01', null, '[)'),
    'Buffer test suite',
    st_multi(st_setsrid(st_makeenvelope(108.90, 14.90, 109.00, 15.10, 4326), 4326))
  ),
  (
    '91000000-0000-4000-8000-000000000004',
    'BUF-WARD-E',
    'Phường Đông Thử Nghiệm',
    'commune',
    '91000000-0000-4000-8000-000000000002',
    daterange('2025-07-01', null, '[)'),
    'Buffer test suite',
    st_multi(st_setsrid(st_makeenvelope(109.00, 14.90, 109.10, 15.10, 4326), 4326))
  );

insert into public.demographics_timeseries (
  admin_unit_id,
  period_start,
  period_end,
  source,
  population,
  households,
  income_per_capita_monthly_vnd
) values
  ('91000000-0000-4000-8000-000000000001', date '2024-01-01', date '2025-01-01', 'NSO Pre-2025', 360000, 90000, 7200000),
  ('91000000-0000-4000-8000-000000000002', date '2025-07-01', date '2026-07-01', 'Province Aggregate', 400000, 100000, 9000000),
  ('91000000-0000-4000-8000-000000000003', date '2025-07-01', date '2026-07-01', 'NQ 1656 Pop', 100000, null, null),
  ('91000000-0000-4000-8000-000000000003', date '2025-01-01', date '2026-01-01', 'SAE Calibrated', 99000, 25000, 6000000),
  ('91000000-0000-4000-8000-000000000004', date '2025-07-01', date '2026-07-01', 'NQ 1656 Pop', 300000, null, null),
  ('91000000-0000-4000-8000-000000000004', date '2025-01-01', date '2026-01-01', 'SAE Calibrated', 298000, 75000, 10000000);

insert into public.pois (name, category, admin_unit_id, source, external_id, geom) values
  ('Quán Cà Phê Tâm Vòng', 'Quán cà phê', '91000000-0000-4000-8000-000000000003', 'buf-test', 'buf-poi-1', st_setsrid(st_makepoint(108.999, 15.000), 4326)),
  ('Nhà Hàng Vành Ngoài', 'Nhà hàng', '91000000-0000-4000-8000-000000000004', 'buf-test', 'buf-poi-2', st_setsrid(st_makepoint(109.007, 15.000), 4326));

-- 1 & 2. Anonymous role is strictly denied execute access on both buffer RPCs
set local role anon;
select throws_ok(
  'select public.analyze_buffer_zone(109.0, 15.0, 1000)',
  '42501',
  null,
  'Anonymous sessions cannot call analyze_buffer_zone'
);
select throws_ok(
  'select public.analyze_multi_ring_buffer(109.0, 15.0, array[500, 1000])',
  '42501',
  null,
  'Anonymous sessions cannot call analyze_multi_ring_buffer'
);
reset role;

select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-000000000091', true);
set local role authenticated;

-- 3. Invalid WGS84 coordinates raise SQLSTATE 22023
select throws_ok(
  'select public.analyze_buffer_zone(195.0, 15.0, 1000)',
  '22023',
  null,
  'analyze_buffer_zone rejects out-of-range longitude'
);

-- 4. Finest partition rule: selects `commune` level on post-2025 date and does NOT double-count parent province
select is(
  public.analyze_buffer_zone(109.0, 15.0, 1000, null, date '2025-10-01')->'demographics'->>'spatialLevel',
  'commune',
  'analyze_buffer_zone uses commune partition without double-counting parent province'
);

select is(
  (public.analyze_buffer_zone(109.0, 15.0, 1000, null, date '2025-10-01')->'demographics'->>'intersectingUnitCount')::integer,
  2,
  'analyze_buffer_zone counts exactly the 2 intersecting communes'
);

-- 5. Symmetry & population-weighted income check on ST_Intersection:
--    At center (109.0, 15.0), the 1 km geodesic buffer splits ~50/50 by area between Ward West (pop 100k, inc 6M)
--    and Ward East (pop 300k, inc 10M), with a tiny sub-0.001% UTM meridian-convergence polygon approximation offset.
--    Population-weighted per-capita income is (1*6,000,000 + 3*10,000,000) / 4 ≈ 9,000,000 VND (±50 VND).
select ok(
  abs(
    (public.analyze_buffer_zone(109.0, 15.0, 1000, null, date '2025-10-01')->'demographics'->>'estimatedIncomeMonthlyVnd')::numeric
    - 9000000::numeric
  ) <= 50,
  'analyze_buffer_zone computes population-weighted monthly per-capita income across ST_Intersection slices'
);

-- 6. Areal-interpolated population is strictly positive and proportional to circle/ward area ratio
select ok(
  (public.analyze_buffer_zone(109.0, 15.0, 1000, null, date '2025-10-01')->'demographics'->>'estimatedPopulation')::bigint between 2500 and 3200,
  'analyze_buffer_zone estimates proportional population via ST_Intersection area ratio'
);

-- 7. Historical as_of_date (< 2025-07-01) falls back cleanly to pre-2025 province partition
select is(
  public.analyze_buffer_zone(109.0, 15.0, 1000, null, date '2024-06-01')->'demographics'->>'spatialLevel',
  'province',
  'analyze_buffer_zone falls back to historical province polygons before 2025-07-01'
);

select is(
  (public.analyze_buffer_zone(109.0, 15.0, 1000, null, date '2024-06-01')->'demographics'->>'estimatedIncomeMonthlyVnd')::numeric,
  7200000::numeric,
  'analyze_buffer_zone resolves historical pre-2025 income accurately'
);

-- 8 & 9. Multi-ring buffer sanitizes/sorts radii and preserves exact band-to-cumulative additivity
select is(
  jsonb_array_length(public.analyze_multi_ring_buffer(109.0, 15.0, array[1000, 500, 1000], null, date '2025-10-01')->'rings'),
  2,
  'analyze_multi_ring_buffer deduplicates and sorts concentric ring radii'
);

with mr as (
  select public.analyze_multi_ring_buffer(109.0, 15.0, array[500, 1000], null, date '2025-10-01') as payload
)
select ok(
  ((payload->'rings'->0->'band'->>'totalPois')::bigint = 1)
  and ((payload->'rings'->1->'band'->>'totalPois')::bigint = 1)
  and ((payload->'rings'->1->'cumulative'->>'totalPois')::bigint = 2)
  and (
    (payload->'rings'->0->'band'->>'estimatedPopulation')::bigint
    + (payload->'rings'->1->'band'->>'estimatedPopulation')::bigint
    = (payload->'rings'->1->'cumulative'->>'estimatedPopulation')::bigint
  ),
  'analyze_multi_ring_buffer ring-band POI and population counts sum identically to cumulative ring totals'
)
from mr;

reset role;

select * from finish();
rollback;
