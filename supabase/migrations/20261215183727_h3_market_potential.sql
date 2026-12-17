-- H3 only. Keep the existing layer RPC and its JSON contract unchanged.
create or replace function public.extract_h3_metric_value(
  p_metrics jsonb,
  p_metric_key text
)
returns double precision
language plpgsql
immutable
set search_path = ''
as $$
declare
  clean_key text := nullif(btrim(coalesce(p_metric_key, '')), '');
  sector_key text;
  raw_val text;
  residents double precision;
  competitors double precision;
begin
  if p_metrics is null or jsonb_typeof(p_metrics) <> 'object' or clean_key is null then
    return null;
  end if;

  if clean_key like 'potential.%' then
    sector_key := substring(clean_key from 11);
    if sector_key not in ('fnb','retail','health','finance','education','anchor') then
      return null;
    end if;
    residents := public.extract_h3_metric_value(p_metrics, 'populationEst');
    competitors := public.extract_h3_metric_value(p_metrics, 'sectors.' || sector_key);
    -- An observed zero population is valid. A zero denominator has no defined ratio.
    if residents >= 0 and competitors > 0 then
      return residents / competitors;
    end if;
    return null;
  end if;

  if clean_key like 'sectors.%' then
    sector_key := substring(clean_key from 9);
    if sector_key = '' then
      return null;
    end if;
    if jsonb_typeof(p_metrics -> 'sectors') = 'object' then
      raw_val := p_metrics -> 'sectors' ->> sector_key;
      if raw_val ~ '^-?\d+(\.\d+)?$' then
        return raw_val::double precision;
      end if;
      -- Observed surveyed cell (carries numeric poiCount and sectors map) with 0 venues in this sector.
      if (p_metrics ->> 'poiCount') ~ '^-?\d+(\.\d+)?$' then
        return 0.0;
      end if;
    end if;
    return null;
  end if;

  raw_val := p_metrics ->> clean_key;
  if raw_val ~ '^-?\d+(\.\d+)?$' then
    return raw_val::double precision;
  end if;

  return null;
end;
$$;

revoke all on function public.extract_h3_metric_value(jsonb, text) from public, anon, authenticated;
grant execute on function public.extract_h3_metric_value(jsonb, text) to authenticated, service_role;

