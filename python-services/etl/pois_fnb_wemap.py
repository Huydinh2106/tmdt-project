"""ETL: F&B points of interest in Hà Nội from WeMap, fetched once and stored in Supabase ``public.pois``.

The web app never calls WeMap search; it only reads ``public.pois``. This script is the single place that
calls WeMap, and it is built to call it as few times as possible:

* every API response is cached in ``python-services/.cache/wemap/`` (re-runs cost no calls);
* the scan result is saved to ``python-services/.cache/pois_fnb_hanoi.geojson`` and ``--from-file`` loads it
  without touching the API;
* with a database connection, the scan refuses to run when WeMap POIs already exist, unless ``--refresh``;
* ``--max-calls`` caps network calls per run; ``--offline`` forbids them.

Scan strategy (verified 2026-12-05, see docs/guides/03-the-poi-fnb-tien-do.md): quadtree over the Hà Nội
bounding box. Each cell intersecting the city is queried with ``geocode-1/nearby`` (``categories=food``) using
a circle that covers the cell. Fewer results than ``size`` means every food venue in the circle was returned,
so the cell is complete; a full page means the cell is split into four and queried again.

Usage (from python-services/):
    .venv/Scripts/python -m etl.pois_fnb_wemap                 # scan (or reuse cache) -> GeoJSON + report
    .venv/Scripts/python -m etl.pois_fnb_wemap --from-file --load --dsn "$DATABASE_URL"
"""

from __future__ import annotations

import argparse
import collections
import datetime as dt
import json
import math
import re
import sys
import unicodedata
import zipfile
from dataclasses import dataclass
from pathlib import Path
from typing import Any

from shapely import STRtree
from shapely.geometry import Point, box
from shapely.prepared import prep

from .admin_boundaries import (
    POST2025_GEOJSON_ZIP_URL,
    POST2025_UNITS_URL,
    VALID_POST2025,
    download_cached,
    parse_geojson_feature_geom,
    stable_uuid,
)
from .db_env import load_database_url
from .wemap_client import CallBudgetExceeded, CacheMiss, WemapClient, load_token

SERVICE_ROOT = Path(__file__).resolve().parents[1]
CACHE_ROOT = SERVICE_ROOT / ".cache"
ADMIN_CACHE = CACHE_ROOT / "admin_boundaries"
OUTPUT_GEOJSON = CACHE_ROOT / "pois_fnb_hanoi.geojson"
OUTPUT_REPORT = CACHE_ROOT / "pois_fnb_hanoi_report.json"
# Venues in WeMap's broad "food" category with no F&B evidence (names of houses, people, markets...).
# Kept for manual review, never loaded into the database.
OUTPUT_REVIEW = CACHE_ROOT / "pois_fnb_hanoi_review.geojson"

HANOI_CODE = "01"
SOURCE = "wemap"
SECTOR = "fnb"
UNCLASSIFIED = "Ăn uống khác"
MAX_NEARBY_SIZE = 40  # verified 2026-12-05: size=50/100 silently returns 40

