"""Prepare a reviewed, additive POI + H3 transaction for an existing Hanoi snapshot."""

import argparse
import datetime as dt
import json
import re
from collections import Counter, defaultdict
from decimal import Decimal, ROUND_HALF_UP

from shapely import Point, STRtree

from . import h3_market_grid as grid
from . import pois_osm_geofabrik as osm
from .db_env import query_linked_rows, sql_literal
from .site_tags import cached_transport
from .taxonomy import CACHE_ROOT, DEFAULT_METRO_CODES, load_metro_units, normalize_vi

OUTPUT = CACHE_ROOT / "enrich-pois.sql"
REFINEMENTS = CACHE_ROOT / "refine-pois.sql"


def refine_categories(features):
    """Split broad groups on the same OSM objects, without changing sectors or H3 counts."""
    changes = [
        {k: props[k] for k in ("external_id", "category", "sector", "previous_category")}
        for feature in features if (props := feature["properties"]).get("previous_category")
    ]
    REFINEMENTS.unlink(missing_ok=True)
    if changes:
        REFINEMENTS.write_text(f"""update public.pois p set category = c.category, updated_at = now()
from jsonb_to_recordset({sql_literal(changes)}::jsonb)
  c(external_id text, category text, sector text, previous_category text)
where p.source = '{osm.SOURCE}' and p.external_id = c.external_id and p.sector = c.sector
  and p.category = c.previous_category and p.attributes->>'province_code' = '01';
""", encoding="utf-8")


def candidates(features, boundaries):
    """Keep one named location across ward boundaries. Input is ordered nodes first."""
    ids = list(boundaries)
    tree = STRtree([boundaries[uid] for uid in ids])
    seen = defaultdict(list)
    for feature in features:
        props = feature["properties"]
        attrs = props["attributes"]
        if cached_transport(props) or not attrs.get("osm_tag") or attrs.get("province_code") != "01":
            continue
        x, y = feature["geometry"]["coordinates"]
        matches = tree.query(Point(x, y), predicate="within")
        if len(matches) != 1:
            continue
        key = re.sub(r"\W+", "", normalize_vi(props["name"]))
        if any(osm._haversine_m(x, y, u, v) <= 60 for u, v in seen[key]):
            continue
        seen[key].append((x, y))
        yield dict(ref=attrs["osm_id"], name=props["name"], sector=props["sector"],
                   category=props["category"], uid=ids[matches[0]], x=x, y=y, attrs=attrs)


def existing_refs(rows):
    points = [{k: row[k] for k in ("ref", "name", "x", "y")} for row in rows]
    matches = query_linked_rows(f"""
        with pts as materialized (
          select r.*, extensions.st_setsrid(extensions.st_makepoint(x,y),4326) geom
          from jsonb_to_recordset({sql_literal(points)}::jsonb) r(ref text,name text,x float8,y float8)
        )
        select pts.ref from pts join public.pois p on p.attributes->>'osm_id' = pts.ref
        union
        select pts.ref from pts join public.hanoi_transport_points t on t.osm_ref = pts.ref
        union
        select pts.ref from pts join public.pois p on
          p.geom operator(extensions.&&) extensions.st_expand(pts.geom,0.00065)
          and extensions.st_dwithin(pts.geom::extensions.geography,p.geom::extensions.geography,60)
          and regexp_replace(lower(extensions.unaccent(pts.name)),'[^a-z0-9]','','g')
            = regexp_replace(lower(extensions.unaccent(p.name)),'[^a-z0-9]','','g')
    """)
    return {item["ref"] for item in matches}


def grid_coordinate(value):
    # Match round(st_x/y(geom)::numeric, 6) used by both full grid readers.
    return float(Decimal(str(value)).quantize(Decimal("0.000001"), rounding=ROUND_HALF_UP))


