"""Prepare a lossless transfer of transport POIs and separate public transport dataset."""
import datetime as dt
import json
from collections import Counter, defaultdict

import h3
import osmium
import shapely

from .db_env import query_linked_rows, sql_literal
from .enrich_pois import grid_coordinate
from .h3_market_grid import SOURCE as GRID_SOURCE, income_boundaries
from .pois_osm_geofabrik import SOURCE, _haversine_m, download_pbf
from .site_tags import LEGACY_PLATFORM, TRANSPORT_CATEGORIES, TRANSPORT_TAGS, transport_type
from .taxonomy import CACHE_ROOT, H3_COMPACT_RESOLUTIONS, REPO_ROOT, load_metro_units, normalize_vi

SQL = CACHE_ROOT / "transport.sql"
OUTPUT = REPO_ROOT / "output" / "diem-giao-thong-ha-noi.geojson"


def old_points():
    categories = ",".join(map(sql_literal, TRANSPORT_CATEGORIES))
    result = query_linked_rows(f"""
        select coalesce(jsonb_agg(jsonb_build_object('id',id,'name',name,'ref',attributes->>'osm_id',
            'category',category,'x',extensions.st_x(geom),'y',extensions.st_y(geom))), '[]'::jsonb) points
        from public.pois where source='{SOURCE}' and sector='anchor' and
          (category in ({categories}) or attributes->>'osm_id' = '{LEGACY_PLATFORM}')
    """)
    return result[0]["points"]


def collect(pbf):
    factory = osmium.geom.WKBFactory()
    objects = (osmium.FileProcessor(str(pbf)).with_locations().with_areas()
               .with_filter(osmium.filter.EntityFilter(osmium.osm.NODE | osmium.osm.AREA))
               .with_filter(osmium.filter.KeyFilter(*TRANSPORT_TAGS)))
    for obj in objects:
        tags = dict(obj.tags)
        if not transport_type(tags):
            continue
        if obj.is_node():
            if not obj.location.valid():
                continue
            point = shapely.Point(obj.location.lon, obj.location.lat)
            ref = f"node/{obj.id}"
        else:
            try:
                point = shapely.from_wkb(factory.create_multipolygon(obj)).representative_point()
            except (RuntimeError, osmium.InvalidLocationError):
                continue
            ref = f"{'way' if obj.from_way() else 'relation'}/{obj.orig_id()}"
        if not point.is_empty and 105.27 <= point.x <= 106.09 and 20.53 <= point.y <= 21.42:
            yield ref, point.x, point.y, tags


def published(tags):
    # Planning records and restricted access are not boarding or service points.
    return not ("moc xac dinh nha ga" in normalize_vi(tags.get("note", ""))
                or tags.get("access") in {"private", "no"} or tags.get("military")
                or tags.get("landuse") in {"military", "construction"}
                or tags.get("railway") in {"proposed", "construction", "abandoned", "disused"}
                or any(key.startswith(("construction:", "proposed:")) for key in tags)
                or any(tags.get(k) not in (None, "no") for k in
                       ("proposed", "construction", "abandoned", "demolished", "disused")))


def prepare(objects, old, boundaries, city):
    legacy = {row["ref"]: row for row in old}
    ids = list(boundaries)
    tree = shapely.STRtree([boundaries[k] for k in ids])
    points = []
    seen = defaultdict(list)
    for ref, x, y, tags in sorted(objects, key=lambda r: (r[0] not in legacy, r[0])):
        previous = legacy.get(ref)
        category = transport_type(tags)
        name = (tags.get("name:vi") or tags.get("name") or tags.get("official_name")
                or (previous or {}).get("name") or "").strip()
        if not name or not category:
            continue
        x, y = round(x, 7), round(y, 7)
        pt = shapely.Point(x, y)
        matches = tree.query(pt, predicate="within")
        uid = ids[matches[0]] if len(matches) == 1 else None
        visible = bool(uid and city.contains(pt) and published(tags))
        if tags.get("aerialway") == "station":
            category = "Ga cáp treo"
        if (ref in {"node/10166537643", "node/11813149166"}
                or (category == "Trạm dừng nghỉ" and "dung nghi" not in normalize_vi(name))):
            visible = False
        if not previous and not visible:
            continue
        key = (category, normalize_vi(name))
        # Keep opposite directions and distinct stop codes, even on narrow streets.
        distance = 4 if category == "Điểm dừng xe buýt" else 60
        if not previous and any(_haversine_m(x, y, a, b) <= distance and code == tags.get("ref")
                                for a, b, code in seen[key]):
            continue
        if visible:
            seen[key].append((x, y, tags.get("ref")))
        address = tags.get("addr:full") or " ".join(tags[k] for k in ("addr:housenumber", "addr:street") if tags.get(k))
        points.append(dict(ref=ref, name=name, category=category, x=x, y=y, uid=uid, published=visible,
                           address=address or None, code=tags.get("ref"), operator=tags.get("operator")))
    if len(legacy) != len(old) or set(legacy) - {p["ref"] for p in points}:
        raise ValueError("Thiếu đối tượng gốc, dừng chuyển lớp.")
    return points


