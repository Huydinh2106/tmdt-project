-- Interactive Buffer & Multi-Ring Trade Area Analysis with PostGIS ST_Intersection Demographics:
-- 1. Upgrade `public.analyze_buffer_zone` (replacing the 4-parameter signature cleanly to avoid default-arg
--    overload ambiguity) with:
--      * optional `p_as_of_date` aligned with time-versioned `public.admin_units.valid_during`;
--      * areal-weighted (`ST_Intersection` geodesic area ratio) estimation of population, households,
--        and population-weighted monthly per-capita income at the finest available administrative level
--        (`commune` -> `district` -> `province`, preventing parent/child double-counting);
--      * transparent breakdown of intersecting administrative units (`intersectingUnits`) with period & source;
--      * enriched nearest-POI metadata (`address`, `adminUnitId`) and single-resolution H3 summary.
-- 2. Add `public.analyze_multi_ring_buffer` to evaluate concentric trade-area rings (e.g. 500m, 1km, 3km, 5km)
--    in a single spatial pass, returning both cumulative (0 -> R) and ring-band (R_prev -> R) metrics.
-- Both RPCs are STABLE + SECURITY INVOKER so per-user RLS remains strictly enforced.

drop function if exists public.analyze_buffer_zone(double precision, double precision, double precision, text);

create or replace function public.analyze_buffer_zone(
  p_lng double precision,
  p_lat double precision,
  p_radius_meters double precision default 2000,
  p_category text default null,
  p_as_of_date date default current_date
)
returns jsonb
language plpgsql
stable
security invoker
set search_path = extensions, pg_catalog
as $$
declare
  v_radius_m double precision := greatest(100.0, least(coalesce(p_radius_meters, 2000.0), 25000.0));
  v_clean_category text := nullif(btrim(coalesce(p_category, '')), '');
  v_effective_date date := coalesce(p_as_of_date, current_date);
  v_center_geog geography;
  v_buffer_geog geography;
  v_buffer_geom geometry;
  v_buffer_area_m2 double precision;
  v_area_km2 numeric;
  v_total_pois bigint := 0;
  v_categories_arr jsonb := '[]'::jsonb;
  v_nearest_arr jsonb := '[]'::jsonb;
  v_spatial_level text := null;
  v_intersecting_count integer := 0;
  v_covered_area_km2 numeric := 0;
  v_land_coverage_pct numeric := 0;
  v_est_pop bigint := null;
  v_pop_density numeric := null;
  v_est_hh bigint := null;
  v_est_income numeric := null;
  v_demo_period_start date := null;
  v_demo_period_end date := null;
  v_demo_source text := null;
  v_inc_period_start date := null;
  v_inc_period_end date := null;
  v_inc_source text := null;
  v_intersecting_units_arr jsonb := '[]'::jsonb;
  v_demographics_obj jsonb;
  v_h3_period date := null;
  v_h3_target_res smallint := null;
  v_h3_res smallint := null;
  v_h3_summary_obj jsonb;
