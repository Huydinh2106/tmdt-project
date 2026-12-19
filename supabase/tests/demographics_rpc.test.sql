begin;

create extension if not exists pgtap with schema extensions;
set local search_path = public, extensions;
select plan(14);

insert into auth.users (id, email) values
  ('00000000-0000-4000-8000-000000000071', 'demo-tester@example.test');

-- Fixture:
-- 1) 1-to-1 province lineage (like Thành phố Hà Nội before & after 2025-07-01)
-- 2) Multi-predecessor merged province (like 2 provinces merging into 1, should NOT auto-concatenate)
insert into public.admin_units (id, code, name, level, valid_during, source, geom) values
  (
    '70000000-0000-4000-8000-000000000001',
    'HN-TEST',
    'Thành phố Hà Nội Cũ Thử Nghiệm',
    'province',
    daterange('2020-01-01', '2025-07-01', '[)'),
    'Test suite',
    st_multi(st_setsrid(st_makeenvelope(105.3, 20.6, 106.0, 21.4, 4326), 4326))
  ),
  (
    '70000000-0000-4000-8000-000000000002',
    'HN-TEST',
    'Thành phố Hà Nội Mới Thử Nghiệm',
    'province',
    daterange('2025-07-01', null, '[)'),
    'Test suite',
    st_multi(st_setsrid(st_makeenvelope(105.3, 20.6, 106.0, 21.4, 4326), 4326))
  ),
  (
    '70000000-0000-4000-8000-000000000003',
    'MERGE-A',
    'Tỉnh Cũ A',
    'province',
    daterange('2020-01-01', '2025-07-01', '[)'),
    'Test suite',
    st_multi(st_setsrid(st_makeenvelope(106.1, 20.6, 106.4, 21.0, 4326), 4326))
  ),
  (
    '70000000-0000-4000-8000-000000000004',
    'MERGE-B',
    'Tỉnh Cũ B',
    'province',
    daterange('2020-01-01', '2025-07-01', '[)'),
    'Test suite',
    st_multi(st_setsrid(st_makeenvelope(106.4, 20.6, 106.8, 21.0, 4326), 4326))
  ),
  (
    '70000000-0000-4000-8000-000000000005',
    'MERGE-AB',
    'Tỉnh Mới AB',
    'province',
    daterange('2025-07-01', null, '[)'),
    'Test suite',
    st_multi(st_setsrid(st_makeenvelope(106.1, 20.6, 106.8, 21.0, 4326), 4326))
  ),
  (
    '70000000-0000-4000-8000-000000000006',
    'WARD-LANG',
    'Phường Láng Thử Nghiệm',
    'commune',
    daterange('2025-07-01', null, '[)'),
    'Test suite',
    st_multi(st_setsrid(st_makeenvelope(105.79, 21.01, 105.82, 21.03, 4326), 4326))
  );

insert into public.admin_lineage (from_unit_id, to_unit_id, effective_on, change_type, area_fraction, source) values
  ('70000000-0000-4000-8000-000000000001', '70000000-0000-4000-8000-000000000002', date '2025-07-01', 'boundary_adjustment', 1, 'NQ test'),
  ('70000000-0000-4000-8000-000000000003', '70000000-0000-4000-8000-000000000005', date '2025-07-01', 'merged', 1, 'NQ test'),
  ('70000000-0000-4000-8000-000000000004', '70000000-0000-4000-8000-000000000005', date '2025-07-01', 'merged', 1, 'NQ test');

-- Separate rows per indicator/source on old & new Hanoi versions
insert into public.demographics_timeseries (admin_unit_id, period_start, period_end, source, population, households, income_per_capita_monthly_vnd) values
  ('70000000-0000-4000-8000-000000000001', date '2023-01-01', date '2024-01-01', 'NSO Pop', 8587100, null, null),
  ('70000000-0000-4000-8000-000000000001', date '2024-01-01', date '2025-01-01', 'NSO Income', null, null, 7550000),
  ('70000000-0000-4000-8000-000000000001', date '2024-01-01', date '2025-01-01', 'NSO Census HH', null, 2365632, null),
  ('70000000-0000-4000-8000-000000000002', date '2025-07-01', date '2026-07-01', 'A-Proposal Pop', 8800000, null, null),
  ('70000000-0000-4000-8000-000000000002', date '2025-07-01', date '2026-07-01', 'Z-VHLSS Income', null, 2400000, 8374000),
  ('70000000-0000-4000-8000-000000000003', date '2024-01-01', date '2025-01-01', 'NSO Old A', 1200000, 300000, 5000000),
  ('70000000-0000-4000-8000-000000000003', date '2025-01-01', date '2025-07-01', 'Latest A', 0, null, null),
  ('70000000-0000-4000-8000-000000000005', date '2025-07-01', date '2026-07-01', 'New AB Pop', 2500000, null, null),
  ('70000000-0000-4000-8000-000000000006', date '2025-01-01', date '2026-01-01', 'SAE Ward', 68500, 19500, 9200000);

-- 1. Anonymous session cannot call get_unit_demographics_series
set local role anon;
select throws_ok(
  $q$select public.get_unit_demographics_series('70000000-0000-4000-8000-000000000002')$q$,
  '42501',
  null,
  'Anonymous sessions cannot call get_unit_demographics_series'
);
reset role;

select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-000000000071', true);
set local role authenticated;