def transaction(rows, cells, period):
    """Insert only. A conflicting POI aborts the whole batch before any grid counts can change."""
    period_sql = sql_literal(period.isoformat())
    cells = [dict(cell=cell, res=res, boundary=geom, delta=metrics)
             for cell, res, geom, metrics in cells if metrics["poiCount"]]
    expected = Counter(row["sector"] for row in rows)
    for resolution in grid.H3_COMPACT_RESOLUTIONS:
        totals = Counter()
        for cell in cells:
            if cell["res"] == resolution:
                totals.update(cell["delta"]["sectors"])
        if totals != expected:
            raise ValueError(f"Sai tổng theo ngành ở cấp {resolution}.")
    return f"""begin;
set local standard_conforming_strings = on;
lock table public.pois, public.h3_market_grid in share row exclusive mode;
do $guard$
begin
  if not exists (select 1 from public.h3_market_grid where source='{grid.SOURCE}'
                 and period_start={period_sql}::date) then
    raise exception 'Missing baseline grid';
  end if;
end $guard$;

insert into public.pois (name, category, admin_unit_id, source, external_id, geom, sector, attributes)
select name, category, uid, '{osm.SOURCE}', 'osm:' || ref,
       extensions.st_setsrid(extensions.st_makepoint(x,y),4326), sector, attrs
from jsonb_to_recordset({sql_literal(rows)}::jsonb)
     r(ref text,name text,sector text,category text,uid uuid,x float8,y float8,attrs jsonb);

insert into public.h3_market_grid as g (h3_index, resolution, period_start, source, geom, metrics)
select cell, res, {period_sql}::date, '{grid.SOURCE}',
       extensions.st_setsrid(extensions.st_geomfromgeojson(boundary::text),4326), delta
from jsonb_to_recordset({sql_literal(cells)}::jsonb)
     c(cell text,res smallint,boundary jsonb,delta jsonb)
on conflict (h3_index,period_start,source) do update set
  metrics = g.metrics || jsonb_build_object(
    'poiCount', (g.metrics->>'poiCount')::int + (excluded.metrics->>'poiCount')::int,
    'sectors', (select jsonb_object_agg(key, coalesce(a.value::int,0) + coalesce(b.value::int,0))
                from jsonb_each_text(g.metrics->'sectors') a
                full join jsonb_each_text(excluded.metrics->'sectors') b using (key))
  ), updated_at = now();

do $verify$
begin
  if (select count(*) from (
      select resolution from public.h3_market_grid
      where period_start={period_sql}::date and source='{grid.SOURCE}' and resolution between 6 and 10
      group by resolution
      having sum((metrics->>'poiCount')::int) = (select count(*) from public.pois)
    ) matched) <> 5 then
    raise exception 'POI and H3 totals differ';
  end if;
end $verify$;
commit;
"""


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--period", type=dt.date.fromisoformat, required=True)
    args = parser.parse_args()
    OUTPUT.unlink(missing_ok=True)
    features = json.loads(osm.OUTPUT_GEOJSON.read_text(encoding="utf-8"))["features"]
    refine_categories(features)
    ids = [ward.id for ward in load_metro_units()[1]]
    boundaries = grid.income_boundaries(ids)
    points = list(candidates(features, boundaries))
    blocked = existing_refs(points)
    rows = [row for row in points if row["ref"] not in blocked]
    print(len(rows), "POI", Counter(row["sector"] for row in rows))
    if not rows:
        return
    cells, _ = grid.build_compact_h3_cells(
        [(grid_coordinate(r["y"]), grid_coordinate(r["x"]), r["sector"]) for r in rows],
        DEFAULT_METRO_CODES, offline=True, db_ward_income=grid.read_ward_income_from_cli(ids),
        boundaries=boundaries,
    )
    OUTPUT.write_text(transaction(rows, cells, args.period), encoding="utf-8")
    print(f"SQL chờ duyệt tại {OUTPUT}. Chưa ghi lên Cloud.")


if __name__ == "__main__":
    main()