begin
  if p_lng is null or p_lat is null
    or not (p_lng between -180 and 180 and p_lat between -90 and 90) then
    raise exception 'Invalid coordinates' using errcode = '22023';
  end if;

  v_center_geog := st_setsrid(st_makepoint(p_lng, p_lat), 4326)::geography;
  v_buffer_geog := st_buffer(v_center_geog, v_radius_m, 16);
  v_buffer_geom := v_buffer_geog::geometry;
  v_buffer_area_m2 := greatest(st_area(v_buffer_geog), 1.0);
  v_area_km2 := round((pi() * power(v_radius_m / 1000.0, 2))::numeric, 3);

  -- 1. Points of Interest inside the buffer disk
  with in_buffer as (
    select
      p.id,
      p.name,
      p.category,
      p.source,
      nullif(p.attributes->>'address', '') as address,
      p.admin_unit_id,
      u.name as admin_unit_name,
      st_x(p.geom) as lng,
      st_y(p.geom) as lat,
      st_distance(p.geom::geography, v_center_geog) as distance_m
    from public.pois p
    left join public.admin_units u on u.id = p.admin_unit_id
    where p.geom && v_buffer_geom
      and st_dwithin(p.geom::geography, v_center_geog, v_radius_m)
      and (v_clean_category is null or lower(p.category) = lower(v_clean_category))
  ),
  cat_counts as (
    select ib.category, count(*)::bigint as total
    from in_buffer ib
    group by ib.category
    order by total desc, ib.category asc
    limit 15
  ),
  nearest as (
    select
      ib.id,
      ib.name,
      ib.category,
      ib.source,
      ib.address,
      ib.admin_unit_id,
      ib.admin_unit_name,
      ib.lng,
      ib.lat,
      ib.distance_m
    from in_buffer ib
    order by ib.distance_m asc, ib.name asc
    limit 12
  )
  select
    (select count(*) from in_buffer),
    coalesce(
      (
        select jsonb_agg(
          jsonb_build_object('category', cc.category, 'count', cc.total)
          order by cc.total desc, cc.category asc
        )
        from cat_counts cc
      ),
      '[]'::jsonb
    ),
    coalesce(
      (
        select jsonb_agg(
          jsonb_build_object(
            'id', n.id,
            'name', n.name,
            'category', n.category,
            'source', n.source,
            'address', n.address,
            'adminUnitId', n.admin_unit_id,
            'adminUnitName', n.admin_unit_name,
            'lng', round(n.lng::numeric, 6),
            'lat', round(n.lat::numeric, 6),
            'distanceMeters', round(n.distance_m::numeric, 0)
          )
          order by n.distance_m asc, n.name asc
        )
        from nearest n
      ),
      '[]'::jsonb
    )
  into v_total_pois, v_categories_arr, v_nearest_arr;

  -- 2. Finest non-overlapping administrative partition valid on v_effective_date
  select u.level
  into v_spatial_level
  from public.admin_units u
  where u.valid_during @> v_effective_date
    and u.geom && v_buffer_geom
    and st_intersects(u.geom, v_buffer_geom)
  order by case u.level
    when 'commune' then 1
    when 'district' then 2
    else 3
  end
  limit 1;

  if v_spatial_level is not null then
    with raw_hits as (
      select
        u.id,
        u.code,
        u.name,
        u.level,
        p.name as parent_name,
        st_xmin(u.geom) as west,
        st_ymin(u.geom) as south,
        st_xmax(u.geom) as east,
        st_ymax(u.geom) as north,
        ua.unit_area_m2,
        case
          when st_coveredby(u.geom, v_buffer_geom) then ua.unit_area_m2
          when st_coveredby(v_buffer_geom, u.geom) then v_buffer_area_m2
          else st_area(st_intersection(st_makevalid(u.geom), v_buffer_geom)::geography)
        end as inter_area_m2,
        (
          select l.from_unit_id
          from public.admin_lineage l
          join public.admin_units f on f.id = l.from_unit_id and f.level = u.level
          where l.to_unit_id = u.id
            and (select count(*) from public.admin_lineage li where li.to_unit_id = u.id) = 1
            and (select count(*) from public.admin_lineage lo where lo.from_unit_id = l.from_unit_id) = 1
          limit 1
        ) as pred_1to1_id
      from public.admin_units u
      left join public.admin_units p on p.id = u.parent_id
      cross join lateral (
        select st_area(u.geom::geography) as unit_area_m2
      ) ua
      where u.valid_during @> v_effective_date
        and u.level = v_spatial_level
        and u.geom && v_buffer_geom
        and st_intersects(u.geom, v_buffer_geom)
    ),
    unit_slices as (
      select
        h.id,
        h.code,
        h.name,
        h.level,
        h.parent_name,
        h.west,
        h.south,
        h.east,
        h.north,
        h.unit_area_m2,
        h.inter_area_m2,
        least(1.0::double precision, greatest(0.0::double precision, h.inter_area_m2 / nullif(h.unit_area_m2, 0))) as overlap_ratio,
        least(1.0::double precision, greatest(0.0::double precision, h.inter_area_m2 / nullif(v_buffer_area_m2, 0))) as buffer_share,
        d_pop.population,
        d_pop.period_start as pop_period_start,
        d_pop.period_end as pop_period_end,
        d_pop.source as pop_source,
        d_hh.households,
        d_hh.period_start as hh_period_start,
        d_hh.period_end as hh_period_end,
        d_hh.source as hh_source,
        d_inc.income_per_capita_monthly_vnd as income_vnd,
        d_inc.period_start as inc_period_start,
        d_inc.period_end as inc_period_end,
        d_inc.source as inc_source
      from raw_hits h
      left join lateral (
        select dt.population, dt.period_start, dt.period_end, dt.source
        from public.demographics_timeseries dt
        where (dt.admin_unit_id = h.id or (h.pred_1to1_id is not null and dt.admin_unit_id = h.pred_1to1_id))
          and dt.population is not null
        order by (dt.admin_unit_id = h.id) desc, (dt.period_start <= v_effective_date) desc, dt.period_end desc, dt.period_start desc, dt.source asc
        limit 1
      ) d_pop on true
      left join lateral (
        select dt.households, dt.period_start, dt.period_end, dt.source
        from public.demographics_timeseries dt
        where (dt.admin_unit_id = h.id or (h.pred_1to1_id is not null and dt.admin_unit_id = h.pred_1to1_id))
          and dt.households is not null
        order by (dt.admin_unit_id = h.id) desc, (dt.period_start <= v_effective_date) desc, dt.period_end desc, dt.period_start desc, dt.source asc
        limit 1
      ) d_hh on true
      left join lateral (
        select dt.income_per_capita_monthly_vnd, dt.period_start, dt.period_end, dt.source
        from public.demographics_timeseries dt
        where (dt.admin_unit_id = h.id or (h.pred_1to1_id is not null and dt.admin_unit_id = h.pred_1to1_id))
          and dt.income_per_capita_monthly_vnd is not null
        order by (dt.admin_unit_id = h.id) desc, (dt.period_start <= v_effective_date) desc, dt.period_end desc, dt.period_start desc, dt.source asc
        limit 1
      ) d_inc on true
      where h.inter_area_m2 > 0
    ),
    top_units as (
      select us.*
      from unit_slices us
      order by us.inter_area_m2 desc, us.name asc
      limit 12
    ),
    lead_pop_meta as (
      select us.pop_period_start, us.pop_period_end, us.pop_source
      from unit_slices us
      where us.population is not null
      order by us.inter_area_m2 desc, us.name asc
      limit 1
    ),
    lead_inc_meta as (
      select us.inc_period_start, us.inc_period_end, us.inc_source
      from unit_slices us
      where us.income_vnd is not null
      order by us.inter_area_m2 desc, us.name asc
      limit 1
    )
    select
      count(*)::integer,
      round((coalesce(sum(s.inter_area_m2), 0) / 1000000.0)::numeric, 3),
      least(100.0, round((coalesce(sum(s.buffer_share), 0) * 100.0)::numeric, 1)),
      case
        when count(s.population) > 0
          then round(sum(s.population::numeric * s.overlap_ratio::numeric))::bigint
        else null
      end,
      case
        when count(s.households) > 0
          then round(sum(s.households::numeric * s.overlap_ratio::numeric))::bigint
        else null
      end,
      case
        when sum(
          case
            when s.income_vnd is not null and s.population is not null and s.population > 0
              then s.population::numeric * s.overlap_ratio::numeric
            else 0
          end
        ) > 0
          then round(
            sum(
              case
                when s.income_vnd is not null and s.population is not null and s.population > 0
                  then s.income_vnd * s.population::numeric * s.overlap_ratio::numeric
                else 0
              end
            )
            / sum(
              case
                when s.income_vnd is not null and s.population is not null and s.population > 0
                  then s.population::numeric * s.overlap_ratio::numeric
                else 0
              end
            )
          )
        when sum(case when s.income_vnd is not null then s.inter_area_m2::numeric else 0 end) > 0
          then round(
            sum(case when s.income_vnd is not null then s.income_vnd * s.inter_area_m2::numeric else 0 end)
            / sum(case when s.income_vnd is not null then s.inter_area_m2::numeric else 0 end)
          )
        else null
      end,
      (select lpm.pop_period_start from lead_pop_meta lpm),
      (select lpm.pop_period_end from lead_pop_meta lpm),
      (select lpm.pop_source from lead_pop_meta lpm),
      (select lim.inc_period_start from lead_inc_meta lim),
      (select lim.inc_period_end from lead_inc_meta lim),
      (select lim.inc_source from lead_inc_meta lim),
      coalesce(
        (
          select jsonb_agg(
            jsonb_build_object(
              'id', t.id,
              'code', t.code,
              'name', t.name,
              'level', t.level,
              'parentName', t.parent_name,
              'bounds', jsonb_build_array(
                round(t.west::numeric, 6),
                round(t.south::numeric, 6),
                round(t.east::numeric, 6),
                round(t.north::numeric, 6)
              ),
              'unitAreaKm2', round((t.unit_area_m2 / 1000000.0)::numeric, 3),
              'intersectionAreaKm2', round((t.inter_area_m2 / 1000000.0)::numeric, 3),
              'unitOverlapPct', round((t.overlap_ratio * 100.0)::numeric, 1),
              'bufferSharePct', round((t.buffer_share * 100.0)::numeric, 1),
              'population', t.population,
              'estimatedPopulation', case
                when t.population is not null then round(t.population::numeric * t.overlap_ratio::numeric)::bigint
                else null
              end,
              'estimatedHouseholds', case
                when t.households is not null then round(t.households::numeric * t.overlap_ratio::numeric)::bigint
                else null
              end,
              'incomePerCapitaMonthlyVnd', t.income_vnd,
              'periodStart', coalesce(t.pop_period_start, t.inc_period_start, t.hh_period_start),
              'periodEnd', coalesce(t.pop_period_end, t.inc_period_end, t.hh_period_end),
              'source', coalesce(t.pop_source, t.inc_source, t.hh_source)
            )
            order by t.inter_area_m2 desc, t.name asc
          )
          from top_units t
        ),
        '[]'::jsonb
      )
    into
      v_intersecting_count,
      v_covered_area_km2,
      v_land_coverage_pct,
      v_est_pop,
      v_est_hh,
      v_est_income,
      v_demo_period_start,
      v_demo_period_end,
      v_demo_source,
      v_inc_period_start,
      v_inc_period_end,
      v_inc_source,
      v_intersecting_units_arr
    from unit_slices s;
  end if;

  if v_est_pop is not null and v_covered_area_km2 > 0 then
    v_pop_density := round((v_est_pop::numeric / v_covered_area_km2), 1);
  end if;

  v_demographics_obj := jsonb_build_object(
    'spatialLevel', v_spatial_level,
    'intersectingUnitCount', v_intersecting_count,
    'coveredAreaKm2', v_covered_area_km2,
    'landCoveragePct', v_land_coverage_pct,
    'estimatedPopulation', v_est_pop,
    'populationDensityPerKm2', v_pop_density,
    'estimatedHouseholds', v_est_hh,
    'estimatedIncomeMonthlyVnd', v_est_income,
    'periodStart', v_demo_period_start,
    'periodEnd', v_demo_period_end,
    'source', v_demo_source,
    'incomePeriodStart', v_inc_period_start,
    'incomePeriodEnd', v_inc_period_end,
    'incomeSource', v_inc_source,
    'intersectingUnits', v_intersecting_units_arr
  );

  -- 3. Single-resolution H3 summary inside the buffer disk
  select max(g.period_start) into v_h3_period from public.h3_market_grid g;

  if v_h3_period is not null then
    v_h3_target_res := case
      when v_radius_m <= 1200 then 9
      when v_radius_m <= 6000 then 8
      else 7
    end;

    select sub.resolution
    into v_h3_res
    from (
      select distinct g.resolution
      from public.h3_market_grid g
      where g.period_start = v_h3_period
    ) sub
    order by abs(sub.resolution - v_h3_target_res), sub.resolution desc
    limit 1;

    select jsonb_build_object(
      'periodStart', v_h3_period,
      'resolution', v_h3_res,
      'cellCount', count(*)::bigint,
      'totalPoiMetric', coalesce(sum(case when (g.metrics->>'poiCount') ~ '^-?\d+(\.\d+)?$' then (g.metrics->>'poiCount')::numeric else 0 end), 0),
      'avgPoiMetric', round(coalesce(avg(case when (g.metrics->>'poiCount') ~ '^-?\d+(\.\d+)?$' then (g.metrics->>'poiCount')::numeric else null end), 0), 2)
    )
    into v_h3_summary_obj
    from public.h3_market_grid g
    where g.period_start = v_h3_period
      and (v_h3_res is null or g.resolution = v_h3_res)
      and g.geom && v_buffer_geom
      and st_intersects(g.geom, v_buffer_geom);
  else
    v_h3_summary_obj := jsonb_build_object(
      'periodStart', null,
      'resolution', null,
      'cellCount', 0,
      'totalPoiMetric', 0,
      'avgPoiMetric', 0
    );
  end if;

  return jsonb_build_object(
    'center', jsonb_build_array(round(p_lng::numeric, 6), round(p_lat::numeric, 6)),
    'asOfDate', v_effective_date,
    'radiusMeters', round(v_radius_m::numeric, 0),
    'areaKm2', v_area_km2,
    'categoryFilter', v_clean_category,
    'totalPois', v_total_pois,
    'densityPerKm2', case when v_area_km2 > 0 then round((v_total_pois::numeric / v_area_km2), 2) else 0 end,
    'poisPer10kPop', case
      when v_est_pop is not null and v_est_pop > 0
        then round((v_total_pois::numeric * 10000.0) / v_est_pop::numeric, 2)
      else null
    end,
    'byCategory', v_categories_arr,
    'nearestPois', v_nearest_arr,
    'demographics', v_demographics_obj,
    'h3Summary', v_h3_summary_obj
  );