-- 2. Strict 1-to-1 lineage bridges historical records onto post-2025 Hanoi with boundaryChange metadata
select is(
  jsonb_array_length(public.get_unit_demographics_series('70000000-0000-4000-8000-000000000002', true)->'records'),
  5,
  'get_unit_demographics_series combines post-2025 and strict 1-to-1 pre-2025 series'
);

select is(
  (public.get_unit_demographics_series('70000000-0000-4000-8000-000000000002', true)->'boundaryChange'->>'isOneToOne')::boolean,
  true,
  'get_unit_demographics_series flags 1-to-1 boundary adjustment accurately'
);

-- 3. Disabling lineage returns only the selected unit version rows
select is(
  jsonb_array_length(public.get_unit_demographics_series('70000000-0000-4000-8000-000000000002', false)->'records'),
  2,
  'get_unit_demographics_series respects p_include_lineage = false'
);

-- 4. Multi-predecessor merged province never concatenates unapproved single-predecessor numbers
select is(
  jsonb_array_length(public.get_unit_demographics_series('70000000-0000-4000-8000-000000000005', true)->'records'),
  1,
  'get_unit_demographics_series does not mix unmerged records when multiple predecessors merged'
);

-- 5. Unit without admin_lineage rows (e.g. post-2025 ward/commune) succeeds with null boundaryChange
select is(
  jsonb_array_length(public.get_unit_demographics_series('70000000-0000-4000-8000-000000000006', true)->'records'),
  1,
  'get_unit_demographics_series returns records cleanly when unit has zero lineage predecessors'
);

-- 6. get_layer_geojson combines population, households, and income stored on separate source rows
select ok(
  exists (
    select 1
    from jsonb_array_elements(
      public.get_layer_geojson('dan-so', 105.0, 20.5, 106.1, 21.5, 7, date '2025-10-01', 'province')->'features'
    ) as feat
    where feat->>'id' = '70000000-0000-4000-8000-000000000002'
      and (feat->'properties'->>'population')::bigint = 8800000
      and (feat->'properties'->>'households')::bigint = 2400000
      and (feat->'properties'->>'incomePerCapitaMonthlyVnd')::numeric = 8374000
  ),
  'get_layer_geojson merges latest non-null population, households, and income across sources'
);

-- 7. rank_market_units resolves non-null income even when latest alphabetically-first row only had population
select ok(
  exists (
    select 1
    from jsonb_array_elements(
      public.rank_market_units(date '2025-10-01', 'province', null, null, 8000000, 8000000, 'income_desc', 15)->'items'
    ) as item
    where item->>'id' = '70000000-0000-4000-8000-000000000002'
      and (item->>'population')::bigint = 8800000
      and (item->>'incomePerCapitaMonthlyVnd')::numeric = 8374000
  ),
  'rank_market_units resolves non-null income and population simultaneously'
);

-- A filter must constrain every lookup, including fallback values.
select ok(
  public.get_layer_geojson('dan-so', 105, 20.5, 106, 21.5, 7, date '2025-10-01', 'province',
    '{"source":"A-Proposal Pop"}')->'features' @>
    '[{"id":"70000000-0000-4000-8000-000000000002","properties":{
      "population":8800000,"households":null,"incomePerCapitaMonthlyVnd":null
    }}]'::jsonb,
  'Source filter excludes observations from other sources in the same period'
);

select ok(
  public.get_layer_geojson('dan-so', 105, 20.5, 106, 21.5, 7, date '2024-10-01', 'province',
    '{"periodStart":"2024-01-01"}')->'features' @>
    '[{"id":"70000000-0000-4000-8000-000000000001","properties":{
      "population":null,"households":2365632,"incomePerCapitaMonthlyVnd":7550000
    }}]'::jsonb,
  'Period filter merges sources within the selected period only'
);

select ok(
  public.get_layer_geojson('dan-so', 106.1, 20.5, 106.4, 21.5, 7, date '2025-04-01', 'province')->'features' @>
    '[{"id":"70000000-0000-4000-8000-000000000003","properties":{
      "population":0,"households":300000,"incomePerCapitaMonthlyVnd":5000000
    }}]'::jsonb,
  'Unfiltered map keeps the latest zero and fills only missing indicators from earlier periods'
);

select ok(
  public.rank_market_units(date '2024-10-01', 'province', null, null, 8000000, 7000000, 'income_desc', 15, 'fnb')
    ->'items' @> '[{"id":"70000000-0000-4000-8000-000000000001","population":8587100,
      "households":2365632,"incomePerCapitaMonthlyVnd":7550000,
      "periodStart":"2024-01-01","demographicsSource":"NSO Income"}]'::jsonb,
  'Income ranking attributes mixed periods to the income observation with a POI sector selected'
);

select ok(
  public.rank_market_units(date '2025-04-01', 'province', null, null, 0, 5000000, 'population_desc')
    ->'items' @> '[{"id":"70000000-0000-4000-8000-000000000003","population":0,
      "households":300000,"incomePerCapitaMonthlyVnd":5000000,
      "periodStart":"2025-01-01","demographicsSource":"Latest A"}]'::jsonb,
  'Population ranking uses the latest zero and attributes it to the correct period and source'
);

select ok(
  public.rank_market_units(date '2025-10-01', 'province')->'items' @>
    '[{"id":"70000000-0000-4000-8000-000000000005","population":2500000,
      "households":null,"incomePerCapitaMonthlyVnd":null}]'::jsonb,
  'Ranking does not take missing indicators from an unrelated administrative version after a merger'
);

reset role;

select * from finish();
rollback;
