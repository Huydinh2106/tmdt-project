"""Offline Hanoi multi-sector POI ETL powered by Geofabrik Vietnam OSM PBF.

Downloads ``vietnam-latest.osm.pbf`` once into ``python-services/.cache/osm/`` (zero API limits,
Data © OpenStreetMap contributors, ODbL 1.0), streams both nodes and points on polygons
(hospitals, schools, universities, malls, parks, buildings) in a single pass with ``osmium``,
classifies them into the 6 standardized business sectors, attaches post-2025 ``admin_unit_id``
via spatial join, deduplicates node/way overlaps, and writes compact JSONB attributes.

By default, Hà Nội F&B (``01:fnb``) is skipped so existing curated WeMap F&B rows
(``source = 'wemap'``) stay untouched without duplication, while Hà Nội gets the 5 additional sectors.

Usage (from python-services/):
    .venv/Scripts/python -m etl.pois_osm_geofabrik                 # download (cached) + extract + report (dry-run)
    .venv/Scripts/python -m etl.pois_osm_geofabrik --offline       # forbid network download, use cached .osm.pbf
    .venv/Scripts/python -m etl.pois_osm_geofabrik --from-file --load --prune
"""

from __future__ import annotations

import argparse
import collections
import datetime as dt
import json
import math
import sys
import time
import urllib.request
from pathlib import Path
from typing import Any

import osmium
from shapely import STRtree, from_wkb
from shapely.geometry import Point
from shapely.prepared import prep

from .db_env import (
    exec_linked_sql_file,
    has_linked_supabase_cli,
    load_database_url,
    query_linked_rows,
    redact,
    sql_literal,
)
from .site_tags import SITE_TAGS, cached_transport, site_classification
from .taxonomy import (
    CACHE_ROOT,
    DEFAULT_METRO_CODES,
    HANOI_NAME,
    MetroWard,
    SECTOR_ORDER,
    TRADE_TAGS,
    classify_original,
    classify_osm_poi,
    compact_osm_attributes,
    load_metro_units,
    normalize_vi,
    trade_tag,
)

if hasattr(sys.stdout, "reconfigure"):
    sys.stdout.reconfigure(encoding="utf-8")
if hasattr(sys.stderr, "reconfigure"):
    sys.stderr.reconfigure(encoding="utf-8")

GEOFABRIK_PBF_URL = "https://download.geofabrik.de/asia/vietnam-latest.osm.pbf"
OSM_CACHE_DIR = CACHE_ROOT / "osm"
PBF_PATH = OSM_CACHE_DIR / "vietnam-latest.osm.pbf"
OUTPUT_GEOJSON = CACHE_ROOT / "pois_osm_metro.geojson"
OUTPUT_REPORT = CACHE_ROOT / "pois_osm_metro_report.json"

SOURCE = "osm_geofabrik"
UA = "tmdt-webgis-etl/0.2 (+https://github.com/Huydinh2106/tmdt-project)"

# Quick pre-filter keys so osmium ignores millions of highway/building-only objects instantly.
RELEVANT_KEYS = frozenset({
    *TRADE_TAGS, *SITE_TAGS,
    "railway",
    "public_transport",
    "aeroway",
})

# Name and trade conflict, private label or duplicate in this specific extract.
REVIEW_EXCLUSIONS = {
    "2026-12-12": {
        "node/2545040274", "node/2945460695", "node/3490140934", "node/4213658790",
        "node/4368900990", "node/4440046591", "node/8360657746", "node/8747127389",
        "node/12492312479", "node/998227753", "node/1074742317", "node/4913875432",
        "node/5377896021", "node/8320483364", "node/4783069521", "node/9805222061",
        "way/1230069746", "node/4888882768", "way/1507597289", "way/1452309088",
        "node/10856178293", "way/1108952389",
        # Same normalized name within 60 m of a migrated charger or car park.
        "way/1117030203", "way/1307631418",
    }
}


