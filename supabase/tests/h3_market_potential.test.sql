begin;
create extension if not exists pgtap with schema extensions;
set local search_path = public, extensions;
select plan(12);

insert into public.h3_market_grid (h3_index, resolution, period_start, source, geom, metrics)
select code, 8, date '2099-10-01', src,
  st_multi(st_makeenvelope(x, 12, x + 0.01, 12.01, 4326)), payload::jsonb
from (values
  ('8841ac42b1fffff', 'test-rank', 12.01, '{"poiCount":4,"populationEst":901,"sectors":{"fnb":2,"retail":1}}'),
  ('8841ac42b3fffff', 'test-rank', 12.09, '{"poiCount":1,"populationEst":600,"sectors":{"fnb":1}}'),
  ('8841ac42b9fffff', 'test-rank', 12.12, '{"poiCount":1,"populationEst":999,"sectors":{"fnb":1}}'),
  ('8841ac42b1fffff', 'other', 12.01, '{"poiCount":1,"populationEst":999,"sectors":{"fnb":1}}')
) as cells(code, src, x, payload);

set local role anon;
select throws_ok(
  $$select public.rank_h3_potential(12,12,12.095,13,'2099-10-01',8,'test-rank','potential.fnb')$$,
  '42501', null, 'Anonymous callers cannot rank cells'
);
reset role;
select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-000000000001', true);
set local role authenticated;

select is(public.extract_h3_metric_value('{"populationEst":0,"sectors":{"fnb":2}}','potential.fnb'),
  0::float8, 'Zero population remains zero');
select is(public.extract_h3_metric_value('{"populationEst":90,"sectors":{"fnb":0}}','potential.fnb'),
  null::float8, 'Zero denominator is undefined');
select is(public.extract_h3_metric_value('{"populationEst":90,"poiCount":0,"sectors":{}}','potential.fnb'),
  null::float8, 'Sparse observed zero is not a score');
select is(public.extract_h3_metric_value('{"sectors":{"fnb":2}}','potential.fnb'),
  null::float8, 'Missing population is not zero');
select ok(exists (select from jsonb_array_elements(public.list_h3_datasets()) d
  where d->>'source' = 'test-rank' and d->'availableMetrics' ? 'potential.fnb'
    and not (d->'availableMetrics' ? 'potential.health')), 'Only available sectors are offered');
select is((public.get_layer_geojson('h3',12,12,12.03,13,10,date '2099-10-01',null,
  '{"source":"test-rank","periodStart":"2099-10-01","resolution":8,"metric":"potential.fnb"}')
  #>>'{features,0,properties,metricValue}')::numeric, 450.5::numeric, 'Map retains fractional ratios');
select is(jsonb_array_length(public.rank_h3_potential(12,12,12.095,13,'2099-10-01',8,'test-rank','potential.fnb')->'features'),
  2, 'Only matching dataset and intersecting cells');
select is(public.rank_h3_potential(12,12,12.095,13,'2099-10-01',8,'test-rank','potential.fnb')
  #>>'{features,0,properties,h3Index}', '8841ac42b3fffff', 'Partial edge cell ranks first');
select is(public.rank_h3_potential(12,12,12.095,13,'2099-10-01',8,'test-rank','potential.retail')
  #>>'{features,0,properties,h3Index}', '8841ac42b1fffff', 'Ranking changes by sector');
select is(public.rank_h3_potential(12,12,12.095,13,'2099-10-01',9,'test-rank','potential.fnb')
  ->'features', '[]'::jsonb, 'No fallback to another resolution');
reset role;
insert into public.h3_market_grid (h3_index, resolution, period_start, source, geom, metrics)
select lpad(to_hex(i),15,'0'), 8, date '2099-10-01', 'test-rank',
  st_multi(st_makeenvelope(12.04,12,12.05,12.01,4326)),
  '{"poiCount":1,"populationEst":100,"sectors":{"fnb":1}}'::jsonb
from generate_series(1,2001) i;
set local role authenticated;
select is(
  (select array_agg(item #>> '{properties,h3Index}' order by n)
   from jsonb_array_elements(public.rank_h3_potential(12,12,12.095,13,'2099-10-01',8,'test-rank','potential.fnb')
     -> 'features') with ordinality as ranked(item,n)),
  array['8841ac42b3fffff','8841ac42b1fffff','000000000000001','000000000000002','000000000000003'],
  'Rank the full viewport before limiting, break ties by index'
);
select * from finish();
rollback;
