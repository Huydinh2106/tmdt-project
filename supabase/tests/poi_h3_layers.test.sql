begin;

create extension if not exists pgtap with schema extensions;
set local search_path = public, extensions;
select plan(8);

-- Fixture: one province + one child commune + linked & unlinked POIs + multi-resolution H3 cells.
insert into public.admin_units (id, code, name, level, valid_during, source, geom) values
  (
    '40000000-0000-4000-8000-000000000001',
    'H3POI-PROV',
    'Thành phố Thử Nghiệm H3 POI',
    'province',
    daterange('2025-07-01', null, '[)'),
    'Test suite',
    st_multi(st_setsrid(st_makeenvelope(10.0, 10.0, 11.0, 11.0, 4326), 4326))
  ),
  (
    '40000000-0000-4000-8000-000000000002',
    'H3POI-WARD',
    'Phường Thử Nghiệm H3 POI',
    'commune',
    daterange('2025-07-01', null, '[)'),
    'Test suite',
    st_multi(st_setsrid(st_makeenvelope(10.1, 10.1, 10.5, 10.5, 4326), 4326))
  );

update public.admin_units
set parent_id = '40000000-0000-4000-8000-000000000001'
where id = '40000000-0000-4000-8000-000000000002';

insert into public.pois (id, name, category, admin_unit_id, source, external_id, geom, sector, attributes) values
  (
    '41000000-0000-4000-8000-000000000001',
    'Cà Phê Phường Con',
    'Quán cà phê',
    '40000000-0000-4000-8000-000000000002',
    'test-suite',
    'ext-1',
    st_setsrid(st_makepoint(10.2, 10.2), 4326),
    'fnb',
    '{}'::jsonb
  ),
  (
    '41000000-0000-4000-8000-000000000002',
    'Nhà Hàng Chưa Gắn Phường Trong Tỉnh',
    'Nhà hàng',
    null,
    'test-suite',
    'ext-2',
    st_setsrid(st_makepoint(10.7, 10.7), 4326),
    'fnb',
    '{}'::jsonb
  ),
  (
    '41000000-0000-4000-8000-000000000003',
    'Tiệm Bánh Ngoài Tỉnh',
    'Tiệm bánh',
    null,
    'test-suite',
    'ext-3',
    st_setsrid(st_makepoint(12.5, 12.5), 4326),
    'fnb',
    '{}'::jsonb
  );

insert into public.h3_market_grid (h3_index, resolution, period_start, source, geom, metrics) values
  (
    '8041fffffffffff',
    0,
    date '2099-01-01',
    'test-h3',
    st_multi(st_setsrid(st_makeenvelope(9.0, 9.0, 12.0, 12.0, 4326), 4326)),
    '{"poiCount": 250}'::jsonb
  ),
  (
    '8841ac42b5fffff',
    8,
    date '2099-01-01',
    'test-h3',
    st_multi(st_setsrid(st_makeenvelope(10.2, 10.2, 10.25, 10.25, 4326), 4326)),
    '{"poiCount": 42}'::jsonb
  ),
  (
    '8941ac42b57ffff',
    9,
    date '2099-01-01',
    'test-h3',
    st_multi(st_setsrid(st_makeenvelope(10.21, 10.21, 10.22, 10.22, 4326), 4326)),
    '{"poiCount": 14}'::jsonb
  );

-- 1. Anonymous sessions cannot call list_h3_datasets
set local role anon;
select throws_ok(
  'select public.list_h3_datasets()',
  '42501',
  null,
  'Anonymous sessions cannot list H3 datasets'
);
reset role;

select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-000000000001', true);
set local role authenticated;

-- 2. list_h3_datasets aggregates distinct (period, resolution, source) with cellCount & maxPoiCount
select ok(
  exists (
    select 1
    from jsonb_array_elements(public.list_h3_datasets()) as item
    where item->>'periodStart' = '2099-01-01'
      and (item->>'resolution')::int = 8
      and item->>'source' = 'test-h3'
      and (item->>'cellCount')::int = 1
      and (item->>'maxPoiCount')::numeric = 42
  ),
  'list_h3_datasets returns aggregated metadata for H3 datasets'
);

-- 3. get_layer_geojson for H3 without explicit resolution locks onto a single zoom-matched resolution (never mixes res 0, 8, 9)
select is(
  jsonb_array_length(
    public.get_layer_geojson(
      'h3',
      10.0,
      10.0,
      11.0,
      11.0,
      10.5,
      date '2099-01-01',
      null,
      '{"periodStart": "2099-01-01", "source": "test-h3"}'::jsonb
    )->'features'
  ),
  1,
  'H3 layer query without explicit resolution returns only cells from one zoom-matched resolution'
);

select is(
  (
    public.get_layer_geojson(
      'h3',
      10.0,
      10.0,
      11.0,
      11.0,
      10.5,
      date '2099-01-01',
      null,
      '{"periodStart": "2099-01-01", "source": "test-h3"}'::jsonb
    )#>>'{features,0,properties,resolution}'
  )::int,
  8,
  'H3 layer query at zoom 10.5 automatically picks resolution 8 instead of continent-sized resolution 0'
);

select is(
  (
    public.get_layer_geojson(
      'h3',
      10.0,
      10.0,
      11.0,
      11.0,
      10.5,
      date '2099-01-01',
      null,
      '{"periodStart": "2099-01-01", "source": "test-h3"}'::jsonb
    )#>>'{features,0,properties,metricValue}'
  )::numeric,
  42::numeric,
  'H3 layer query defaults metricKey to poiCount and extracts numeric metricValue'
);

-- 4. get_layer_geojson for POI with a province adminUnitId includes child-ward POIs + unlinked POIs inside province
select is(
  jsonb_array_length(
    public.get_layer_geojson(
      'poi',
      9.5,
      9.5,
      13.0,
      13.0,
      10.0,
      date '2026-12-08',
      null,
      '{"adminUnitId": "40000000-0000-4000-8000-000000000001"}'::jsonb
    )->'features'
  ),
  2,
  'POI layer query scoped to a province includes venues linked to child communes and unlinked venues inside the province'
);

-- 5. get_layer_geojson for POI with a commune adminUnitId narrows to that commune only
select is(
  jsonb_array_length(
    public.get_layer_geojson(
      'poi',
      9.5,
      9.5,
      13.0,
      13.0,
      10.0,
      date '2026-12-08',
      null,
      '{"adminUnitId": "40000000-0000-4000-8000-000000000002"}'::jsonb
    )->'features'
  ),
  1,
  'POI layer query scoped to a commune returns only venues inside that commune'
);

-- 6. Unknown adminUnitId UUID returns empty FeatureCollection gracefully without throwing
select is(
  jsonb_array_length(
    public.get_layer_geojson(
      'poi',
      9.5,
      9.5,
      13.0,
      13.0,
      10.0,
      date '2026-12-08',
      null,
      '{"adminUnitId": "49999999-0000-4000-8000-000000000099"}'::jsonb
    )->'features'
  ),
  0,
  'POI layer query with non-existent adminUnitId returns empty features safely'
);

reset role;

select * from finish();
rollback;