# Ordered: the first matching rule wins. Patterns run on accent-free lowercase names.
EXCLUDE_PATTERNS = [
    r"circle ?k", r"family ?mart", r"7[- ]?eleven", r"ministop", r"gs25", r"b'?s ?mart", r"vinmart", r"winmart",
    r"co\.?op ?(mart|food)", r"bach hoa", r"sieu thi", r"tap hoa", r"\bmart\b", r"cay xang", r"nha thuoc",
    r"^cho\b", r"\bnha dan\b", r"^duong\b", r"karaoke",
    # WinMart+ convenience stores appear as "[Block] WM+ HNI ..." / "WM+ ..." in WeMap.
    r"\bwm ?\+", r"^\[block\]",
]
CATEGORY_RULES: list[tuple[str, list[str]]] = [
    ("Đồ ăn nhanh", [r"\bkfc\b", r"lotteria", r"mc ?donald", r"jollibee", r"burger", r"popeyes", r"texas chicken",
                     r"pizza", r"domino", r"fast ?food", r"\bga ran\b", r"subway"]),
    ("Quán cà phê", [r"\bca ?phe\b", r"\bcafe\b", r"\bcaffe\b", r"coffee", r"highlands", r"starbucks", r"cong ca phe",
                     r"phuc long", r"trung nguyen", r"\bespresso\b"]),
    ("Trà sữa & đồ uống", [r"tra sua", r"milk ?tea", r"bubble", r"boba", r"\btea\b", r"\btra\b", r"nuoc ep",
                           r"sinh to", r"juice", r"smoothie", r"gong cha", r"koi the", r"tocotoco", r"ding tea",
                           r"mixue", r"nuoc mia", r"\bdo uong\b", r"giai khat"]),
    ("Tiệm bánh", [r"bakery", r"banh ngot", r"tiem banh", r"\bcake", r"patisserie", r"boulangerie", r"bread",
                   r"abc bakery", r"tous les jours", r"paris baguette", r"\bbanh kem\b", r"banh sinh nhat"]),
    ("Kem & tráng miệng", [r"\bkem\b", r"ice ?cream", r"gelato", r"\bche\b", r"sua chua", r"yogurt", r"dessert",
                           r"trang mieng", r"baskin", r"swensen"]),
    ("Bar/Pub", [r"\bbar\b", r"\bpub\b", r"\bbeer\b", r"\bbia\b", r"brewery", r"\bclub\b", r"lounge", r"\bwine\b",
                 r"ruou", r"tavern"]),
    ("Nhà hàng", [r"nha hang", r"restaurant", r"\blau\b", r"buffet", r"nuong", r"\bbbq\b", r"hai san", r"sushi",
                  r"steak", r"bistro", r"dimsum", r"dim sum", r"\bgrill\b", r"\bdining\b", r"hotpot", r"\bhot pot\b",
                  r"\bquan nhau\b"]),
    ("Quán ăn bình dân", [r"\bquan\b", r"\bpho\b", r"\bbun\b", r"\bcom\b", r"\bmien\b", r"\bchao\b", r"\bxoi\b",
                          r"banh mi", r"hu tieu", r"\bmi\b", r"\bbanh cuon\b", r"\bnem\b", r"\bga\b", r"\bvit\b",
                          r"\bngan\b", r"\boc\b", r"\bbanh\b", r"an vat", r"\bdo an\b", r"\ban\b", r"\bbep\b",
                          r"\bnoodle", r"\bkitchen\b", r"\bfood\b", r"\beatery\b"]),
]
CATEGORY_TAG_HINTS = {
    "food:coffee_shop": "Quán cà phê",
    "food:cafe": "Quán cà phê",
    "food:bakery": "Tiệm bánh",
    "food:ice_cream": "Kem & tráng miệng",
    "food:fast_food": "Đồ ăn nhanh",
    "nightlife:bar": "Bar/Pub",
    "nightlife:pub": "Bar/Pub",
}


@dataclass(frozen=True)
class Ward:
    id: str
    code: str
    name: str
    geom: Any


def normalize(text: str) -> str:
    text = text.replace("đ", "d").replace("Đ", "D")
    decomposed = unicodedata.normalize("NFD", text)
    stripped = "".join(ch for ch in decomposed if unicodedata.category(ch) != "Mn")
    return re.sub(r"\s+", " ", stripped.lower()).strip()


def classify(name: str, tags: list[str]) -> tuple[str | None, bool]:
    """Return (category, needs_review). ``None`` means the venue is not F&B and should be dropped."""
    norm = normalize(name)
    if any(re.search(p, norm) for p in EXCLUDE_PATTERNS):
        return None, False
    for category, patterns in CATEGORY_RULES:
        if any(re.search(p, norm) for p in patterns):
            return category, False
    for tag in tags:
        if tag in CATEGORY_TAG_HINTS:
            return CATEGORY_TAG_HINTS[tag], False
    if any(tag.startswith("food:cuisine:") for tag in tags):
        return "Nhà hàng", True
    return UNCLASSIFIED, True


def load_hanoi_units() -> tuple[Any, list[Ward]]:
    units_json = download_cached(POST2025_UNITS_URL, ADMIN_CACHE / "vn_units_post2025.json")
    geojson_zip = download_cached(POST2025_GEOJSON_ZIP_URL, ADMIN_CACHE / "vn_provinces_wards_geojson.zip")
    meta = json.loads(units_json.read_text(encoding="utf-8"))
    ward_names: dict[str, str] = {}
    for province in meta:
        if str(province["Code"]).zfill(2) == HANOI_CODE:
            for ward in province.get("Wards", []):
                ward_names[str(ward["Code"]).zfill(5)] = str(ward.get("FullName") or ward.get("Name")).strip()

    province_geom = None
    wards: list[Ward] = []
    with zipfile.ZipFile(geojson_zip) as zf:
        for entry in sorted(zf.namelist()):
            if not entry.endswith(".geojson") or entry.startswith("__MACOSX"):
                continue
            if "/wards/" not in entry:
                if Path(entry).stem.split("_")[0].zfill(2) != HANOI_CODE:
                    continue
                props, geom = parse_geojson_feature_geom(json.loads(zf.read(entry).decode("utf-8")))
                if str(props.get("code") or HANOI_CODE).zfill(2) == HANOI_CODE:
                    province_geom = geom
                continue
            parent = Path(entry).parts[-3].split("_")[0].zfill(2)
            if parent != HANOI_CODE:
                continue
            props, geom = parse_geojson_feature_geom(json.loads(zf.read(entry).decode("utf-8")))
            code = str(props.get("code") or Path(entry).stem.split("_")[0]).zfill(5)
            name = ward_names.get(code) or str(props.get("fullName") or props.get("name") or code)
            wards.append(Ward(stable_uuid("admin_unit", "commune", code, VALID_POST2025), code, name, geom))
    if province_geom is None or not wards:
        raise RuntimeError("Không tìm thấy ranh giới Hà Nội trong dữ liệu địa giới.")
    return province_geom, wards


