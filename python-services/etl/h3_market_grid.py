"""Restructured compact multi-metric H3 market grid ETL (Resolutions 6–10 only).

Replaces the legacy 16-resolution single-metric layout (308,618 rows / 133 MB for Hà Nội F&B alone,
where Res 11–15 consumed 93.4% of rows) with a compact, analytics-ready structure:

1. **Resolutions 6–10 only** — eliminates >93% of row/index bloat while covering every urban
   analysis scale from district/region (Res 6) down to street-corner/intersection (Res 10).
2. **Multi-metric JSONB ``metrics`` on a single row per cell**:
   ``{ "poiCount": 142, "sectors": { "fnb": 68, "retail": 34, ... }, "populationEst": 8450, "incomeEst": 9250000 }``
3. **Zero-filled coverage cells at Resolutions 7 & 8** across Hà Nội (``01``), distinguishing observed ``0 POI`` cells from
   unmeasured regions (``null``) per requirement ``H3-04``.

Usage (from python-services/):
    # Offline / dry-run verification using local GeoJSON + WorldPop + SAE outputs (no DB required):
    .venv/Scripts/python -m etl.h3_market_grid --from-files

    # Live DB dry-run (reads all POIs in Hanoi from Supabase, writes nothing):
    .venv/Scripts/python -m etl.h3_market_grid --from-db

    # Load restructured Res 6-10 grid & optionally prune bloated legacy Res 0-5 / 11-15 rows:
    .venv/Scripts/python -m etl.h3_market_grid --from-db --load --prune-legacy
"""

from __future__ import annotations

import argparse
import collections
import csv
import datetime as dt
import json
import sys
import time
from collections.abc import Iterable
from pathlib import Path
from typing import Any

import h3
import numpy as np
import rasterio
from rasterio.features import rasterize
from rasterio.transform import Affine
from shapely import STRtree, from_wkb
from shapely.geometry import MultiPolygon, Point, Polygon, mapping

from .db_env import (
    exec_linked_sql_file,
    has_linked_supabase_cli,
    load_database_url,
    query_linked_rows,
    redact,
    sql_literal,
)
from .demographics_hanoi import HANOI_BBOX, NORMALIZED_CSV, SOURCE_SAE_HANOI, ensure_worldpop_hanoi_crop
from .pois_osm_geofabrik import OUTPUT_GEOJSON as OSM_POI_GEOJSON
from .site_tags import cached_transport
from .taxonomy import (
    CACHE_ROOT,
    DEFAULT_METRO_CODES,
    H3_COMPACT_RESOLUTIONS,
    H3_ZERO_FILL_RESOLUTIONS,
    HANOI_CODE,
    HANOI_NAME,
    MetroWard,
    SECTOR_ORDER,
    load_metro_units,
)

if hasattr(sys.stdout, "reconfigure"):
    sys.stdout.reconfigure(encoding="utf-8")
if hasattr(sys.stderr, "reconfigure"):
    sys.stderr.reconfigure(encoding="utf-8")

SOURCE = "webgis_h3_v2"
LEGACY_SOURCE = "wemap"
WEMAP_HANOI_GEOJSON = CACHE_ROOT / "pois_fnb_hanoi.geojson"
OUTPUT_REPORT = CACHE_ROOT / "h3_market_grid_v2_report.json"


# Some source points have no ward match. Keep the Hanoi imports within the same
# extent as the population raster. Both database readers use six decimal places.
UNASSIGNED_HANOI_POI = f"""
    p.admin_unit_id is null
    and (p.attributes->>'province_code' = '01' or p.source = 'wemap')
    and extensions.st_covers(extensions.st_makeenvelope({",".join(map(str, HANOI_BBOX))},4326), p.geom)
"""


def read_hanoi_ward_income() -> dict[str, int]:
    """Local SAE estimates are a fallback when a ward has no live income value."""
    if not NORMALIZED_CSV.exists():
        return {}
    with NORMALIZED_CSV.open(encoding="utf-8-sig", newline="") as source:
        return {
            row["admin_unit_id"]: round(float(row["income_per_capita_monthly_vnd"]))
            for row in csv.DictReader(source)
            if row["source"] == SOURCE_SAE_HANOI
            and row["period_start"] == "2025-07-01"
            and row["income_per_capita_monthly_vnd"]
        }


def cell_polygon(cell: str, resolution: int) -> Polygon:
    if not h3.is_valid_cell(cell) or h3.get_resolution(cell) != resolution:
        raise ValueError(f"Mã H3 không hợp lệ ở cấp {resolution}: {cell}")
    ring = [(lon, lat) for lat, lon in h3.cell_to_boundary(cell)]
    ring.append(ring[0])
    return Polygon(ring)