def download_pbf(*, offline: bool = False) -> Path:
    if PBF_PATH.exists() and PBF_PATH.stat().st_size > 10_000_000:
        return PBF_PATH
    if offline:
        raise FileNotFoundError(f"Chế độ --offline nhưng chưa có tệp {PBF_PATH}.")
    OSM_CACHE_DIR.mkdir(parents=True, exist_ok=True)
    part = PBF_PATH.with_suffix(".pbf.part")
    print(f"Đang tải {GEOFABRIK_PBF_URL} về {PBF_PATH} ...", flush=True)
    req = urllib.request.Request(GEOFABRIK_PBF_URL, headers={"User-Agent": UA})
    started = time.monotonic()
    total_bytes = 0
    with urllib.request.urlopen(req, timeout=300) as resp, part.open("wb") as out:
        expected = int(resp.headers.get("Content-Length") or 0)
        last_log = started
        while chunk := resp.read(1024 * 1024):
            out.write(chunk)
            total_bytes += len(chunk)
            now = time.monotonic()
            if now - last_log >= 5.0:
                pct = f" ({total_bytes * 100 / expected:.1f}%)" if expected else ""
                print(f"  ... đã tải {total_bytes / 1048576:.1f} MB{pct}", flush=True)
                last_log = now
    part.replace(PBF_PATH)
    elapsed = time.monotonic() - started
    print(f"Hoàn tất tải {PBF_PATH.name}: {total_bytes / 1048576:.1f} MB trong {elapsed:.1f}s.", flush=True)
    return PBF_PATH


def _default_name(tags: dict[str, str], category: str) -> str:
    for key in ("name:vi", "name", "official_name", "brand", "operator"):
        val = (tags.get(key) or "").strip()
        if val:
            return val
    # Only allow unnamed fallback for well-defined point infrastructure (ATM, fuel).
    if category in ("Cây ATM", "Trạm xăng"):
        op = (tags.get("network") or tags.get("operator") or "").strip()
        return f"{category} {op}".strip() if op else category
    return ""


def _haversine_m(lon1: float, lat1: float, lon2: float, lat2: float) -> float:
    r = 6_371_008.8
    p1, p2 = math.radians(lat1), math.radians(lat2)
    dp, dl = p2 - p1, math.radians(lon2 - lon1)
    a = math.sin(dp / 2) ** 2 + math.cos(p1) * math.cos(p2) * math.sin(dl / 2) ** 2
    return 2 * r * math.asin(math.sqrt(a))


class MetroPoiCollector(osmium.SimpleHandler):
    """Stream OSM nodes and closed-way/multipolygon areas intersecting target metro bboxes."""

    def __init__(
        self,
        metro_bboxes: list[tuple[str, tuple[float, float, float, float]]],
        allowed_sectors: set[str],
    ) -> None:
        super().__init__()
        self.metro_bboxes = metro_bboxes
        self.allowed_sectors = allowed_sectors
        self.factory = osmium.geom.WKBFactory()
        self.raw_candidates: list[dict[str, Any]] = []
        self.scanned_nodes = 0
        self.scanned_areas = 0

    def _in_any_bbox(self, lon: float, lat: float) -> bool:
        return any(w <= lon <= e and s <= lat <= n for _, (w, s, e, n) in self.metro_bboxes)

    def _maybe_collect(self, osm_kind: str, osm_id: int, lon: float, lat: float, tag_list: Any) -> None:
        if not (-180.0 <= lon <= 180.0 and -90.0 <= lat <= 90.0):
            return
        if not self._in_any_bbox(lon, lat):
            return

        tags: dict[str, str] = {}
        has_relevant = False
        for t in tag_list:
            k = t.k
            if k in RELEVANT_KEYS or k == "building":
                has_relevant = True
            tags[k] = t.v
        if not has_relevant:
            return

        name_hint = _default_name(tags, "")
        classified = classify_osm_poi(name_hint, tags)
        if classified is None:
            return
        sector, category = classified
        if sector not in self.allowed_sectors:
            return

        name = _default_name(tags, category)
        if not name:
            return

        self.raw_candidates.append(
            {
                "osm_ref": f"{osm_kind}/{osm_id}",
                "lon": lon,
                "lat": lat,
                "name": name[:200],
                "sector": sector,
                "category": category,
                "tags": tags,
                "priority": 1 if osm_kind == "node" else 0,
            }
        )

    def node(self, n: osmium.osm.Node) -> None:
        self.scanned_nodes += 1
        if len(n.tags) == 0 or not n.location.valid():
            return
        self._maybe_collect("node", n.id, n.location.lon, n.location.lat, n.tags)

    def area(self, a: osmium.osm.Area) -> None:
        self.scanned_areas += 1
        if len(a.tags) == 0:
            return
        # A vertex average can fall outside a concave site or inside a courtyard.
        if not any(k in a.tags for k in RELEVANT_KEYS) and a.tags.get("building") != "office":
            return
        try:
            point = from_wkb(self.factory.create_multipolygon(a)).representative_point()
            if point.is_empty:
                return
        except (osmium.InvalidLocationError, RuntimeError):
            return
        kind = "way" if a.from_way() else "relation"
        self._maybe_collect(kind, a.orig_id(), point.x, point.y, a.tags)


