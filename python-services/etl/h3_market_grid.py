"""Tổng hợp các ô có POI trong đợt thu thập WeMap ngày 06/12/2026.

Chạy từ python-services với DATABASE_URL hoặc cấu hình trong .env:
    python -m etl.h3_market_grid             # chỉ đọc, kiểm tra đủ 16 cấp
    python -m etl.h3_market_grid --load      # ghi sau khi duyệt kết quả

Nguồn POI: WeMap, Data © OpenStreetMap contributors, ODbL 1.0
(xem data_licence trong etl/pois_fnb_wemap.py).
"""

import argparse
import json
from collections import Counter
from collections.abc import Iterable
from datetime import date

import h3
import psycopg

from .db_env import load_database_url, redact

SOURCE = "wemap"
PERIOD = date(2026, 12, 6)
EXPECTED_POINTS = 73_805


def count_cells(points: Iterable[tuple[float, float]]) -> list[Counter[str]]:
    counts: list[Counter[str]] = [Counter() for _ in range(16)]
    for latitude, longitude in points:
        if not (-90 <= latitude <= 90 and -180 <= longitude <= 180):
            raise ValueError("Tọa độ POI nằm ngoài EPSG:4326.")
        # Assign the point at each resolution: H3 cell boundaries do not nest exactly.
        for resolution, level in enumerate(counts):
            level[h3.latlng_to_cell(latitude, longitude, resolution)] += 1
    return counts


def cell_geometry(cell: str, resolution: int) -> dict:
    if not h3.is_valid_cell(cell) or h3.get_resolution(cell) != resolution:
        raise ValueError(f"Mã H3 không hợp lệ ở cấp {resolution}: {cell}")
    ring = [[lon, lat] for lat, lon in h3.cell_to_boundary(cell)]
    ring.append(ring[0])
    return {"type": "MultiPolygon", "coordinates": [[ring]]}


def run(conn: psycopg.Connection, load: bool) -> None:
    if not load:
        conn.read_only = True
    if load:
        # Serialize concurrent loads for this source and period.
        conn.execute("select pg_advisory_xact_lock(hashtext(%s), hashtext(%s))",
                     ("h3_market_grid:" + SOURCE, PERIOD.isoformat()))
    with conn.cursor(name="h3_pois") as cur:
        cur.execute("""
            select extensions.st_y(geom), extensions.st_x(geom)
            from public.pois
            where source = %s and attributes->>'fetched_at' = %s
        """, (SOURCE, PERIOD.isoformat()))
        counts = count_cells(cur)

    if load:
        conn.execute("""
            create temporary table h3_stage (
                cell text primary key, resolution smallint, boundary jsonb, poi_count integer
            ) on commit drop
        """)
    for resolution, level in enumerate(counts):
        total = level.total()
        print(f"Cấp {resolution:2}: {len(level):6} ô, {total} POI")
        if total != EXPECTED_POINTS:
            raise ValueError(f"Kỳ {PERIOD} cần {EXPECTED_POINTS} điểm, đọc được {total}.")
        if load:
            with conn.cursor() as cur, cur.copy("copy h3_stage from stdin") as copy:
                for cell, count in level.items():
                    boundary = cell_geometry(cell, resolution)
                    copy.write_row((cell, resolution, json.dumps(boundary), count))
        else:
            for cell in level:
                cell_geometry(cell, resolution)
    if not load:
        return

    # Replacing stale counts must preserve other metrics and other datasets.
    params = (PERIOD, SOURCE)
    stale = """
        where g.period_start = %s and g.source = %s and g.metrics ? 'poiCount'
          and not exists (select 1 from h3_stage s where s.cell = g.h3_index)
    """
    conn.execute("delete from public.h3_market_grid g " + stale +
                 " and g.metrics - 'poiCount' = '{}'::jsonb", params)
    conn.execute("update public.h3_market_grid g set metrics = g.metrics - 'poiCount', updated_at = now() "
                 + stale, params)
    conn.execute("""
        insert into public.h3_market_grid as g (h3_index, resolution, period_start, source, geom, metrics)
        select cell, resolution, %s, %s, extensions.st_setsrid(extensions.st_geomfromgeojson(boundary), 4326),
               jsonb_build_object('poiCount', poi_count)
        from h3_stage
        on conflict (h3_index, period_start, source) do update
        set resolution = excluded.resolution, geom = excluded.geom,
            metrics = g.metrics || excluded.metrics, updated_at = now()
        where g.resolution <> excluded.resolution or not (g.metrics @> excluded.metrics)
           or not extensions.st_equals(g.geom, excluded.geom)
    """, params)


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    mode = parser.add_mutually_exclusive_group()
    mode.add_argument("--dry-run", action="store_true", help="Chỉ đọc và kiểm tra (mặc định)")
    mode.add_argument("--load", action="store_true", help="Đồng bộ poiCount cho đúng nguồn và kỳ đã duyệt")
    args = parser.parse_args()
    dsn = load_database_url()
    if not dsn:
        parser.exit(1, "Chưa cấu hình DATABASE_URL.\n")
    try:
        with psycopg.connect(dsn) as conn:
            run(conn, args.load)
    except (psycopg.Error, ValueError) as exc:
        parser.exit(1, redact(str(exc), dsn) + "\n")
    print("Đã nạp lưới H3." if args.load else "Đã kiểm tra đủ 16 cấp; chưa ghi dữ liệu.")


if __name__ == "__main__":
    main()