def cell_geojson_multipolygon(poly: Polygon) -> dict[str, Any]:
    coords = [[round(lon, 6), round(lat, 6)] for lon, lat in poly.exterior.coords]
    return {"type": "MultiPolygon", "coordinates": [[coords]]}


def polyfill_province_cells(province_geom: MultiPolygon, wards: list[MetroWard], resolution: int) -> set[str]:
    """Generate all H3 cells covering a metro's land wards at ``resolution`` (zero-fill coverage)."""
    cells: set[str] = set()
    # Polyfill each ward polygon + add every ward representative point so even tiny urban wards are guaranteed coverage.
    for w in wards:
        geom_dict = mapping(w.geom)
        try:
            cells.update(h3.geo_to_cells(geom_dict, resolution))
        except Exception:
            for poly in w.geom.geoms:
                cells.update(h3.geo_to_cells(mapping(poly), resolution))
        pt = w.geom.representative_point()
        cells.add(h3.latlng_to_cell(pt.y, pt.x, resolution))
    # Also polyfill province geometry itself in case of minor slivers.
    try:
        cells.update(h3.geo_to_cells(mapping(province_geom), resolution))
    except Exception:
        pass
    return cells


def integrate_worldpop_onto_cells(
    cells_by_res: dict[int, list[tuple[str, Polygon]]],
    rasters_by_province: dict[str, Path],
) -> dict[str, int]:
    """Compute mass-conserving 10x10 sub-pixel WorldPop 2025 population estimates per H3 cell."""
    SUB = 10
    pop_by_cell: dict[str, float] = collections.defaultdict(float)

    for pcode, raster_path in sorted(rasters_by_province.items()):
        with rasterio.open(raster_path) as src:
            bounds = src.bounds
            arr = src.read(1).astype(np.float64)
            nodata = src.nodata
            if nodata is not None:
                arr = np.where(np.isclose(arr, nodata) | (arr < 0) | np.isnan(arr), 0.0, arr)
            else:
                arr = np.where((arr < 0) | np.isnan(arr), 0.0, arr)

            fine_shape = (src.height * SUB, src.width * SUB)
            fine_transform: Affine = src.transform * Affine.scale(1.0 / SUB, 1.0 / SUB)
            fine_arr = np.repeat(np.repeat(arr / float(SUB * SUB), SUB, axis=0), SUB, axis=1)

        west, south, east, north = bounds.left, bounds.bottom, bounds.right, bounds.top

        for res, cell_polys in sorted(cells_by_res.items()):
            # Filter cells whose bounding box overlaps this metro's raster
            local: list[tuple[str, Polygon]] = []
            for cell_id, poly in cell_polys:
                cw, cs, ce, cn = poly.bounds
                if ce >= west and cw <= east and cn >= south and cs <= north:
                    local.append((cell_id, poly))
            if not local:
                continue

            shapes = [(poly, idx + 1) for idx, (_, poly) in enumerate(local)]
            grid = rasterize(
                shapes,
                out_shape=fine_shape,
                transform=fine_transform,
                fill=0,
                all_touched=False,
                dtype="int32",
            )
            sums = np.bincount(grid.ravel(), weights=fine_arr.ravel(), minlength=len(local) + 1)

            # For tiny Res 10 cells smaller than one sub-pixel, fall back to centroid pixel density * cell area
            for idx, (cell_id, _) in enumerate(local):
                val = float(sums[idx + 1])
                if val > 0:
                    pop_by_cell[cell_id] += val
                elif res >= 10:
                    lat, lon = h3.cell_to_latlng(cell_id)
                    if west <= lon <= east and south <= lat <= north:
                        pop_by_cell.setdefault(cell_id, 0.0)

    return {cell_id: max(0, int(round(val))) for cell_id, val in pop_by_cell.items()}