-- 2. Upgrade list_h3_datasets() to report available multi-metrics & zero-cell coverage
create or replace function public.list_h3_datasets()
returns jsonb
language sql
stable
security invoker
set search_path = extensions, pg_catalog
as $$
  select coalesce(
    jsonb_agg(
      jsonb_build_object(
        'periodStart', sub.period_start,
        'resolution', sub.resolution,
        'source', sub.source,
        'cellCount', sub.cell_count,
        'zeroCellCount', sub.zero_cell_count,
        'maxPoiCount', sub.max_poi_count,
        'maxPopulationEst', sub.max_population_est,
        'availableMetrics', to_jsonb(
          array_remove(
            array[
              case when sub.has_poi_count then 'poiCount' end,
              case when sub.has_fnb then 'sectors.fnb' end,
              case when sub.has_retail then 'sectors.retail' end,
              case when sub.has_health then 'sectors.health' end,
              case when sub.has_finance then 'sectors.finance' end,
              case when sub.has_education then 'sectors.education' end,
              case when sub.has_anchor then 'sectors.anchor' end,
              case when sub.has_pop_est then 'populationEst' end,
              case when sub.has_inc_est then 'incomeEst' end,
              case when sub.has_pop_est and sub.has_fnb then 'potential.fnb' end,
              case when sub.has_pop_est and sub.has_retail then 'potential.retail' end,
              case when sub.has_pop_est and sub.has_health then 'potential.health' end,
              case when sub.has_pop_est and sub.has_finance then 'potential.finance' end,
              case when sub.has_pop_est and sub.has_education then 'potential.education' end,
              case when sub.has_pop_est and sub.has_anchor then 'potential.anchor' end
            ],
            null
          )
        )
      )
      order by sub.period_start desc, (sub.source = 'webgis_h3_v2') desc, sub.resolution asc, sub.source asc
    ),
    '[]'::jsonb
  )
  from (
    select
      g.period_start,
      g.resolution,
      g.source,
      count(*)::integer as cell_count,
      count(*) filter (where (g.metrics ->> 'poiCount') = '0')::integer as zero_cell_count,
      max(public.extract_h3_metric_value(g.metrics, 'poiCount')) as max_poi_count,
      max(public.extract_h3_metric_value(g.metrics, 'populationEst')) as max_population_est,
      bool_or(g.metrics ? 'poiCount') as has_poi_count,
      bool_or(g.metrics ? 'populationEst') as has_pop_est,
      bool_or(g.metrics ? 'incomeEst') as has_inc_est,
      bool_or(jsonb_typeof(g.metrics -> 'sectors') = 'object' and (g.metrics -> 'sectors') ? 'fnb') as has_fnb,
      bool_or(jsonb_typeof(g.metrics -> 'sectors') = 'object' and (g.metrics -> 'sectors') ? 'retail') as has_retail,
      bool_or(jsonb_typeof(g.metrics -> 'sectors') = 'object' and (g.metrics -> 'sectors') ? 'health') as has_health,
      bool_or(jsonb_typeof(g.metrics -> 'sectors') = 'object' and (g.metrics -> 'sectors') ? 'finance') as has_finance,
      bool_or(jsonb_typeof(g.metrics -> 'sectors') = 'object' and (g.metrics -> 'sectors') ? 'education') as has_education,
      bool_or(jsonb_typeof(g.metrics -> 'sectors') = 'object' and (g.metrics -> 'sectors') ? 'anchor') as has_anchor
    from public.h3_market_grid g
    group by g.period_start, g.resolution, g.source
  ) sub;
$$;

revoke all on function public.list_h3_datasets() from public, anon;
grant execute on function public.list_h3_datasets() to authenticated, service_role;

-- Rank before fetching geometry. The shared map layer caps its own results at 2,000.
create function public.rank_h3_potential(
  p_west double precision, p_south double precision, p_east double precision, p_north double precision,
  p_period date, p_resolution integer, p_source text, p_metric text
)
returns jsonb language sql stable security invoker
set search_path = extensions, pg_catalog
as $$
  with ranked as materialized (
    select g.id, g.h3_index, v.score
    from public.h3_market_grid g
    cross join lateral (select public.extract_h3_metric_value(g.metrics, p_metric) as score) v
    where p_metric in ('potential.fnb','potential.retail','potential.health',
                       'potential.finance','potential.education','potential.anchor')
      and g.source = p_source and g.resolution = p_resolution and g.period_start = p_period
      and st_intersects(g.geom, st_makeenvelope(p_west, p_south, p_east, p_north, 4326))
      and v.score > 0
    order by v.score desc, g.h3_index
    limit 5
  )
  select jsonb_build_object('type', 'FeatureCollection', 'features', coalesce(jsonb_agg(
    jsonb_build_object('type', 'Feature', 'id', g.id, 'geometry', st_asgeojson(g.geom)::jsonb,
      'properties', jsonb_build_object(
        'h3Index', g.h3_index, 'resolution', g.resolution, 'periodStart', g.period_start,
        'source', g.source, 'metrics', g.metrics, 'metricKey', p_metric, 'metricValue', r.score
      )
    ) order by r.score desc, r.h3_index
  ), '[]'::jsonb))
  from ranked r join public.h3_market_grid g on g.id = r.id;
$$;

revoke all on function public.rank_h3_potential(float8,float8,float8,float8,date,integer,text,text) from public, anon;
grant execute on function public.rank_h3_potential(float8,float8,float8,float8,date,integer,text,text) to authenticated, service_role;