end;
$$;

create or replace function public.analyze_multi_ring_buffer(
  p_lng double precision,
  p_lat double precision,
  p_radii_meters double precision[] default array[500, 1000, 3000, 5000],
  p_category text default null,
  p_as_of_date date default current_date
)
returns jsonb
language plpgsql
stable
security invoker
set search_path = extensions, pg_catalog
as $$
declare
  v_clean_category text := nullif(btrim(coalesce(p_category, '')), '');
  v_effective_date date := coalesce(p_as_of_date, current_date);
  v_clean_radii double precision[];
  v_max_radius double precision;
  v_center_geog geography;
  v_outer_geog geography;
  v_outer_geom geometry;
  v_outer_area_m2 double precision;
  v_spatial_level text := null;
  v_demo_period_start date := null;
  v_demo_period_end date := null;
  v_demo_source text := null;
  v_inc_period_start date := null;
  v_inc_period_end date := null;
  v_inc_source text := null;
  v_rings_arr jsonb := '[]'::jsonb;
  v_outer_units_arr jsonb := '[]'::jsonb;
begin
  if p_lng is null or p_lat is null
    or not (p_lng between -180 and 180 and p_lat between -90 and 90) then
    raise exception 'Invalid coordinates' using errcode = '22023';
  end if;

  select array_agg(dedup.r order by dedup.r asc)
  into v_clean_radii
  from (
    select distinct round(greatest(100.0, least(raw_r, 25000.0))::numeric, 0)::double precision as r
    from unnest(coalesce(p_radii_meters, array[500, 1000, 3000, 5000]::double precision[])) as raw_r
    where raw_r is not null and raw_r > 0
    order by 1 asc
    limit 6
  ) dedup;

  if v_clean_radii is null or array_length(v_clean_radii, 1) is null then
    v_clean_radii := array[500, 1000, 3000, 5000]::double precision[];
  end if;

  v_max_radius := v_clean_radii[array_length(v_clean_radii, 1)];
  v_center_geog := st_setsrid(st_makepoint(p_lng, p_lat), 4326)::geography;
  v_outer_geog := st_buffer(v_center_geog, v_max_radius, 16);
  v_outer_geom := v_outer_geog::geometry;
  v_outer_area_m2 := greatest(st_area(v_outer_geog), 1.0);

  select u.level
  into v_spatial_level
  from public.admin_units u
  where u.valid_during @> v_effective_date
    and u.geom && v_outer_geom
    and st_intersects(u.geom, v_outer_geom)
  order by case u.level
    when 'commune' then 1
    when 'district' then 2
    else 3
  end
  limit 1;

  with ring_defs as materialized (
    select
      rd.ord::integer as ord,
      coalesce(lag(rd.radius_m) over (order by rd.ord), 0.0) as inner_radius_m,
      rd.radius_m as outer_radius_m,
      bg.geog::geometry as ring_geom,
      greatest(st_area(bg.geog), 1.0) as ring_area_m2,
      round((pi() * power(rd.radius_m / 1000.0, 2))::numeric, 3) as cum_area_km2
    from unnest(v_clean_radii) with ordinality as rd(radius_m, ord)
    cross join lateral (
      select st_buffer(v_center_geog, rd.radius_m, 16) as geog
    ) bg
  ),
  outer_pois as materialized (
    select
      p.id,
      p.category,
      st_distance(p.geom::geography, v_center_geog) as distance_m
    from public.pois p
    where p.geom && v_outer_geom
      and st_dwithin(p.geom::geography, v_center_geog, v_max_radius)
      and (v_clean_category is null or lower(p.category) = lower(v_clean_category))
  ),
  outer_units_raw as (
    select
      u.id,
      u.code,
      u.name,
      u.level,
      p.name as parent_name,
      st_xmin(u.geom) as west,
      st_ymin(u.geom) as south,
      st_xmax(u.geom) as east,
      st_ymax(u.geom) as north,
      u.geom,
      st_makevalid(u.geom) as valid_geom,
      st_area(u.geom::geography) as unit_area_m2,
      (
        select l.from_unit_id
        from public.admin_lineage l
        join public.admin_units f on f.id = l.from_unit_id and f.level = u.level
        where l.to_unit_id = u.id
          and (select count(*) from public.admin_lineage li where li.to_unit_id = u.id) = 1
          and (select count(*) from public.admin_lineage lo where lo.from_unit_id = l.from_unit_id) = 1
        limit 1
      ) as pred_1to1_id
    from public.admin_units u
    left join public.admin_units p on p.id = u.parent_id
    where v_spatial_level is not null
      and u.valid_during @> v_effective_date
      and u.level = v_spatial_level
      and u.geom && v_outer_geom
      and st_intersects(u.geom, v_outer_geom)
  ),
  outer_units as materialized (
    select
      r.id,
      r.code,
      r.name,
      r.level,
      r.parent_name,
      r.west,
      r.south,
      r.east,
      r.north,
      r.geom,
      r.valid_geom,
      r.unit_area_m2,
      case
        when st_coveredby(r.geom, v_outer_geom) then r.unit_area_m2
        when st_coveredby(v_outer_geom, r.geom) then v_outer_area_m2
        else st_area(st_intersection(r.valid_geom, v_outer_geom)::geography)
      end as outer_inter_area_m2,
      d_pop.population,
      d_pop.period_start as pop_period_start,
      d_pop.period_end as pop_period_end,
      d_pop.source as pop_source,
      d_hh.households,
      d_hh.period_start as hh_period_start,
      d_hh.period_end as hh_period_end,
      d_hh.source as hh_source,
      d_inc.income_per_capita_monthly_vnd as income_vnd,
      d_inc.period_start as inc_period_start,
      d_inc.period_end as inc_period_end,
      d_inc.source as inc_source
    from outer_units_raw r
    left join lateral (
      select dt.population, dt.period_start, dt.period_end, dt.source
      from public.demographics_timeseries dt
      where (dt.admin_unit_id = r.id or (r.pred_1to1_id is not null and dt.admin_unit_id = r.pred_1to1_id))
        and dt.population is not null
      order by (dt.admin_unit_id = r.id) desc, (dt.period_start <= v_effective_date) desc, dt.period_end desc, dt.period_start desc, dt.source asc
      limit 1
    ) d_pop on true
    left join lateral (
      select dt.households, dt.period_start, dt.period_end, dt.source
      from public.demographics_timeseries dt
      where (dt.admin_unit_id = r.id or (r.pred_1to1_id is not null and dt.admin_unit_id = r.pred_1to1_id))
        and dt.households is not null
      order by (dt.admin_unit_id = r.id) desc, (dt.period_start <= v_effective_date) desc, dt.period_end desc, dt.period_start desc, dt.source asc
      limit 1
    ) d_hh on true
    left join lateral (
      select dt.income_per_capita_monthly_vnd, dt.period_start, dt.period_end, dt.source
      from public.demographics_timeseries dt
      where (dt.admin_unit_id = r.id or (r.pred_1to1_id is not null and dt.admin_unit_id = r.pred_1to1_id))
        and dt.income_per_capita_monthly_vnd is not null
      order by (dt.admin_unit_id = r.id) desc, (dt.period_start <= v_effective_date) desc, dt.period_end desc, dt.period_start desc, dt.source asc
      limit 1
    ) d_inc on true
  ),
  ring_demo_slices as (
    select
      rd.ord,
      ou.id,
      ou.population,
      ou.households,
      ou.income_vnd,
      inter.inter_area_m2,
      least(1.0::double precision, greatest(0.0::double precision, inter.inter_area_m2 / nullif(ou.unit_area_m2, 0))) as overlap_ratio
    from ring_defs rd
    join outer_units ou on ou.geom && rd.ring_geom and st_intersects(ou.geom, rd.ring_geom)
    cross join lateral (
      select case
        when st_coveredby(ou.geom, rd.ring_geom) then ou.unit_area_m2
        when st_coveredby(rd.ring_geom, ou.geom) then rd.ring_area_m2
        else st_area(st_intersection(ou.valid_geom, rd.ring_geom)::geography)
      end as inter_area_m2
    ) inter
    where inter.inter_area_m2 > 0
  ),
  ring_cum as (
    select
      rd.ord,
      rd.inner_radius_m,
      rd.outer_radius_m,
      rd.cum_area_km2,
      (select count(*)::bigint from outer_pois op where op.distance_m <= rd.outer_radius_m) as cum_pois,
      coalesce(ds.covered_area_m2, 0.0) as cum_covered_area_m2,
      ds.cum_pop,
      ds.cum_hh,
      ds.cum_inc_pop_num,
      ds.cum_inc_pop_den,
      ds.cum_inc_area_num,
      ds.cum_inc_area_den,
      coalesce(
        (
          select jsonb_agg(jsonb_build_object('category', tc.category, 'count', tc.cnt) order by tc.cnt desc, tc.category asc)
          from (
            select op.category, count(*)::bigint as cnt
            from outer_pois op
            where op.distance_m > rd.inner_radius_m and op.distance_m <= rd.outer_radius_m
            group by op.category
            order by cnt desc, op.category asc
            limit 4
          ) tc
        ),
        '[]'::jsonb
      ) as band_top_categories
    from ring_defs rd
    left join lateral (
      select
        sum(s.inter_area_m2) as covered_area_m2,
        case
          when count(s.population) > 0
            then round(sum(s.population::numeric * s.overlap_ratio::numeric))::bigint
          else null
        end as cum_pop,
        case
          when count(s.households) > 0
            then round(sum(s.households::numeric * s.overlap_ratio::numeric))::bigint
          else null
        end as cum_hh,
        coalesce(
          sum(
            case
              when s.income_vnd is not null and s.population is not null and s.population > 0
                then s.income_vnd * s.population::numeric * s.overlap_ratio::numeric
              else 0
            end
          ),
          0
        ) as cum_inc_pop_num,
        coalesce(
          sum(
            case
              when s.income_vnd is not null and s.population is not null and s.population > 0
                then s.population::numeric * s.overlap_ratio::numeric
              else 0
            end
          ),
          0
        ) as cum_inc_pop_den,
        coalesce(sum(case when s.income_vnd is not null then s.income_vnd * s.inter_area_m2::numeric else 0 end), 0) as cum_inc_area_num,
        coalesce(sum(case when s.income_vnd is not null then s.inter_area_m2::numeric else 0 end), 0) as cum_inc_area_den
      from ring_demo_slices s
      where s.ord = rd.ord
    ) ds on true
  ),
  ring_with_band as (
    select
      rc.*,
      round((rc.cum_area_km2 - coalesce(lag(rc.cum_area_km2) over (order by rc.ord), 0))::numeric, 3) as band_area_km2,
      greatest(0::bigint, rc.cum_pois - coalesce(lag(rc.cum_pois) over (order by rc.ord), 0::bigint)) as band_pois,
      greatest(0.0, rc.cum_covered_area_m2 - coalesce(lag(rc.cum_covered_area_m2) over (order by rc.ord), 0.0)) as band_covered_area_m2,
      case
        when rc.cum_pop is not null
          then greatest(0::bigint, rc.cum_pop - coalesce(lag(rc.cum_pop) over (order by rc.ord), 0::bigint))
        else null
      end as band_pop,
      case
        when rc.cum_hh is not null
          then greatest(0::bigint, rc.cum_hh - coalesce(lag(rc.cum_hh) over (order by rc.ord), 0::bigint))
        else null
      end as band_hh,
      case
        when rc.cum_inc_pop_den > 0 then round(rc.cum_inc_pop_num / rc.cum_inc_pop_den)
        when rc.cum_inc_area_den > 0 then round(rc.cum_inc_area_num / rc.cum_inc_area_den)
        else null
      end as cum_income,
      case
        when (rc.cum_inc_pop_den - coalesce(lag(rc.cum_inc_pop_den) over (order by rc.ord), 0)) > 0
          then round(
            (rc.cum_inc_pop_num - coalesce(lag(rc.cum_inc_pop_num) over (order by rc.ord), 0))
            / (rc.cum_inc_pop_den - coalesce(lag(rc.cum_inc_pop_den) over (order by rc.ord), 0))
          )
        when (rc.cum_inc_area_den - coalesce(lag(rc.cum_inc_area_den) over (order by rc.ord), 0)) > 0
          then round(
            (rc.cum_inc_area_num - coalesce(lag(rc.cum_inc_area_num) over (order by rc.ord), 0))
            / (rc.cum_inc_area_den - coalesce(lag(rc.cum_inc_area_den) over (order by rc.ord), 0))
          )
        else null
      end as band_income
    from ring_cum rc
  ),
  top_outer_units as (
    select
      ou.*,
      least(1.0::double precision, greatest(0.0::double precision, ou.outer_inter_area_m2 / nullif(ou.unit_area_m2, 0))) as overlap_ratio,
      least(1.0::double precision, greatest(0.0::double precision, ou.outer_inter_area_m2 / nullif(v_outer_area_m2, 0))) as buffer_share
    from outer_units ou
    where ou.outer_inter_area_m2 > 0
    order by ou.outer_inter_area_m2 desc, ou.name asc
    limit 12
  ),
  lead_pop_meta as (
    select ou.pop_period_start, ou.pop_period_end, ou.pop_source
    from outer_units ou
    where ou.population is not null and ou.outer_inter_area_m2 > 0
    order by ou.outer_inter_area_m2 desc, ou.name asc
    limit 1
  ),
  lead_inc_meta as (
    select ou.inc_period_start, ou.inc_period_end, ou.inc_source
    from outer_units ou
    where ou.income_vnd is not null and ou.outer_inter_area_m2 > 0
    order by ou.outer_inter_area_m2 desc, ou.name asc
    limit 1
  )
  select
    (select lpm.pop_period_start from lead_pop_meta lpm),
    (select lpm.pop_period_end from lead_pop_meta lpm),
    (select lpm.pop_source from lead_pop_meta lpm),
    (select lim.inc_period_start from lead_inc_meta lim),
    (select lim.inc_period_end from lead_inc_meta lim),
    (select lim.inc_source from lead_inc_meta lim),
    coalesce(
      (
        select jsonb_agg(
          jsonb_build_object(
            'innerRadiusMeters', round(rb.inner_radius_m::numeric, 0),
            'radiusMeters', round(rb.outer_radius_m::numeric, 0),
            'cumulative', jsonb_build_object(
              'areaKm2', rb.cum_area_km2,
              'totalPois', rb.cum_pois,
              'densityPerKm2', case when rb.cum_area_km2 > 0 then round((rb.cum_pois::numeric / rb.cum_area_km2), 2) else 0 end,
              'poisPer10kPop', case
                when rb.cum_pop is not null and rb.cum_pop > 0
                  then round((rb.cum_pois::numeric * 10000.0) / rb.cum_pop::numeric, 2)
                else null
              end,
              'estimatedPopulation', rb.cum_pop,
              'populationDensityPerKm2', case
                when rb.cum_pop is not null and rb.cum_covered_area_m2 > 0
                  then round((rb.cum_pop::numeric / (rb.cum_covered_area_m2::numeric / 1000000.0)), 1)
                else null
              end,
              'estimatedHouseholds', rb.cum_hh,
              'estimatedIncomeMonthlyVnd', rb.cum_income
            ),
            'band', jsonb_build_object(
              'areaKm2', rb.band_area_km2,
              'totalPois', rb.band_pois,
              'densityPerKm2', case when rb.band_area_km2 > 0 then round((rb.band_pois::numeric / rb.band_area_km2), 2) else 0 end,
              'poisPer10kPop', case
                when rb.band_pop is not null and rb.band_pop > 0
                  then round((rb.band_pois::numeric * 10000.0) / rb.band_pop::numeric, 2)
                else null
              end,
              'estimatedPopulation', rb.band_pop,
              'populationDensityPerKm2', case
                when rb.band_pop is not null and rb.band_covered_area_m2 > 0
                  then round((rb.band_pop::numeric / (rb.band_covered_area_m2::numeric / 1000000.0)), 1)
                else null
              end,
              'estimatedHouseholds', rb.band_hh,
              'estimatedIncomeMonthlyVnd', rb.band_income
            ),
            'topCategories', rb.band_top_categories
          )
          order by rb.ord asc
        )
        from ring_with_band rb
      ),
      '[]'::jsonb
    ),
    coalesce(
      (
        select jsonb_agg(
          jsonb_build_object(
            'id', t.id,
            'code', t.code,
            'name', t.name,
            'level', t.level,
            'parentName', t.parent_name,
            'bounds', jsonb_build_array(
              round(t.west::numeric, 6),
              round(t.south::numeric, 6),
              round(t.east::numeric, 6),
              round(t.north::numeric, 6)
            ),
            'unitAreaKm2', round((t.unit_area_m2 / 1000000.0)::numeric, 3),
            'intersectionAreaKm2', round((t.outer_inter_area_m2 / 1000000.0)::numeric, 3),
            'unitOverlapPct', round((t.overlap_ratio * 100.0)::numeric, 1),
            'bufferSharePct', round((t.buffer_share * 100.0)::numeric, 1),
            'population', t.population,
            'estimatedPopulation', case
              when t.population is not null then round(t.population::numeric * t.overlap_ratio::numeric)::bigint
              else null
            end,
            'estimatedHouseholds', case
              when t.households is not null then round(t.households::numeric * t.overlap_ratio::numeric)::bigint
              else null
            end,
            'incomePerCapitaMonthlyVnd', t.income_vnd,
            'periodStart', coalesce(t.pop_period_start, t.inc_period_start, t.hh_period_start),
            'periodEnd', coalesce(t.pop_period_end, t.inc_period_end, t.hh_period_end),
            'source', coalesce(t.pop_source, t.inc_source, t.hh_source)
          )
          order by t.outer_inter_area_m2 desc, t.name asc
        )
        from top_outer_units t
      ),
      '[]'::jsonb
    )
  into
    v_demo_period_start,
    v_demo_period_end,
    v_demo_source,
    v_inc_period_start,
    v_inc_period_end,
    v_inc_source,
    v_rings_arr,
    v_outer_units_arr;

  return jsonb_build_object(
    'center', jsonb_build_array(round(p_lng::numeric, 6), round(p_lat::numeric, 6)),
    'asOfDate', v_effective_date,
    'categoryFilter', v_clean_category,
    'radiiMeters', coalesce(
      (select jsonb_agg(round(u.r::numeric, 0) order by u.ord asc) from unnest(v_clean_radii) with ordinality as u(r, ord)),
      '[]'::jsonb
    ),
    'spatialLevel', v_spatial_level,
    'demographicsPeriodStart', v_demo_period_start,
    'demographicsPeriodEnd', v_demo_period_end,
    'demographicsSource', v_demo_source,
    'incomePeriodStart', v_inc_period_start,
    'incomePeriodEnd', v_inc_period_end,
    'incomeSource', v_inc_source,
    'rings', v_rings_arr,
    'outerIntersectingUnits', v_outer_units_arr
  );
end;
$$;

revoke all on function public.analyze_buffer_zone(double precision, double precision, double precision, text, date)
  from public, anon, authenticated;
grant execute on function public.analyze_buffer_zone(double precision, double precision, double precision, text, date)
  to authenticated, service_role;

revoke all on function public.analyze_multi_ring_buffer(double precision, double precision, double precision[], text, date)
  from public, anon, authenticated;
grant execute on function public.analyze_multi_ring_buffer(double precision, double precision, double precision[], text, date)
  to authenticated, service_role;