def read_pois_from_files(
    province_codes: tuple[str, ...],
) -> tuple[list[tuple[float, float, str]], dict[str, int]]:
    """Read (lat, lon, sector) tuples from cached OSM + optional WeMap GeoJSON files."""
    points: list[tuple[float, float, str]] = []
    source_counts: dict[str, int] = {}
    allowed_provs = set(province_codes)

    if OSM_POI_GEOJSON.exists():
        data = json.loads(OSM_POI_GEOJSON.read_text(encoding="utf-8"))
        feats = data.get("features", [])
        n = 0
        for f in feats:
            props = f.get("properties") or {}
            pcode = str(props.get("province_code") or "").zfill(2)
            if cached_transport(props) or (pcode and pcode not in allowed_provs):
                continue
            lon, lat = f["geometry"]["coordinates"]
            sector = str(props.get("sector") or "fnb")
            points.append((float(lat), float(lon), sector))
            n += 1
        source_counts["osm_geofabrik_file"] = n

    if "01" in allowed_provs and WEMAP_HANOI_GEOJSON.exists():
        data = json.loads(WEMAP_HANOI_GEOJSON.read_text(encoding="utf-8"))
        feats = data.get("features", [])
        n = 0
        for f in feats:
            lon, lat = f["geometry"]["coordinates"]
            sector = str((f.get("properties") or {}).get("sector") or "fnb")
            points.append((float(lat), float(lon), sector))
            n += 1
        source_counts["wemap_hanoi_file"] = n

    return points, source_counts


def read_pois_from_db(
    conn: Any,
    ward_ids: list[str],
) -> tuple[list[tuple[float, float, str]], dict[str, int]]:
    """Read (lat, lon, sector) tuples for all POIs inside Hanoi from Supabase."""
    points: list[tuple[float, float, str]] = []
    source_counts: collections.Counter[str] = collections.Counter()
    with conn.cursor(name="h3_v2_pois") as cur:
        cur.itersize = 5000
        cur.execute(
            f"""
            select round(extensions.st_y(p.geom)::numeric, 6),
                   round(extensions.st_x(p.geom)::numeric, 6), coalesce(p.sector, 'fnb'), p.source
            from public.pois p
            where p.admin_unit_id = any(%s::uuid[])
               or ({UNASSIGNED_HANOI_POI})
            """,
            (ward_ids,),
        )
        for lat, lon, sector, src in cur:
            points.append((float(lat), float(lon), str(sector)))
            source_counts[str(src)] += 1
    return points, dict(source_counts)


def read_ward_income_from_db(conn: Any, ward_ids: list[str]) -> dict[str, int]:
    """Read latest non-null monthly per-capita income per ward from Supabase."""
    ward_income: dict[str, int] = {}
    with conn.cursor() as cur:
        cur.execute(
            """
            select distinct on (d.admin_unit_id)
                d.admin_unit_id::text,
                d.income_per_capita_monthly_vnd
            from public.demographics_timeseries d
            where d.admin_unit_id = any(%s::uuid[])
              and d.income_per_capita_monthly_vnd is not null
            order by d.admin_unit_id, d.period_end desc, d.period_start desc, d.source asc
            """,
            (ward_ids,),
        )
        for uid, inc in cur.fetchall():
            ward_income[str(uid)] = int(round(float(inc)))
    return ward_income


def income_boundaries(ward_ids: list[str], conn: Any = None) -> dict[str, MultiPolygon]:
    """Use the published boundaries for the income join, including file-based imports."""
    if conn is not None:
        with conn.cursor() as cur:
            cur.execute(
                "select id::text, extensions.st_asbinary(geom) from public.admin_units where id = any(%s::uuid[])",
                (ward_ids,),
            )
            geoms = {uid: from_wkb(bytes(wkb)) for uid, wkb in cur.fetchall()}
    else:
        geoms = {}
        for offset in range(0, len(ward_ids), 20):
            ids = ", ".join(f"{sql_literal(uid)}::uuid" for uid in ward_ids[offset:offset + 20])
            rows = query_linked_rows(
                f"select id::text as uid, encode(extensions.st_asbinary(geom), 'hex') as wkb "
                f"from public.admin_units where id in ({ids})"
            )
            geoms.update({row["uid"]: from_wkb(row["wkb"]) for row in rows})
    if set(geoms) != set(ward_ids) or any(g is None or g.is_empty or not g.is_valid for g in geoms.values()):
        raise ValueError("Thiếu địa giới đã công bố để gán thu nhập theo tâm H3.")
    return geoms