def extract_metro_pois(
    pbf_path: Path,
    province_codes: tuple[str, ...],
    allowed_sectors: set[str],
    skip_pairs: set[tuple[str, str]],
) -> tuple[list[dict[str, Any]], dict[str, Any]]:
    started = time.monotonic()
    province_geoms, wards = load_metro_units(province_codes)
    print(
        "Đã nạp địa giới 2025: "
        + ", ".join(
            f"{HANOI_NAME} ({sum(1 for w in wards if w.province_code == c)} xã/phường)"
            for c in province_codes
        ),
        flush=True,
    )

    metro_bboxes = [(code, province_geoms[code].bounds) for code in province_codes]
    collector = MetroPoiCollector(metro_bboxes, allowed_sectors)
    snapshot = osmium.io.Reader(str(pbf_path)).header().get("osmosis_replication_timestamp")
    if not snapshot:
        raise ValueError("Thiếu mốc đồng bộ trong tiêu đề PBF.")
    print(f"Đang quét {pbf_path.name} ({snapshot}) ...", flush=True)
    collector.apply_file(str(pbf_path), locations=True, idx="flex_mem", filters=[
        osmium.filter.KeyFilter(*RELEVANT_KEYS, "building"),
        osmium.filter.KeyFilter("name", "name:vi", "official_name", "brand", "operator", "amenity"),
    ])
    print(
        f"  ... quét xong trong {time.monotonic() - started:.1f}s: "
        f"{len(collector.raw_candidates):,} ứng viên trong bbox Hà Nội.",
        flush=True,
    )

    # Spatial join to exact post-2025 province + ward polygons
    prov_prepped = {code: prep(geom) for code, geom in province_geoms.items()}
    ward_tree = STRtree([w.geom for w in wards])
    fetched_at = dt.date.fromtimestamp(pbf_path.stat().st_mtime).isoformat()

    dropped = collections.Counter()
    # Dedup bucket: (ward_or_prov, sector, norm_name) -> list of kept (lon, lat)
    seen_spatial: dict[tuple[str, str, str], list[tuple[float, float]]] = collections.defaultdict(list)
    seen_ext_ids: set[str] = set()
    features: list[dict[str, Any]] = []

    # Sort deterministically: nodes first (usually more accurate entrance coords), then by osm_ref
    collector.raw_candidates.sort(key=lambda item: (-item["priority"], item["osm_ref"]))

    for cand in collector.raw_candidates:
        if cand["osm_ref"] in REVIEW_EXCLUSIONS.get(snapshot[:10], set()):
            dropped["loại sau đối chiếu"] += 1
            continue
        tag = trade_tag(cand["tags"])
        original = classify_original(cand["name"], cand["tags"])
        if original is None:
            site = site_classification(cand["tags"], normalize_vi(cand["name"]))
            if not site or not any(cand["tags"].get(k) for k in ("name", "name:vi", "official_name")):
                continue
            tag = site[2]
        is_trade = tag is not None and (not original or TRADE_TAGS[tag[0]][tag[1]] == original)
        lon, lat = cand["lon"], cand["lat"]
        pt = Point(lon, lat)

        # Find exact ward first via STRtree; fall back to province polygon if near boundary edge.
        matched_ward: MetroWard | None = None
        matches = ward_tree.query(pt, predicate="intersects")
        if is_trade and (len(matches) != 1 or not prov_prepped["01"].contains(pt)):
            dropped["nhóm bổ sung không khớp duy nhất một phường/xã"] += 1
            continue
        for idx in matches:
            matched_ward = wards[idx]
            break

        if matched_ward is not None:
            pcode = matched_ward.province_code
        else:
            pcode = next((code for code, pg in prov_prepped.items() if pg.contains(pt)), "")
            if not pcode:
                dropped["ngoài ranh giới Hà Nội"] += 1
                continue

        if (pcode, cand["sector"]) in skip_pairs:
            dropped[f"bỏ qua để giữ nguồn WeMap ({pcode}:{cand['sector']})"] += 1
            continue

        ext_id = f"osm:{cand['osm_ref']}"
        if ext_id in seen_ext_ids:
            dropped["trùng external_id"] += 1
            continue

        # Dedup node + building way mapped for the same venue within 35 m
        norm_name = normalize_vi(cand["name"])
        bucket_key = (matched_ward.id if matched_ward else pcode, cand["sector"], norm_name)
        if any(_haversine_m(lon, lat, prev_lon, prev_lat) <= 35.0 for prev_lon, prev_lat in seen_spatial[bucket_key]):
            dropped["trùng node/way cùng địa điểm (<= 35m)"] += 1
            continue

        seen_ext_ids.add(ext_id)
        seen_spatial[bucket_key].append((lon, lat))

        attrs = compact_osm_attributes(
            cand["tags"],
            osm_id=cand["osm_ref"],
            province_code=pcode,
            fetched_at=fetched_at,
        )
        if is_trade and tag:
            attrs["osm_tag"] = "=".join(tag)
            attrs["as_of"] = snapshot[:10]
            if cand["tags"].get("sport"):
                attrs["sport"] = cand["tags"]["sport"]
        features.append(
            {
                "type": "Feature",
                "geometry": {"type": "Point", "coordinates": [round(lon, 7), round(lat, 7)]},
                "properties": {
                    "external_id": ext_id,
                    "name": cand["name"],
                    "sector": cand["sector"],
                    "category": cand["category"],
                    **({"previous_category": original[1]} if original and original[1] != cand["category"] else {}),
                    "province_code": pcode,
                    "admin_unit_id": matched_ward.id if matched_ward else None,
                    "admin_unit_name": matched_ward.name if matched_ward else None,
                    "attributes": attrs,
                },
            }
        )

    by_sector = collections.Counter(f["properties"]["sector"] for f in features)
    by_category = collections.Counter(f["properties"]["category"] for f in features)

    avg_attr_bytes = (
        sum(len(json.dumps(f["properties"]["attributes"], ensure_ascii=False).encode("utf-8")) for f in features)
        / max(len(features), 1)
    )
    # Empirical PostgreSQL + GiST + btree overhead (~0.65 KB/row with compact JSONB)
    est_db_mb = round((len(features) * (520 + avg_attr_bytes)) / 1_048_576, 1)

    report = {
        "generated_at": dt.datetime.now(dt.UTC).isoformat(timespec="seconds"),
        "source": SOURCE,
        "licence": "Data © OpenStreetMap contributors, ODbL 1.0 (via Geofabrik)",
        "pbf_file": pbf_path.name,
        "pbf_snapshot": snapshot,
        "pbf_fetched_at": fetched_at,
        "elapsed_seconds": round(time.monotonic() - started, 1),
        "provinces": list(province_codes),
        "skip_province_sectors": sorted(f"{p}:{s}" for p, s in skip_pairs),
        "total_features": len(features),
        "without_ward": sum(1 for f in features if not f["properties"]["admin_unit_id"]),
        "avg_attributes_bytes": round(avg_attr_bytes, 1),
        "estimated_postgres_mb": est_db_mb,
        "by_province": {HANOI_NAME: len(features)},
        "by_sector": dict(by_sector.most_common()),
        "by_province_sector": {HANOI_NAME: dict(by_sector.most_common())},
        "by_category": dict(by_category.most_common()),
        "dropped": dict(dropped.most_common()),
    }
    return features, report