def transaction(points, old, as_of, period):
    counts = Counter(h3.latlng_to_cell(grid_coordinate(row["y"]), grid_coordinate(row["x"]), res)
                     for row in old for res in H3_COMPACT_RESOLUTIONS)
    # Archive the exact original UUID, all attributes and EWKB before removing a matched POI.
    return f"""begin;
set local standard_conforming_strings = on;
lock table public.pois, public.h3_market_grid, public.hanoi_transport_points in share row exclusive mode;
insert into public.hanoi_transport_points as t
  (osm_ref,as_of,name,category,geom,admin_unit_id,published,address,stop_ref,operator_name)
select ref,'{as_of}',name,category,extensions.st_setsrid(extensions.st_makepoint(x,y),4326),
  uid,published,address,code,operator
from jsonb_to_recordset({sql_literal(points)}::jsonb) as p(ref text,name text,category text,
    x float8,y float8,uid uuid,published boolean,address text,code text,operator text)
on conflict (osm_ref) do update set
  name=excluded.name,category=excluded.category,geom=excluded.geom,admin_unit_id=excluded.admin_unit_id,
  address=excluded.address,stop_ref=excluded.stop_ref,operator_name=excluded.operator_name,
  published=excluded.published where t.as_of=excluded.as_of;

create temporary table moving on commit drop as
select p.id,p.attributes->>'osm_id' ref,
       (to_jsonb(p)-'geom') || jsonb_build_object('ewkb',encode(extensions.st_asewkb(p.geom),'hex')) backup
from public.pois p join jsonb_to_recordset({sql_literal(old)}::jsonb) x(id uuid,ref text,category text,x float8,y float8)
  on p.id=x.id and p.category=x.category and p.attributes->>'osm_id'=x.ref
  and extensions.st_x(p.geom)=x.x and extensions.st_y(p.geom)=x.y
where p.source='{SOURCE}' and p.sector='anchor';
update public.hanoi_transport_points t set original_poi=m.backup from moving m
where t.osm_ref=m.ref and t.original_poi is null and t.as_of='{as_of}';
delete from public.pois p using moving m, public.hanoi_transport_points t
where p.id=m.id and t.osm_ref=m.ref and t.original_poi=m.backup;
do $guard$
begin
  if (select count(*) from moving) <> {len(old)} or exists (select from public.pois join moving using(id))
    then raise exception 'Incomplete transport transfer'; end if;
end $guard$;

with delta as (select key cell,value::int n from jsonb_each_text({sql_literal(counts)}::jsonb))
update public.h3_market_grid g set metrics=metrics || jsonb_build_object(
  'poiCount',(metrics->>'poiCount')::int-d.n,
  'sectors',case when (metrics#>>'{{sectors,anchor}}')::int=d.n then (metrics->'sectors')-'anchor'
    else (metrics->'sectors') || jsonb_build_object('anchor',(metrics#>>'{{sectors,anchor}}')::int-d.n) end
),updated_at=now()
from delta d where g.h3_index=d.cell and g.source='{GRID_SOURCE}' and g.period_start='{period}'
  and (metrics#>>'{{sectors,anchor}}')::int>=d.n;
do $verify$
begin
  if (select count(*) from (
      select resolution from public.h3_market_grid
      where source='{GRID_SOURCE}' and period_start='{period}' and resolution between 6 and 10
      group by resolution having sum((metrics->>'poiCount')::int)=(select count(*) from public.pois)
      and sum(coalesce((metrics#>>'{{sectors,anchor}}')::int,0))=(select count(*) from public.pois where sector='anchor')
    ) verified)<>5 then raise exception 'Transport grid mismatch'; end if;
end $verify$;
commit;
"""


def main():
    SQL.unlink(missing_ok=True)
    pbf = download_pbf(offline=True)
    as_of = osmium.io.Reader(str(pbf)).header().get("osmosis_replication_timestamp")[:10]
    if as_of != "2026-12-12":
        raise ValueError("Cần đối chiếu kỳ H3 trước khi chuyển bản trích khác.")
    cities, wards = load_metro_units()
    names = {w.id: w.name for w in wards}
    old = old_points()
    archived = query_linked_rows("""
        select coalesce(jsonb_agg(jsonb_build_object('ref',osm_ref,'name',name)), '[]'::jsonb) points
        from public.hanoi_transport_points where original_poi is not null
    """)[0]["points"]
    sites = prepare(collect(pbf), old + archived, income_boundaries(list(names)), cities["01"])
    features = [{"type": "Feature", "id": r["ref"], "geometry": {"type": "Point", "coordinates": [r["x"],r["y"]]},
                 "properties": {"name": r["name"], "category": r["category"], "adminUnitName": names[r["uid"]],
                                "adminUnitId": r["uid"], "address": r["address"], "asOf": as_of,
                                "operator": r["operator"], "stopRef": r["code"]}} for r in sites if r["published"]]
    OUTPUT.parent.mkdir(exist_ok=True)
    OUTPUT.write_text(json.dumps({"type": "FeatureCollection", "source": "© OpenStreetMap contributors via Geofabrik",
                                 "license": "ODbL 1.0", "features": features}, ensure_ascii=False), encoding="utf-8")
    print(len(old), "transfers,", len(features), "visible", Counter(r["category"] for r in sites if r["published"]))
    SQL.write_text(transaction(sites, old, as_of, dt.date(2026,12,13)), encoding="utf-8")


if __name__ == "__main__":
    main()