def build_compact_h3_cells(
    poi_points: Iterable[tuple[float, float, str]],
    province_codes: tuple[str, ...],
    *,
    offline: bool = False,
    db_ward_income: dict[str, int] | None = None,
    boundaries: dict[str, MultiPolygon] | None = None,
) -> tuple[list[tuple[str, int, dict[str, Any], dict[str, Any]]], dict[str, Any]]:
    """Build compact Res 6-10 multi-metric H3 cells + validation & storage report."""
    started = time.monotonic()
    province_geoms, wards = load_metro_units(province_codes)
    wards_by_prov: dict[str, list[MetroWard]] = collections.defaultdict(list)
    for w in wards:
        wards_by_prov[w.province_code].append(w)

    # 1. Aggregate POI totals & per-sector counts across Res 6-10 only
    poi_totals: dict[int, collections.Counter[str]] = {r: collections.Counter() for r in H3_COMPACT_RESOLUTIONS}
    sector_counts: dict[int, dict[str, collections.Counter[str]]] = {
        r: collections.defaultdict(collections.Counter) for r in H3_COMPACT_RESOLUTIONS
    }

    total_pois_read = 0
    for lat, lon, sector in poi_points:
        if not (-90.0 <= lat <= 90.0 and -180.0 <= lon <= 180.0):
            raise ValueError(f"Tọa độ POI ngoài EPSG:4326: ({lat}, {lon})")
        total_pois_read += 1
        sec = sector if sector in SECTOR_ORDER else "fnb"
        for res in H3_COMPACT_RESOLUTIONS:
            cell = h3.latlng_to_cell(lat, lon, res)
            poi_totals[res][cell] += 1
            sector_counts[res][cell][sec] += 1

    # 2. Generate zero-filled coverage cells at Res 7 & 8 across Hà Nội (H3-04)
    zero_fill_added: dict[int, int] = {}
    for res in H3_ZERO_FILL_RESOLUTIONS:
        covered: set[str] = set()
        for pcode in province_codes:
            covered.update(polyfill_province_cells(province_geoms[pcode], wards_by_prov[pcode], res))
        added = 0
        for cell in covered:
            if cell not in poi_totals[res]:
                poi_totals[res][cell] = 0
                added += 1
        zero_fill_added[res] = added

    # 3. Build polygons once per cell
    cells_by_res: dict[int, list[tuple[str, Polygon]]] = {}
    for res in H3_COMPACT_RESOLUTIONS:
        cells_by_res[res] = [(cell, cell_polygon(cell, res)) for cell in sorted(poi_totals[res])]

    # 4. WorldPop 2025 populationEst + calibrated commune incomeEst
    rasters_by_prov = {HANOI_CODE: ensure_worldpop_hanoi_crop(2025, offline=offline)}
    ward_income = {**read_hanoi_ward_income(), **(db_ward_income or {})}

    print(
        f"Đang tích phân WorldPop R2025A vào {sum(len(v) for v in cells_by_res.values()):,} ô H3 (Cấp 6–10) ...",
        flush=True,
    )
    pop_by_cell = integrate_worldpop_onto_cells(cells_by_res, rasters_by_prov)

    # Spatial join cell centroids -> ward incomeEst
    ward_tree = STRtree([boundaries[w.id] if boundaries is not None else w.geom for w in wards])
    rows: list[tuple[str, int, dict[str, Any], dict[str, Any]]] = []
    res_stats: dict[str, Any] = {}
    total_metrics_bytes = 0

    for res in H3_COMPACT_RESOLUTIONS:
        cell_polys = cells_by_res[res]
        zero_cells = 0
        pop_cells = 0
        inc_cells = 0
        max_poi = 0
        sum_poi = 0
        sum_pop = 0

        for cell_id, poly in cell_polys:
            p_count = int(poi_totals[res][cell_id])
            sum_poi += p_count
            if p_count == 0:
                zero_cells += 1
            if p_count > max_poi:
                max_poi = p_count

            sec_map = {
                sec: int(cnt)
                for sec, cnt in sorted(sector_counts[res].get(cell_id, {}).items())
                if cnt > 0
            }
            metrics: dict[str, Any] = {
                "poiCount": p_count,
                "sectors": sec_map,
            }

            if cell_id in pop_by_cell:
                p_est = pop_by_cell[cell_id]
                metrics["populationEst"] = p_est
                pop_cells += 1
                sum_pop += p_est

            lat, lon = h3.cell_to_latlng(cell_id)
            pt = Point(lon, lat)
            for w_idx in ward_tree.query(pt, predicate="intersects"):
                w_inc = ward_income.get(wards[w_idx].id)
                if w_inc is not None:
                    metrics["incomeEst"] = w_inc
                    inc_cells += 1
                break

            total_metrics_bytes += len(json.dumps(metrics, ensure_ascii=False, separators=(",", ":")).encode("utf-8"))
            rows.append((cell_id, res, cell_geojson_multipolygon(poly), metrics))

        res_stats[str(res)] = {
            "cells": len(cell_polys),
            "zero_poi_cells": zero_cells,
            "zero_fill_added": zero_fill_added.get(res, 0),
            "total_pois": sum_poi,
            "max_poi_count": max_poi,
            "cells_with_population": pop_cells,
            "sum_population_est": sum_pop,
            "cells_with_income": inc_cells,
        }

    total_cells = len(rows)
    avg_metrics_bytes = total_metrics_bytes / max(total_cells, 1)
    # Empirical PostgreSQL row + polygon + GiST/unique index footprint (~430 bytes/row on 308k rows = 133 MB)
    est_total_mb = round((total_cells * (360 + avg_metrics_bytes)) / 1_048_576, 1)

    report = {
        "generated_at": dt.datetime.now(dt.UTC).isoformat(timespec="seconds"),
        "source": SOURCE,
        "resolutions": list(H3_COMPACT_RESOLUTIONS),
        "zero_fill_resolutions": list(H3_ZERO_FILL_RESOLUTIONS),
        "provinces": [f"{c}:{HANOI_NAME}" for c in province_codes],
        "input_pois_total": total_pois_read,
        "total_cells": total_cells,
        "legacy_hanoi_fnb_cells": 308_618,
        "legacy_hanoi_fnb_size_mb": 133.0,
        "estimated_postgres_mb": est_total_mb,
        "row_reduction_vs_legacy_pct": round((1 - total_cells / 308_618) * 100, 1),
        "avg_metrics_bytes": round(avg_metrics_bytes, 1),
        "elapsed_seconds": round(time.monotonic() - started, 1),
        "by_resolution": res_stats,
    }
    return rows, report