def haversine_km(lon1: float, lat1: float, lon2: float, lat2: float) -> float:
    r = 6371.0088
    p1, p2 = math.radians(lat1), math.radians(lat2)
    dp, dl = p2 - p1, math.radians(lon2 - lon1)
    a = math.sin(dp / 2) ** 2 + math.cos(p1) * math.cos(p2) * math.sin(dl / 2) ** 2
    return 2 * r * math.asin(math.sqrt(a))


def scan(client: WemapClient, city_geom: Any, *, start_step: float, min_step: float, size: int
         ) -> tuple[dict[str, dict[str, Any]], dict[str, Any]]:
    city = prep(city_geom)
    west, south, east, north = city_geom.bounds
    stack: list[tuple[float, float, float]] = []
    y = south
    while y < north:
        x = west
        while x < east:
            stack.append((x, y, start_step))
            x += start_step
        y += start_step

    venues: dict[str, dict[str, Any]] = {}
    stats = collections.Counter()
    stopped_reason: str | None = None
    while stack:
        x, y, step = stack.pop()
        if not city.intersects(box(x, y, x + step, y + step)):
            continue
        cx, cy = x + step / 2, y + step / 2
        radius = haversine_km(cx, cy, x + step, y + step) * 1.02
        try:
            payload = client.nearby_v1(cx, cy, radius_km=radius, size=size)
        except (CallBudgetExceeded, CacheMiss) as error:
            stopped_reason = str(error)
            stack.append((x, y, step))
            break
        features = payload.get("features", []) if isinstance(payload, dict) else []
        stats["cells_queried"] += 1
        for feature in features:
            gid = feature.get("properties", {}).get("gid")
            if gid:
                venues.setdefault(gid, feature)
        if len(features) >= size:
            if step / 2 >= min_step:
                half = step / 2
                stack.extend([(x, y, half), (x + half, y, half), (x, y + half, half), (x + half, y + half, half)])
                stats["cells_split"] += 1
            else:
                stats["cells_saturated"] += 1
        if stats["cells_queried"] % 100 == 0:
            print(f"  ... {stats['cells_queried']} ô · {len(venues)} điểm · {client.network_calls} lượt gọi mạng "
                  f"· còn {len(stack)} ô chờ", flush=True)
    return venues, {"stats": dict(stats), "pending_cells": len(stack), "stopped_reason": stopped_reason}


def build_features(venues: dict[str, dict[str, Any]], city_geom: Any, wards: list[Ward]
                   ) -> tuple[list[dict[str, Any]], list[dict[str, Any]], dict[str, Any]]:
    city = prep(city_geom)
    tree = STRtree([w.geom for w in wards])
    fetched_at = dt.date.today().isoformat()
    out: list[dict[str, Any]] = []
    review: list[dict[str, Any]] = []
    dropped = collections.Counter()
    for gid, feature in sorted(venues.items()):
        props = feature.get("properties", {})
        coords = (feature.get("geometry") or {}).get("coordinates") or []
        name = str(props.get("name") or "").strip()
        if len(coords) != 2 or not name:
            dropped["thiếu tên hoặc tọa độ"] += 1
            continue
        lon, lat = float(coords[0]), float(coords[1])
        point = Point(lon, lat)
        if not city.contains(point):
            dropped["ngoài Hà Nội"] += 1
            continue
        tags = [str(t) for t in props.get("category") or []]
        category, needs_review = classify(name, tags)
        if category is None:
            dropped["không phải F&B (cửa hàng tiện lợi, siêu thị…)"] += 1
            continue
        ward = next((wards[i] for i in tree.query(point, predicate="intersects")), None)
        address = " ".join(str(p) for p in (props.get("housenumber"), props.get("street")) if p)
        target = review if category == UNCLASSIFIED else out
        target.append({
            "type": "Feature",
            "geometry": {"type": "Point", "coordinates": [round(lon, 7), round(lat, 7)]},
            "properties": {
                "external_id": gid,
                "name": name,
                "category": category,
                "sector": SECTOR,
                "admin_unit_id": ward.id if ward else None,
                "admin_unit_code": ward.code if ward else None,
                "admin_unit_name": ward.name if ward else None,
                "attributes": {
                    "address": address or None,
                    "housenumber": props.get("housenumber"),
                    "street": props.get("street"),
                    "label": props.get("label"),
                    "wemap_categories": tags,
                    "osm_id": props.get("source_id"),
                    "needs_review": needs_review,
                    "fetched_at": fetched_at,
                    "data_licence": "© WeMap · Data © OpenStreetMap contributors, ODbL 1.0",
                },
            },
        })
    return out, review, {"dropped": dict(dropped), "review_without_fnb_evidence": len(review)}


