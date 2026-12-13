begin;

create extension if not exists pgtap with schema extensions;
set local search_path = public, extensions;
select plan(12);

-- Fixture: 1 province, 1 commune, 3 multi-sector POIs, 2 multi-metric H3 cells (1 active, 1 zero-filled)
insert into public.admin_units (id, code, name, level, valid_during, source, geom) values
  (
    '52000000-0000-4000-8000-000000000001',
    'RESTRUCT-PROV',
    'Thành phố Thử Tái Cấu Trúc',
    'province',
    daterange('2025-07-01', null, '[)'),
    'Test suite',
    st_multi(st_setsrid(st_makeenvelope(12.0, 12.0, 13.0, 13.0, 4326), 4326))
  ),
  (
    '52000000-0000-4000-8000-000000000002',
    'RESTRUCT-WARD',
    'Phường Thử Tái Cấu Trúc',
    'commune',
    daterange('2025-07-01', null, '[)'),
    'Test suite',
    st_multi(st_setsrid(st_makeenvelope(12.1, 12.1, 12.5, 12.5, 4326), 4326))
  );

update public.admin_units
set parent_id = '52000000-0000-4000-8000-000000000001'
where id = '52000000-0000-4000-8000-000000000002';

insert into public.pois (id, name, category, admin_unit_id, source, external_id, geom, sector, attributes) values
  (
    '53000000-0000-4000-8000-000000000001',
    'Quán Cà Phê Mẫu',
    'Quán cà phê',
    '52000000-0000-4000-8000-000000000002',
    'osm_geofabrik',
    'osm:node/9001',
    st_setsrid(st_makepoint(12.2, 12.2), 4326),
    'fnb',
    '{}'::jsonb
  ),
  (
    '53000000-0000-4000-8000-000000000002',
    'Nhà Thuốc Mẫu',
    'Nhà thuốc',
    '52000000-0000-4000-8000-000000000002',
    'osm_geofabrik',
    'osm:node/9002',
    st_setsrid(st_makepoint(12.201, 12.2), 4326),
    'health',
    '{}'::jsonb
  ),
  (
    '53000000-0000-4000-8000-000000000003',
    'Siêu Thị Mẫu',
    'Siêu thị & Mini-mart',
    '52000000-0000-4000-8000-000000000002',
    'osm_geofabrik',
    'osm:node/9003',
    st_setsrid(st_makepoint(12.202, 12.2), 4326),
    'retail',
    '{}'::jsonb
  );

insert into public.h3_market_grid (h3_index, resolution, period_start, source, geom, metrics) values
  (
    '8841ac42b1fffff',
    8,
    date '2099-06-01',
    'webgis_h3_v2',
    st_multi(st_setsrid(st_makeenvelope(12.18, 12.18, 12.24, 12.24, 4326), 4326)),
    '{"poiCount": 12, "sectors": {"fnb": 7, "retail": 3, "health": 2}, "populationEst": 4500, "incomeEst": 8200000}'::jsonb
  ),
  (
    '8841ac42b3fffff',
    8,
    date '2099-06-01',
    'webgis_h3_v2',
    st_multi(st_setsrid(st_makeenvelope(12.30, 12.30, 12.36, 12.36, 4326), 4326)),
    '{"poiCount": 0, "sectors": {}, "populationEst": 180, "incomeEst": 5400000}'::jsonb
  ),
  (
    '8841ac42b9fffff',
    8,
    date '2099-05-01',
    'legacy-single',
    st_multi(st_setsrid(st_makeenvelope(12.40, 12.40, 12.46, 12.46, 4326), 4326)),
    '{"poiCount": 5}'::jsonb
  );

-- 1. Anonymous role cannot call extract_h3_metric_value
set local role anon;
select throws_ok(
  $$select public.extract_h3_metric_value('{"poiCount": 5}'::jsonb, 'poiCount')$$,
  '42501',
  null,
  'Anonymous sessions cannot call extract_h3_metric_value'
);
reset role;

select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-000000000001', true);
set local role authenticated;

-- 2. Nested sector extraction returns exact count for populated sector
select is(
  public.extract_h3_metric_value('{"poiCount": 12, "sectors": {"fnb": 7, "health": 2}}'::jsonb, 'sectors.health'),
  2.0::double precision,
  'extract_h3_metric_value reads nested sector count'
);