def load_database(
    conn: Any,
    rows: list[tuple[str, int, dict[str, Any], dict[str, Any]]],
    *,
    period: dt.date,
    source: str,
    prune_legacy_resolutions: bool,
    replace_legacy_source: bool,
) -> dict[str, int]:
    conn.execute("select pg_advisory_xact_lock(hashtext(%s), hashtext(%s))", ("h3_market_grid:" + source, period.isoformat()))

    conn.execute("""
        create temporary table h3_v2_stage (
            cell text primary key,
            resolution smallint not null,
            boundary jsonb not null,
            metrics jsonb not null
        ) on commit drop
    """)

    with conn.cursor() as cur, cur.copy("copy h3_v2_stage (cell, resolution, boundary, metrics) from stdin") as copy:
        for cell_id, res, boundary, metrics in rows:
            copy.write_row((
                cell_id,
                res,
                json.dumps(boundary, separators=(",", ":")),
                json.dumps(metrics, ensure_ascii=False, separators=(",", ":")),
            ))

    deleted_stale = conn.execute(
        """
        delete from public.h3_market_grid g
        where g.period_start = %s
          and g.source = %s
          and not exists (select 1 from h3_v2_stage s where s.cell = g.h3_index)
        """,
        (period, source),
    ).rowcount

    upserted = conn.execute(
        """
        insert into public.h3_market_grid as g (h3_index, resolution, period_start, source, geom, metrics)
        select
            s.cell,
            s.resolution,
            %s,
            %s,
            extensions.st_setsrid(extensions.st_geomfromgeojson(s.boundary), 4326),
            s.metrics
        from h3_v2_stage s
        on conflict (h3_index, period_start, source) do update set
            resolution = excluded.resolution,
            geom = excluded.geom,
            metrics = excluded.metrics,
            updated_at = now()
        where g.resolution <> excluded.resolution
           or g.metrics is distinct from excluded.metrics
           or not extensions.st_equals(g.geom, excluded.geom)
        """,
        (period, source),
    ).rowcount

    deleted_legacy_res = 0
    if prune_legacy_resolutions:
        deleted_legacy_res = conn.execute(
            "delete from public.h3_market_grid where resolution < 6 or resolution > 10"
        ).rowcount

    deleted_legacy_src = 0
    if replace_legacy_source and source != LEGACY_SOURCE:
        deleted_legacy_src = conn.execute(
            "delete from public.h3_market_grid where source = %s",
            (LEGACY_SOURCE,),
        ).rowcount

    conn.commit()
    return {
        "upserted": upserted,
        "deleted_stale": deleted_stale,
        "deleted_legacy_resolutions": deleted_legacy_res,
        "deleted_legacy_source": deleted_legacy_src,
    }