def load_database(
    dsn: str,
    features: list[dict[str, Any]],
    *,
    prune: bool = False,
    dedup_wemap_osm_ids: bool = True,
) -> int:
    import psycopg

    with psycopg.connect(dsn, autocommit=False) as conn, conn.cursor() as cur:
        cur.execute("select pg_advisory_xact_lock(hashtext(%s))", ("pois:" + SOURCE,))

        existing_wemap_osm_ids: set[str] = set()
        if dedup_wemap_osm_ids:
            cur.execute(
                "select attributes->>'osm_id' from public.pois "
                "where source = 'wemap' and attributes ? 'osm_id'"
            )
            existing_wemap_osm_ids = {str(r[0]) for r in cur.fetchall() if r[0]}

        filtered = []
        skipped_dup = 0
        for f in features:
            osm_id = str(f["properties"]["attributes"].get("osm_id") or "")
            if osm_id and osm_id in existing_wemap_osm_ids:
                skipped_dup += 1
                continue
            filtered.append(f)
        if skipped_dup:
            print(f"  ... bỏ qua {skipped_dup:,} điểm trùng osm_id với nguồn WeMap hiện có.", flush=True)

        unit_ids = sorted({f["properties"]["admin_unit_id"] for f in filtered if f["properties"].get("admin_unit_id")})
        if unit_ids:
            cur.execute("select id::text from public.admin_units where id = any(%s::uuid[])", (unit_ids,))
            missing = set(unit_ids) - {r[0] for r in cur.fetchall()}
            if missing:
                raise RuntimeError(f"{len(missing)} admin_unit_id chưa có trong public.admin_units.")

        cur.execute("""
            create temporary table poi_osm_stage (
                external_id text primary key,
                name text not null,
                category text not null,
                sector text not null,
                admin_unit_id uuid,
                lon double precision not null,
                lat double precision not null,
                attributes jsonb not null
            ) on commit drop
        """)

        with cur.copy(
            "copy poi_osm_stage (external_id, name, category, sector, admin_unit_id, lon, lat, attributes) from stdin"
        ) as copy:
            for f in filtered:
                p = f["properties"]
                lon, lat = f["geometry"]["coordinates"]
                copy.write_row((
                    p["external_id"],
                    p["name"],
                    p["category"],
                    p["sector"],
                    p["admin_unit_id"],
                    lon,
                    lat,
                    json.dumps(p["attributes"], ensure_ascii=False),
                ))

        cur.execute(
            """
            insert into public.pois (name, category, admin_unit_id, source, external_id, geom, sector, attributes)
            select
                s.name,
                s.category,
                s.admin_unit_id,
                %s,
                s.external_id,
                extensions.st_setsrid(extensions.st_makepoint(s.lon, s.lat), 4326),
                s.sector,
                s.attributes
            from poi_osm_stage s
            on conflict (source, external_id) do update set
                name = excluded.name,
                category = excluded.category,
                admin_unit_id = excluded.admin_unit_id,
                geom = excluded.geom,
                sector = excluded.sector,
                attributes = excluded.attributes,
                updated_at = now()
            """,
            (SOURCE,),
        )
        upserted = cur.rowcount

        if prune:
            cur.execute(
                """
                delete from public.pois p
                where p.source = %s and p.attributes->>'province_code' = '01'
                  and not exists (select 1 from poi_osm_stage s where s.external_id = p.external_id)
                """,
                (SOURCE,),
            )
            print(f"  ... đã xóa {cur.rowcount:,} dòng {SOURCE} cũ không còn trong tập mới.", flush=True)

        conn.commit()
        return upserted