def summarize(features: list[dict[str, Any]]) -> dict[str, Any]:
    by_category = collections.Counter(f["properties"]["category"] for f in features)
    by_ward = collections.Counter(f["properties"]["admin_unit_name"] or "(chưa gắn)" for f in features)
    return {
        "total": len(features),
        "needs_review": sum(1 for f in features if f["properties"]["attributes"]["needs_review"]),
        "without_ward": sum(1 for f in features if not f["properties"]["admin_unit_id"]),
        "by_category": dict(by_category.most_common()),
        "top_wards": dict(by_ward.most_common(15)),
    }


def existing_wemap_rows(dsn: str) -> int:
    import psycopg

    with psycopg.connect(dsn) as conn, conn.cursor() as cur:
        cur.execute("select count(*) from public.pois where source = %s", (SOURCE,))
        row = cur.fetchone()
        return int(row[0]) if row else 0


def load_database(dsn: str, features: list[dict[str, Any]], *, prune: bool = False) -> int:
    import psycopg

    with psycopg.connect(dsn, autocommit=False) as conn, conn.cursor() as cur:
        cur.execute(
            "select column_name from information_schema.columns "
            "where table_schema = 'public' and table_name = 'pois' and column_name in ('sector', 'attributes')"
        )
        extra = {r[0] for r in cur.fetchall()}
        if extra != {"sector", "attributes"}:
            raise RuntimeError("Bảng pois chưa có cột sector/attributes: cần đẩy migration giai đoạn 2 lên trước.")
        sql = (
            "insert into public.pois (name, category, admin_unit_id, source, external_id, geom, sector, attributes) "
            "values (%s, %s, %s, %s, %s, extensions.st_setsrid(extensions.st_makepoint(%s, %s), 4326), %s, %s::jsonb) "
            "on conflict (source, external_id) do update set name = excluded.name, category = excluded.category, "
            "admin_unit_id = excluded.admin_unit_id, geom = excluded.geom, sector = excluded.sector, "
            "attributes = excluded.attributes, updated_at = now()"
        )
        unit_ids = sorted({f["properties"]["admin_unit_id"] for f in features if f["properties"].get("admin_unit_id")})
        cur.execute("select id::text from public.admin_units where id = any(%s::uuid[])", (unit_ids,))
        missing = set(unit_ids) - {r[0] for r in cur.fetchall()}
        if missing:
            raise RuntimeError(f"{len(missing)} admin_unit_id không có trong admin_units (ETL địa giới chưa nạp?).")
        rows = []
        for f in features:
            p = f["properties"]
            lon, lat = f["geometry"]["coordinates"]
            rows.append((p["name"], p["category"], p["admin_unit_id"], SOURCE, p["external_id"], lon, lat,
                         p["sector"], json.dumps(p["attributes"], ensure_ascii=False)))
        batch = 2000
        for start in range(0, len(rows), batch):
            cur.executemany(sql, rows[start:start + batch])
            conn.commit()
            print(f"  ... đã nạp {min(start + batch, len(rows))}/{len(rows)}", flush=True)
        if prune:
            # Remove WeMap F&B rows no longer in the output (e.g. after tightening the classification rules).
            keep = [p["properties"]["external_id"] for p in features]
            cur.execute(
                "delete from public.pois where source = %s and sector = %s and not (external_id = any(%s::text[]))",
                (SOURCE, SECTOR, keep),
            )
            print(f"  ... đã xoá {cur.rowcount} POI không còn trong file kết quả", flush=True)
            conn.commit()
        return len(rows)