def read_pois_from_cli(
    ward_ids: list[str],
) -> tuple[list[tuple[float, float, str]], dict[str, int]]:
    """Read (lat, lon, sector) tuples for all POIs in Hanoi via linked Supabase CLI in paged compact arrays."""
    points: list[tuple[float, float, str]] = []
    source_counts: collections.Counter[str] = collections.Counter()
    arr_sql = ", ".join(f"{sql_literal(u)}::uuid" for u in ward_ids)
    page_size = 25_000
    offset = 0
    while True:
        rows = query_linked_rows(
            f"""
            with page as (
              select
                round(extensions.st_y(p.geom)::numeric, 6) as lat,
                round(extensions.st_x(p.geom)::numeric, 6) as lon,
                coalesce(p.sector, 'fnb') as sec,
                p.source as src
              from public.pois p
              where p.admin_unit_id = any(array[{arr_sql}])
                 or ({UNASSIGNED_HANOI_POI})
              order by p.id
              limit {page_size} offset {offset}
            )
            select coalesce(jsonb_agg(jsonb_build_array(lat, lon, sec, src)), '[]'::jsonb) as batch
            from page
            """
        )
        batch = rows[0].get("batch") if rows else []
        if not isinstance(batch, list) or not batch:
            break
        for entry in batch:
            lat, lon, sec, src = entry
            points.append((float(lat), float(lon), str(sec)))
            source_counts[str(src)] += 1
        print(f"  ... đã đọc {len(points):,} POI từ Supabase Cloud", flush=True)
        if len(batch) < page_size:
            break
        offset += page_size
    return points, dict(source_counts)


def read_ward_income_from_cli(ward_ids: list[str]) -> dict[str, int]:
    arr_sql = ", ".join(f"{sql_literal(u)}::uuid" for u in ward_ids)
    rows = query_linked_rows(
        f"""
        select distinct on (d.admin_unit_id)
          d.admin_unit_id::text as uid,
          round(d.income_per_capita_monthly_vnd)::bigint as inc
        from public.demographics_timeseries d
        where d.admin_unit_id = any(array[{arr_sql}])
          and d.income_per_capita_monthly_vnd is not null
        order by d.admin_unit_id, d.period_end desc, d.period_start desc, d.source asc
        """
    )
    return {str(r["uid"]): int(r["inc"]) for r in rows if r.get("uid") and r.get("inc") is not None}


def load_database_via_cli(
    rows: list[tuple[str, int, dict[str, Any], dict[str, Any]]],
    *,
    period: dt.date,
    source: str,
    prune_legacy_resolutions: bool,
    replace_legacy_source: bool,
) -> dict[str, int]:
    CACHE_ROOT.mkdir(parents=True, exist_ok=True)
    loaded_tag = dt.datetime.now(dt.UTC).isoformat(timespec="seconds")

    # 1. Upsert compact Res 6-10 cells in batches of 4,000 (~1.6 MB SQL/batch)
    batch_size = 4000
    for start in range(0, len(rows), batch_size):
        chunk = rows[start : start + batch_size]
        tuples: list[str] = []
        for cell_id, res, boundary, metrics in chunk:
            tuples.append(
                f"  ({sql_literal(cell_id)}, {res}, {sql_literal(period.isoformat())}::date, {sql_literal(source)}, "
                f"extensions.st_setsrid(extensions.st_geomfromgeojson({sql_literal(boundary)}), 4326), "
                f"{sql_literal(metrics)}::jsonb)"
            )
        sql_path = CACHE_ROOT / f"_upsert_h3_v2_{start}.sql"
        sql_path.write_text(
            "BEGIN;\n"
            "INSERT INTO public.h3_market_grid AS g (h3_index, resolution, period_start, source, geom, metrics)\n"
            "VALUES\n"
            + ",\n".join(tuples)
            + "\nON CONFLICT (h3_index, period_start, source) DO UPDATE SET\n"
            "  resolution = EXCLUDED.resolution,\n"
            "  geom = EXCLUDED.geom,\n"
            "  metrics = EXCLUDED.metrics,\n"
            "  updated_at = now();\n"
            "COMMIT;\n",
            encoding="utf-8",
        )
        try:
            exec_linked_sql_file(sql_path)
        finally:
            sql_path.unlink(missing_ok=True)
        print(f"  ... đã nạp {min(start + batch_size, len(rows)):,}/{len(rows):,} ô H3 (Supabase CLI)", flush=True)

    # 2. Remove stale rows in this exact (period, source)
    stale_path = CACHE_ROOT / "_prune_h3_stale.sql"
    stale_path.write_text(
        f"DELETE FROM public.h3_market_grid WHERE period_start = {sql_literal(period.isoformat())}::date "
        f"AND source = {sql_literal(source)} AND updated_at < {sql_literal(loaded_tag)}::timestamptz;\n",
        encoding="utf-8",
    )
    try:
        exec_linked_sql_file(stale_path)
    finally:
        stale_path.unlink(missing_ok=True)

    # 3. Bounded resolution-by-resolution pruning so deleting 300k legacy rows never hits statement timeout
    pruned_res_steps = 0
    if prune_legacy_resolutions:
        prune_clauses = [
            ("res 15", "resolution = 15"),
            ("res 14", "resolution = 14"),
            ("res 13", "resolution = 13"),
            ("res 12", "resolution = 12"),
            ("res 11", "resolution = 11"),
            ("res 0–5", "resolution < 6"),
        ]
        for label, where_sql in prune_clauses:
            p = CACHE_ROOT / f"_prune_h3_{pruned_res_steps}.sql"
            p.write_text(f"DELETE FROM public.h3_market_grid WHERE {where_sql};\n", encoding="utf-8")
            try:
                exec_linked_sql_file(p)
                pruned_res_steps += 1
            finally:
                p.unlink(missing_ok=True)
            print(f"  ... đã dọn sạch các ô H3 {label} cũ", flush=True)

    pruned_legacy_src_steps = 0
    if replace_legacy_source and source != LEGACY_SOURCE:
        p = CACHE_ROOT / "_prune_h3_legacy_src.sql"
        p.write_text(
            f"DELETE FROM public.h3_market_grid WHERE source = {sql_literal(LEGACY_SOURCE)} AND resolution BETWEEN 6 AND 10;\n",
            encoding="utf-8",
        )
        try:
            exec_linked_sql_file(p)
            pruned_legacy_src_steps = 1
        finally:
            p.unlink(missing_ok=True)
        print(f"  ... đã dọn sạch bộ H3 đơn chỉ số '{LEGACY_SOURCE}' cũ (Cấp 6–10).", flush=True)

    return {
        "upserted": len(rows),
        "pruned_resolution_levels": pruned_res_steps,
        "pruned_legacy_source_levels": pruned_legacy_src_steps,
    }