-- 3. H3-04: surveyed zero-fill cell returns 0.0 (not null) for missing sector key
select is(
  public.extract_h3_metric_value('{"poiCount": 0, "sectors": {}}'::jsonb, 'sectors.retail'),
  0.0::double precision,
  'extract_h3_metric_value returns 0 for observed zero-filled H3 cell'
);

-- 4. H3-04: legacy single-metric cell without sectors object returns null for sector metrics
select is(
  public.extract_h3_metric_value('{"poiCount": 5}'::jsonb, 'sectors.retail'),
  null::double precision,
  'extract_h3_metric_value returns null when dataset has no sector breakdown'
);

-- 5. list_h3_datasets reports zeroCellCount, maxPopulationEst, and availableMetrics
select ok(
  exists (
    select 1
    from jsonb_array_elements(public.list_h3_datasets()) as item
    where item->>'periodStart' = '2099-06-01'
      and item->>'source' = 'webgis_h3_v2'
      and (item->>'cellCount')::int = 2
      and (item->>'zeroCellCount')::int = 1
      and (item->>'maxPopulationEst')::numeric = 4500
      and (item->'availableMetrics') ? 'sectors.health'
      and (item->'availableMetrics') ? 'populationEst'
      and (item->'availableMetrics') ? 'incomeEst'
  ),
  'list_h3_datasets surfaces availableMetrics, zeroCellCount, and maxPopulationEst'
);

-- 6. get_layer_geojson for H3 extracts populationEst metric accurately
select is(
  (
    public.get_layer_geojson(
      'h3', 12.15, 12.15, 12.26, 12.26, 10.5, date '2099-06-01', null,
      '{"periodStart": "2099-06-01", "resolution": 8, "source": "webgis_h3_v2", "metric": "populationEst"}'::jsonb
    )#>>'{features,0,properties,metricValue}'
  )::numeric,
  4500::numeric,
  'H3 layer extracts populationEst metricValue'
);

-- 7. get_layer_geojson for H3 returns 0 (not null) for zero-filled cell on sectors.fnb
select is(
  (
    public.get_layer_geojson(
      'h3', 12.28, 12.28, 12.38, 12.38, 10.5, date '2099-06-01', null,
      '{"periodStart": "2099-06-01", "resolution": 8, "source": "webgis_h3_v2", "metric": "sectors.fnb"}'::jsonb
    )#>>'{features,0,properties,metricValue}'
  )::numeric,
  0::numeric,
  'H3 layer returns 0 for observed zero-filled cell on nested sector metric'
);

-- 8. get_layer_geojson for POI filters by sector and exposes sector property
select is(
  jsonb_array_length(
    public.get_layer_geojson(
      'poi', 12.0, 12.0, 13.0, 13.0, 12.0, date '2026-12-13', null,
      '{"sector": "health"}'::jsonb
    )->'features'
  ),
  1,
  'POI layer filters accurately by sector'
);

select is(
  public.get_layer_geojson(
    'poi', 12.0, 12.0, 13.0, 13.0, 12.0, date '2026-12-13', null,
    '{"sector": "health"}'::jsonb
  )#>>'{features,0,properties,sector}',
  'health',
  'POI layer features expose sector property'
);

-- 9. get_layer_geojson for POI supports categories[] multi-select filter
select is(
  jsonb_array_length(
    public.get_layer_geojson(
      'poi', 12.0, 12.0, 13.0, 13.0, 12.0, date '2026-12-13', null,
      '{"categories": ["Quán cà phê", "Nhà thuốc"]}'::jsonb
    )->'features'
  ),
  2,
  'POI layer filters accurately by categories array'
);

-- 10. get_poi_summary supports p_sector and returns bySector
select is(
  (public.get_poi_summary(p_admin_unit_id => '52000000-0000-4000-8000-000000000002', p_sector => 'retail'))->>'total',
  '1',
  'get_poi_summary filters by p_sector'
);

-- 11. analyze_buffer_zone supports p_sector and returns bySector
select is(
  (public.analyze_buffer_zone(12.2, 12.2, 1000, null, date '2026-12-13', 'health'))->>'totalPois',
  '1',
  'analyze_buffer_zone filters by p_sector'
);

reset role;

select * from finish();
rollback;