def main() -> int:
    parser = argparse.ArgumentParser(description="Quét F&B Hà Nội từ WeMap (gọi API một lần) và nạp vào public.pois")
    parser.add_argument("--dsn", default=load_database_url(),
                        help="Chuỗi kết nối PostgreSQL (mặc định: DATABASE_URL hoặc python-services/.env)")
    parser.add_argument("--from-file", action="store_true", help="Dùng file GeoJSON đã quét, không gọi API")
    parser.add_argument("--load", action="store_true", help="Nạp kết quả vào public.pois (cần --dsn)")
    parser.add_argument("--refresh", action="store_true", help="Cho phép quét lại dù CSDL đã có POI từ WeMap")
    parser.add_argument("--prune", action="store_true",
                        help="Khi --load: xoá POI WeMap F&B trong CSDL không còn trong file kết quả")
    parser.add_argument("--offline", action="store_true", help="Chỉ dùng cache, cấm gọi mạng")
    parser.add_argument("--max-calls", type=int, default=3000, help="Số lượt gọi mạng tối đa trong lần chạy này")
    parser.add_argument("--size", type=int, default=MAX_NEARBY_SIZE,
                        help=f"Số kết quả mỗi lượt nearby (máy chủ giới hạn {MAX_NEARBY_SIZE})")
    parser.add_argument("--start-step", type=float, default=0.04, help="Cạnh ô lưới ban đầu (độ)")
    parser.add_argument("--min-step", type=float, default=0.0005, help="Cạnh ô nhỏ nhất (độ)")
    args = parser.parse_args()

    if not 1 <= args.size <= MAX_NEARBY_SIZE:
        # The server silently caps larger sizes at 40, which would make full cells look complete.
        print(f"LỖI: --size phải trong khoảng 1–{MAX_NEARBY_SIZE}.", file=sys.stderr)
        return 2
    if args.load and not args.dsn:
        print("LỖI: --load cần --dsn hoặc biến DATABASE_URL.", file=sys.stderr)
        return 2

    city_geom, wards = load_hanoi_units()
    print(f"Hà Nội: {len(wards)} phường/xã · khung {tuple(round(v, 3) for v in city_geom.bounds)}")

    if args.from_file:
        if not OUTPUT_GEOJSON.exists():
            print(f"LỖI: chưa có {OUTPUT_GEOJSON}. Chạy quét trước.", file=sys.stderr)
            return 2
        features = json.loads(OUTPUT_GEOJSON.read_text(encoding="utf-8"))["features"]
        print(f"Đọc {len(features)} điểm từ {OUTPUT_GEOJSON.name} (không gọi API).")
    else:
        if args.dsn and not args.refresh and not args.offline:
            count = existing_wemap_rows(args.dsn)
            if count:
                print(f"CSDL đã có {count} POI từ WeMap: bỏ qua bước gọi API. Dùng --refresh nếu thật sự muốn quét lại.")
                return 0
        client = WemapClient(load_token(), max_network_calls=args.max_calls, offline=args.offline)
        venues, scan_info = scan(client, city_geom, start_step=args.start_step, min_step=args.min_step, size=args.size)
        features, review, build_info = build_features(venues, city_geom, wards)
        OUTPUT_REVIEW.write_text(
            json.dumps({"type": "FeatureCollection", "features": review}, ensure_ascii=False), encoding="utf-8"
        )
        report = {
            "generated_at": dt.datetime.now().isoformat(timespec="seconds"),
            "network_calls": client.network_calls,
            "cache_hits": client.cache_hits,
            "raw_venues": len(venues),
            **scan_info,
            **build_info,
            **summarize(features),
        }
        OUTPUT_GEOJSON.write_text(
            json.dumps({"type": "FeatureCollection", "features": features}, ensure_ascii=False), encoding="utf-8"
        )
        OUTPUT_REPORT.write_text(json.dumps(report, ensure_ascii=False, indent=2), encoding="utf-8")
        print(json.dumps(report, ensure_ascii=False, indent=2))
        if scan_info["stopped_reason"]:
            print(f"\nDỪNG SỚM: {scan_info['stopped_reason']} Chạy lại để tiếp tục (các ô đã quét lấy từ cache).")
        print(f"\nĐã ghi {OUTPUT_GEOJSON} và {OUTPUT_REPORT}.")

    if args.load:
        loaded = load_database(args.dsn, features, prune=args.prune)
        print(f"Đã nạp/cập nhật {loaded} POI vào public.pois.")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