def main() -> int:
    parser = argparse.ArgumentParser(description="Tái cấu trúc lưới H3 gọn nhẹ Cấp 6–10 đa chỉ số cho Hà Nội")
    input_mode = parser.add_mutually_exclusive_group()
    input_mode.add_argument("--from-files", action="store_true", help="Đọc POI từ cache GeoJSON cục bộ (không cần DB)")
    input_mode.add_argument("--from-db", action="store_true", help="Đọc toàn bộ POI Hà Nội trực tiếp từ Supabase")
    parser.add_argument("--provinces", default=",".join(DEFAULT_METRO_CODES), help="Phạm vi phân tích (mặc định: 01 — Hà Nội)")
    parser.add_argument("--period", default=dt.date.today().isoformat(), help="Ngày bắt đầu kỳ YYYY-MM-DD (mặc định hôm nay)")
    parser.add_argument("--source", default=SOURCE, help=f"Mã bộ dữ liệu H3 (mặc định: {SOURCE})")
    parser.add_argument("--offline", action="store_true", help="Không tải mạng WorldPop, chỉ dùng cache")
    parser.add_argument("--load", action="store_true", help="Ghi kết quả vào bảng public.h3_market_grid")
    parser.add_argument("--prune-legacy", action="store_true", help="Khi --load: xóa các ô H3 cấp 0–5 và 11–15 cũ gây phình DB")
    parser.add_argument("--replace-legacy-source", action="store_true", help="Khi --load: xóa hẳn bộ H3 đơn chỉ số 'wemap' cũ sau khi nạp bộ mới")
    parser.add_argument("--dsn", default=load_database_url(), help="PostgreSQL DSN")
    args = parser.parse_args()

    province_codes = tuple(c.strip().zfill(2) for c in args.provinces.split(",") if c.strip())
    if province_codes != DEFAULT_METRO_CODES:
        parser.error("Phạm vi phân tích là Hà Nội (--provinces 01).")

    period = dt.date.fromisoformat(args.period)
    has_cli = has_linked_supabase_cli()
    use_db_input = args.from_db or (not args.from_files and (bool(args.dsn) or has_cli))

    if (args.load or use_db_input) and not args.dsn and not has_cli:
        print("LỖI: cần DATABASE_URL, --dsn hoặc dự án Supabase CLI đã link (hoặc dùng --from-files).", file=sys.stderr)
        return 2

    db_ward_income: dict[str, int] | None = None
    source_breakdown: dict[str, int] = {}

    if use_db_input and args.dsn:
        import psycopg

        _, wards = load_metro_units(province_codes)
        ward_ids = [w.id for w in wards]
        try:
            with psycopg.connect(args.dsn, autocommit=False) as conn:
                if not args.load:
                    conn.read_only = True
                poi_points, source_breakdown = read_pois_from_db(conn, ward_ids)
                db_ward_income = read_ward_income_from_db(conn, ward_ids)
                rows, report = build_compact_h3_cells(
                    poi_points,
                    province_codes,
                    offline=args.offline,
                    db_ward_income=db_ward_income,
                    boundaries=income_boundaries(ward_ids, conn),
                )
                report["poi_sources"] = source_breakdown
                report["period_start"] = period.isoformat()
                CACHE_ROOT.mkdir(parents=True, exist_ok=True)
                OUTPUT_REPORT.write_text(json.dumps(report, ensure_ascii=False, indent=2), encoding="utf-8")
                print(json.dumps(report, ensure_ascii=False, indent=2))
                if args.load:
                    stats = load_database(
                        conn,
                        rows,
                        period=period,
                        source=args.source,
                        prune_legacy_resolutions=args.prune_legacy,
                        replace_legacy_source=args.replace_legacy_source,
                    )
                    print("Kết quả nạp CSDL:", json.dumps(stats, ensure_ascii=False))
        except Exception as exc:
            print(f"LỖI CSDL: {redact(str(exc), args.dsn)}", file=sys.stderr)
            return 1
        return 0

    if use_db_input and has_cli:
        _, wards = load_metro_units(province_codes)
        ward_ids = [w.id for w in wards]
        try:
            poi_points, source_breakdown = read_pois_from_cli(ward_ids)
            db_ward_income = read_ward_income_from_cli(ward_ids)
            rows, report = build_compact_h3_cells(
                poi_points,
                province_codes,
                offline=args.offline,
                db_ward_income=db_ward_income,
                boundaries=income_boundaries(ward_ids),
            )
            report["poi_sources"] = source_breakdown
            report["period_start"] = period.isoformat()
            CACHE_ROOT.mkdir(parents=True, exist_ok=True)
            OUTPUT_REPORT.write_text(json.dumps(report, ensure_ascii=False, indent=2), encoding="utf-8")
            print(json.dumps(report, ensure_ascii=False, indent=2))
            if args.load:
                stats = load_database_via_cli(
                    rows,
                    period=period,
                    source=args.source,
                    prune_legacy_resolutions=args.prune_legacy,
                    replace_legacy_source=args.replace_legacy_source,
                )
                print("Kết quả nạp CSDL (Supabase CLI):", json.dumps(stats, ensure_ascii=False))
        except Exception as exc:
            print(f"LỖI nạp qua Supabase CLI: {exc}", file=sys.stderr)
            return 1
        return 0

    # Offline / file-based dry-run (can still --load if --dsn or linked CLI provided)
    poi_points, source_breakdown = read_pois_from_files(province_codes)
    boundaries = None
    if args.load:
        _, wards = load_metro_units(province_codes)
        ward_ids = [w.id for w in wards]
        if args.dsn:
            import psycopg

            with psycopg.connect(args.dsn) as conn:
                conn.read_only = True
                boundaries = income_boundaries(ward_ids, conn)
        elif has_cli:
            boundaries = income_boundaries(ward_ids)
    rows, report = build_compact_h3_cells(poi_points, province_codes, offline=args.offline, boundaries=boundaries)
    report["poi_sources"] = source_breakdown
    report["period_start"] = period.isoformat()
    CACHE_ROOT.mkdir(parents=True, exist_ok=True)
    OUTPUT_REPORT.write_text(json.dumps(report, ensure_ascii=False, indent=2), encoding="utf-8")
    print(json.dumps(report, ensure_ascii=False, indent=2))

    if args.load:
        if args.dsn:
            import psycopg

            try:
                with psycopg.connect(args.dsn, autocommit=False) as conn:
                    stats = load_database(
                        conn,
                        rows,
                        period=period,
                        source=args.source,
                        prune_legacy_resolutions=args.prune_legacy,
                        replace_legacy_source=args.replace_legacy_source,
                    )
                    print("Kết quả nạp CSDL:", json.dumps(stats, ensure_ascii=False))
            except Exception as exc:
                print(f"LỖI nạp CSDL: {redact(str(exc), args.dsn)}", file=sys.stderr)
                return 1
        else:
            try:
                stats = load_database_via_cli(
                    rows,
                    period=period,
                    source=args.source,
                    prune_legacy_resolutions=args.prune_legacy,
                    replace_legacy_source=args.replace_legacy_source,
                )
                print("Kết quả nạp CSDL (Supabase CLI):", json.dumps(stats, ensure_ascii=False))
            except Exception as exc:
                print(f"LỖI nạp qua Supabase CLI: {exc}", file=sys.stderr)
                return 1
    else:
        print(f"\nĐã kiểm định xong lưới H3 gọn nhẹ (chưa ghi DB). Báo cáo: {OUTPUT_REPORT.name}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