def load_database_via_cli(
    features: list[dict[str, Any]],
    *,
    prune: bool = False,
    dedup_wemap_osm_ids: bool = True,
) -> int:
    OSM_CACHE_DIR.mkdir(parents=True, exist_ok=True)
    # 1. Deduplicate against existing WeMap osm_ids on Cloud
    existing_wemap_osm_ids: set[str] = set()
    if dedup_wemap_osm_ids:
        rows = query_linked_rows(
            "select array_agg(distinct attributes->>'osm_id') as ids "
            "from public.pois where source = 'wemap' and attributes ? 'osm_id'"
        )
        raw_ids = rows[0].get("ids") if rows else None
        if isinstance(raw_ids, list):
            existing_wemap_osm_ids = {str(x) for x in raw_ids if x}

    filtered = []
    skipped_dup = 0
    for f in features:
        osm_id = str(f["properties"]["attributes"].get("osm_id") or "")
        if osm_id and osm_id in existing_wemap_osm_ids:
            skipped_dup += 1
            continue
        filtered.append(f)
    if skipped_dup:
        print(f"  ... bỏ qua {skipped_dup:,} điểm trùng osm_id với nguồn WeMap hiện có.", flush=True)

    # 2. Verify all referenced admin_unit_ids exist
    unit_ids = sorted({f["properties"]["admin_unit_id"] for f in filtered if f["properties"].get("admin_unit_id")})
    if unit_ids:
        arr_sql = ", ".join(f"{sql_literal(u)}::uuid" for u in unit_ids)
        cnt_rows = query_linked_rows(f"select count(*) as cnt from public.admin_units where id = any(array[{arr_sql}])")
        found_cnt = int(cnt_rows[0]["cnt"]) if cnt_rows else 0
        if found_cnt != len(unit_ids):
            raise RuntimeError(f"Thiếu {len(unit_ids) - found_cnt} admin_unit_id trên Supabase Cloud.")

    # 3. Upsert in compact batches of 2,000 rows
    batch_size = 2000
    loaded_tag = dt.datetime.now(dt.UTC).isoformat(timespec="seconds")
    for start in range(0, len(filtered), batch_size):
        chunk = filtered[start : start + batch_size]
        tuples: list[str] = []
        for f in chunk:
            p = f["properties"]
            lon, lat = f["geometry"]["coordinates"]
            uid_sql = f"{sql_literal(p['admin_unit_id'])}::uuid" if p.get("admin_unit_id") else "NULL"
            tuples.append(
                f"  ({sql_literal(p['name'])}, {sql_literal(p['category'])}, {uid_sql}, "
                f"{sql_literal(SOURCE)}, {sql_literal(p['external_id'])}, "
                f"extensions.st_setsrid(extensions.st_makepoint({lon}, {lat}), 4326), "
                f"{sql_literal(p['sector'])}, {sql_literal(p['attributes'])}::jsonb)"
            )
        sql_path = OSM_CACHE_DIR / f"_upsert_osm_pois_{start}.sql"
        sql_path.write_text(
            "BEGIN;\n"
            "INSERT INTO public.pois (name, category, admin_unit_id, source, external_id, geom, sector, attributes)\n"
            "VALUES\n"
            + ",\n".join(tuples)
            + "\nON CONFLICT (source, external_id) DO UPDATE SET\n"
            "  name = EXCLUDED.name,\n"
            "  category = EXCLUDED.category,\n"
            "  admin_unit_id = EXCLUDED.admin_unit_id,\n"
            "  geom = EXCLUDED.geom,\n"
            "  sector = EXCLUDED.sector,\n"
            "  attributes = EXCLUDED.attributes,\n"
            "  updated_at = now();\n"
            "COMMIT;\n",
            encoding="utf-8",
        )
        try:
            exec_linked_sql_file(sql_path)
        finally:
            sql_path.unlink(missing_ok=True)
        print(f"  ... đã nạp {min(start + batch_size, len(filtered)):,}/{len(filtered):,} POI (Supabase CLI)", flush=True)

    if prune:
        prune_sql = OSM_CACHE_DIR / "_prune_osm_pois.sql"
        prune_sql.write_text(
            f"DELETE FROM public.pois WHERE source = {sql_literal(SOURCE)} AND attributes->>'province_code' = '01' AND updated_at < {sql_literal(loaded_tag)}::timestamptz;\n",
            encoding="utf-8",
        )
        try:
            exec_linked_sql_file(prune_sql)
        finally:
            prune_sql.unlink(missing_ok=True)

    return len(filtered)


def main() -> int:
    parser = argparse.ArgumentParser(description="Trích xuất POI đa ngành Hà Nội từ Geofabrik Vietnam OSM PBF")
    parser.add_argument("--provinces", default=",".join(DEFAULT_METRO_CODES), help="Phạm vi phân tích (mặc định: 01 — Hà Nội)")
    parser.add_argument("--sectors", default="all", help="Danh sách ngành hoặc 'all' (mặc định: all)")
    parser.add_argument(
        "--skip-province-sector",
        action="append",
        default=None,
        help="Bỏ qua cặp mã_tỉnh:ngành (mặc định bỏ qua 01:fnb để giữ nguyên bộ F&B WeMap Hà Nội; truyền 'none' để không bỏ qua)",
    )
    parser.add_argument("--offline", action="store_true", help="Không tải mạng, chỉ dùng tệp .osm.pbf đã cache")
    parser.add_argument("--from-file", action="store_true", help="Đọc từ pois_osm_metro.geojson đã trích xuất")
    parser.add_argument("--load", action="store_true", help="Nạp vào Supabase public.pois (yêu cầu DATABASE_URL hoặc Supabase CLI đã link)")
    parser.add_argument("--prune", action="store_true", help="Khi --load: xóa bản ghi osm_geofabrik cũ ngoài tập mới")
    parser.add_argument("--dsn", default=load_database_url(), help="PostgreSQL DSN (mặc định đọc từ DATABASE_URL / .env)")
    args = parser.parse_args()

    province_codes = tuple(c.strip().zfill(2) for c in args.provinces.split(",") if c.strip())
    if province_codes != DEFAULT_METRO_CODES:
        parser.error("Phạm vi phân tích là Hà Nội (--provinces 01).")

    if args.sectors.strip().lower() == "all":
        allowed_sectors = set(SECTOR_ORDER)
    else:
        allowed_sectors = {s.strip().lower() for s in args.sectors.split(",") if s.strip()}
        unknown = allowed_sectors - set(SECTOR_ORDER)
        if unknown:
            print(f"LỖI: ngành không hợp lệ: {', '.join(sorted(unknown))}", file=sys.stderr)
            return 2

    raw_skips = ["01:fnb"] if args.skip_province_sector is None else args.skip_province_sector
    skip_pairs: set[tuple[str, str]] = set()
    for item in raw_skips:
        clean = item.strip().lower()
        if not clean or clean == "none":
            continue
        if ":" not in clean:
            print(f"LỖI: --skip-province-sector cần dạng <mã_tỉnh>:<ngành>, nhận '{item}'.", file=sys.stderr)
            return 2
        pcode, sec = clean.split(":", 1)
        skip_pairs.add((pcode.zfill(2), sec.strip()))

    if args.load and not args.dsn and not has_linked_supabase_cli():
        print("LỖI: --load cần DATABASE_URL, --dsn hoặc dự án Supabase CLI đã link.", file=sys.stderr)
        return 2

    if args.from_file:
        if not OUTPUT_GEOJSON.exists():
            print(f"LỖI: chưa có {OUTPUT_GEOJSON}. Hãy chạy trích xuất trước.", file=sys.stderr)
            return 2
        # Older caches can contain several cities; scope both the point and its stored metadata.
        features = [
            feature for feature in json.loads(OUTPUT_GEOJSON.read_text(encoding="utf-8"))["features"]
            if feature["properties"].get("province_code") in province_codes
            and feature["properties"].get("attributes", {}).get("province_code") in province_codes
            and not cached_transport(feature["properties"])
        ]
        print(f"Đọc {len(features):,} POI từ {OUTPUT_GEOJSON.name}.", flush=True)
    else:
        pbf_path = download_pbf(offline=args.offline)
        features, report = extract_metro_pois(pbf_path, province_codes, allowed_sectors, skip_pairs)
        CACHE_ROOT.mkdir(parents=True, exist_ok=True)
        OUTPUT_GEOJSON.write_text(
            json.dumps({"type": "FeatureCollection", "features": features}, ensure_ascii=False),
            encoding="utf-8",
        )
        OUTPUT_REPORT.write_text(json.dumps(report, ensure_ascii=False, indent=2), encoding="utf-8")
        print(json.dumps(report, ensure_ascii=False, indent=2))
        print(f"\nĐã ghi {OUTPUT_GEOJSON.name} và {OUTPUT_REPORT.name}.", flush=True)

    if args.load and not features:
        parser.error("Không có POI Hà Nội để nạp.")
    if args.load:
        if args.dsn:
            try:
                count = load_database(args.dsn, features, prune=args.prune)
            except Exception as exc:
                print(f"LỖI nạp CSDL: {redact(str(exc), args.dsn)}", file=sys.stderr)
                return 1
        else:
            try:
                count = load_database_via_cli(features, prune=args.prune)
            except Exception as exc:
                print(f"LỖI nạp qua Supabase CLI: {exc}", file=sys.stderr)
                return 1
        print(f"Đã nạp/cập nhật {count:,} POI ({SOURCE}) vào public.pois.")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
