"""Reproducible ETL for Vietnam administrative regions, historical/current boundaries, and 2025 lineage.

Datasets & licenses (all WGS84 / EPSG:4326, lon/lat order):
1. Post-2025 Vietnam (34 provinces + 3,321 wards/communes, effective 2025-07-01):
   - Source: thanglequoc/vietnamese-provinces-database (v5.2.0, MIT License)
   - Basis: Resolution 202/2025/QH15 & Decision 19/2025/QD-TTg
2. Pre-2025 Vietnam (63 provinces, period [2020-01-01, 2025-07-01)):
   - Source: geoBoundaries VNM ADM1 gbOpen (Public Domain)
   - Normalization: merges Con Dao island district polygon into Ba Ria - Vung Tau (code 77)
3. Administrative Lineage (63 -> 34 province mapping, effective 2025-07-01):
   - Source: National Assembly Resolution 202/2025/QH15
"""

from __future__ import annotations

import argparse
import json
import os
import sys
import urllib.request
import uuid
import zipfile
from dataclasses import dataclass
from pathlib import Path
from typing import Any

import numpy as np
import psycopg
import shapely
from pyproj import Geod
from shapely.geometry import GeometryCollection, MultiPolygon, Polygon, shape
from shapely.ops import unary_union
from shapely.validation import make_valid

NAMESPACE_UUID = uuid.UUID("7f3b58e6-8b73-4f6c-9d90-2b3b55a8f101")

POST2025_UNITS_URL = (
    "https://raw.githubusercontent.com/thanglequoc/vietnamese-provinces-database/"
    "master/json/simplified_json_generated_data_vn_units.json"
)
POST2025_GEOJSON_ZIP_URL = (
    "https://raw.githubusercontent.com/thanglequoc/vietnamese-provinces-database/"
    "master/json/vn_provinces_wards_geojson.zip"
)
PRE2025_GEOBOUNDARIES_URL = (
    "https://github.com/wmgeolab/geoBoundaries/raw/9469f09/"
    "releaseData/gbOpen/VNM/ADM1/geoBoundaries-VNM-ADM1_simplified.geojson"
)

SOURCE_REGIONS = "vietnamese-provinces-database v5.2.0 (MIT) · GSO Vietnam"
SOURCE_PRE2025 = "geoBoundaries VNM ADM1 gbOpen (Public Domain) · chuẩn mã GSO 63 tỉnh"
SOURCE_POST2025_PROVINCE = "vietnamese-provinces-database v5.2.0 (MIT) · NQ 202/2025/QH15 & QĐ 19/2025/QĐ-TTg"
SOURCE_POST2025_COMMUNE = "vietnamese-provinces-database v5.2.0 (MIT) · QĐ 19/2025/QĐ-TTg"
SOURCE_LINEAGE = "Nghị quyết 202/2025/QH15 (hiệu lực 2025-07-01)"

VALID_PRE2025 = "[2020-01-01,2025-07-01)"
VALID_POST2025 = "[2025-07-01,)"
VALID_REGION = "[2020-01-01,)"
EFFECTIVE_DATE = "2025-07-01"

REGIONS: list[tuple[str, str]] = [
    ("R01", "Đông Bắc Bộ"),
    ("R02", "Tây Bắc Bộ"),
    ("R03", "Đồng bằng sông Hồng"),
    ("R04", "Bắc Trung Bộ"),
    ("R05", "Duyên hải Nam Trung Bộ"),
    ("R06", "Tây Nguyên"),
    ("R07", "Đông Nam Bộ"),
    ("R08", "Đồng bằng sông Cửu Long"),
]

# Pre-2025 63 provinces: geoBoundaries shapeName -> (gso_code, full_vi_name, region_code, post2025_code, change_type)
PRE2025_MAP: dict[str, tuple[str, str, str, str, str]] = {
    "Hà Nội": ("01", "Thành phố Hà Nội", "R03", "01", "boundary_adjustment"),
    "Hà Giang": ("02", "Tỉnh Hà Giang", "R01", "08", "merged"),
    "Cao Bằng": ("04", "Tỉnh Cao Bằng", "R01", "04", "boundary_adjustment"),
    "Bắc Kạn": ("06", "Tỉnh Bắc Kạn", "R01", "19", "merged"),
    "Tuyên Quang": ("08", "Tỉnh Tuyên Quang", "R01", "08", "merged"),
    "Lào Cai": ("10", "Tỉnh Lào Cai", "R02", "15", "merged"),
    "Điện Biên": ("11", "Tỉnh Điện Biên", "R02", "11", "boundary_adjustment"),
    "Lai Châu": ("12", "Tỉnh Lai Châu", "R02", "12", "boundary_adjustment"),
    "Sơn La": ("14", "Tỉnh Sơn La", "R02", "14", "boundary_adjustment"),
    "Yên Bái": ("15", "Tỉnh Yên Bái", "R02", "15", "merged"),
    "Hòa Bình": ("17", "Tỉnh Hòa Bình", "R02", "25", "merged"),
    "Thái Nguyên": ("19", "Tỉnh Thái Nguyên", "R01", "19", "merged"),
    "Lạng Sơn": ("20", "Tỉnh Lạng Sơn", "R01", "20", "boundary_adjustment"),
    "Quảng Ninh": ("22", "Tỉnh Quảng Ninh", "R01", "22", "boundary_adjustment"),
    "Bắc Giang": ("24", "Tỉnh Bắc Giang", "R01", "24", "merged"),
    "Phú Thọ": ("25", "Tỉnh Phú Thọ", "R01", "25", "merged"),
    "Vĩnh Phúc": ("26", "Tỉnh Vĩnh Phúc", "R03", "25", "merged"),
    "Bắc Ninh": ("27", "Tỉnh Bắc Ninh", "R03", "24", "merged"),
    "Hải Dương": ("30", "Tỉnh Hải Dương", "R03", "31", "merged"),
    "Hải Phòng": ("31", "Thành phố Hải Phòng", "R03", "31", "merged"),
    "Hưng Yên": ("33", "Tỉnh Hưng Yên", "R03", "33", "merged"),
    "Thái Bình": ("34", "Tỉnh Thái Bình", "R03", "33", "merged"),
    "Hà Nam": ("35", "Tỉnh Hà Nam", "R03", "37", "merged"),
    "Nam Định": ("36", "Tỉnh Nam Định", "R03", "37", "merged"),
    "Ninh Bình": ("37", "Tỉnh Ninh Bình", "R03", "37", "merged"),
    "Thanh Hóa": ("38", "Tỉnh Thanh Hóa", "R04", "38", "boundary_adjustment"),
    "Nghệ An": ("40", "Tỉnh Nghệ An", "R04", "40", "boundary_adjustment"),
    "Hà Tĩnh": ("42", "Tỉnh Hà Tĩnh", "R04", "42", "boundary_adjustment"),
    "Quảng Bình": ("44", "Tỉnh Quảng Bình", "R04", "44", "merged"),
    "Quảng Trị": ("45", "Tỉnh Quảng Trị", "R04", "44", "merged"),
    "Thừa Thiên Huế": ("46", "Tỉnh Thừa Thiên Huế", "R04", "46", "reclassified"),
    "Đà Nẵng": ("48", "Thành phố Đà Nẵng", "R05", "48", "merged"),
    "Quảng Nam": ("49", "Tỉnh Quảng Nam", "R05", "48", "merged"),
    "Quảng Ngãi": ("51", "Tỉnh Quảng Ngãi", "R05", "51", "merged"),
    "Bình Định": ("52", "Tỉnh Bình Định", "R05", "52", "merged"),
    "Phú Yên": ("54", "Tỉnh Phú Yên", "R05", "66", "merged"),
    "Khánh Hòa": ("56", "Tỉnh Khánh Hòa", "R05", "56", "merged"),
    "Ninh Thuận": ("58", "Tỉnh Ninh Thuận", "R05", "56", "merged"),
    "Bình Thuận": ("60", "Tỉnh Bình Thuận", "R05", "68", "merged"),
    "Kon Tum": ("62", "Tỉnh Kon Tum", "R06", "51", "merged"),
    "Gia Lai": ("64", "Tỉnh Gia Lai", "R06", "52", "merged"),
    "Đắk Lắk": ("66", "Tỉnh Đắk Lắk", "R06", "66", "merged"),
    "Đắk Nông": ("67", "Tỉnh Đắk Nông", "R06", "68", "merged"),
    "Lâm Đồng": ("68", "Tỉnh Lâm Đồng", "R06", "68", "merged"),
    "Bình Phước": ("70", "Tỉnh Bình Phước", "R07", "75", "merged"),
    "Tây Ninh": ("72", "Tỉnh Tây Ninh", "R07", "80", "merged"),
    "Bình Dương": ("74", "Tỉnh Bình Dương", "R07", "79", "merged"),
    "Đồng Nai": ("75", "Tỉnh Đồng Nai", "R07", "75", "merged"),
    "Bà Rịa–Vũng Tàu": ("77", "Tỉnh Bà Rịa - Vũng Tàu", "R07", "79", "merged"),
    "Ho Chi Minh": ("79", "Thành phố Hồ Chí Minh", "R07", "79", "merged"),
    "Long An": ("80", "Tỉnh Long An", "R08", "80", "merged"),
    "Tiền Giang": ("82", "Tỉnh Tiền Giang", "R08", "82", "merged"),
    "Bến Tre": ("83", "Tỉnh Bến Tre", "R08", "86", "merged"),
    "Trà Vinh": ("84", "Tỉnh Trà Vinh", "R08", "86", "merged"),
    "Vĩnh Long": ("86", "Tỉnh Vĩnh Long", "R08", "86", "merged"),
    "Đồng Tháp": ("87", "Tỉnh Đồng Tháp", "R08", "82", "merged"),
    "An Giang": ("89", "Tỉnh An Giang", "R08", "91", "merged"),
    "Kiên Giang": ("91", "Tỉnh Kiên Giang", "R08", "91", "merged"),
    "Cần Thơ": ("92", "Thành phố Cần Thơ", "R08", "92", "merged"),
    "Hậu Giang": ("93", "Tỉnh Hậu Giang", "R08", "92", "merged"),
    "Sóc Trăng": ("94", "Tỉnh Sóc Trăng", "R08", "92", "merged"),
    "Bạc Liêu": ("95", "Tỉnh Bạc Liêu", "R08", "96", "merged"),
    "Cà Mau": ("96", "Tỉnh Cà Mau", "R08", "96", "merged"),
}

POST2025_REGION_MAP: dict[str, str] = {
    "01": "R03",
    "04": "R01",
    "08": "R01",
    "11": "R02",
    "12": "R02",
    "14": "R02",
    "15": "R02",
    "19": "R01",
    "20": "R01",
    "22": "R01",
    "24": "R03",
    "25": "R01",
    "31": "R03",
    "33": "R03",
    "37": "R03",
    "38": "R04",
    "40": "R04",
    "42": "R04",
    "44": "R04",
    "46": "R04",
    "48": "R05",
    "51": "R05",
    "52": "R06",
    "56": "R05",
    "66": "R06",
    "68": "R06",
    "75": "R07",
    "79": "R07",
    "80": "R07",
    "82": "R08",
    "86": "R08",
    "91": "R08",
    "92": "R08",
    "96": "R08",
}

GEOD = Geod(ellps="WGS84")


def stable_uuid(*parts: str) -> str:
    return str(uuid.uuid5(NAMESPACE_UUID, "::".join(parts)))


def download_cached(url: str, cache_path: Path) -> Path:
    if cache_path.exists() and cache_path.stat().st_size > 0:
        return cache_path
    cache_path.parent.mkdir(parents=True, exist_ok=True)
    tmp_path = cache_path.with_suffix(cache_path.suffix + ".part")
    print(f"Downloading {url} -> {cache_path.name} ...")
    req = urllib.request.Request(url, headers={"User-Agent": "webgis-vietnam-etl/1.0"})
    with urllib.request.urlopen(req, timeout=120) as resp, open(tmp_path, "wb") as out:
        while True:
            chunk = resp.read(1024 * 256)
            if not chunk:
                break
            out.write(chunk)
    tmp_path.replace(cache_path)
    return cache_path


def extract_multipolygon(geom: Any) -> MultiPolygon:
    if geom is None or geom.is_empty:
        raise ValueError("Empty geometry encountered")
    if not geom.is_valid:
        geom = make_valid(geom)
    polygons: list[Polygon] = []
    if isinstance(geom, Polygon):
        if not geom.is_empty:
            polygons.append(geom)
    elif isinstance(geom, MultiPolygon):
        polygons.extend(p for p in geom.geoms if not p.is_empty)
    elif isinstance(geom, GeometryCollection):
        for part in geom.geoms:
            if isinstance(part, Polygon) and not part.is_empty:
                polygons.append(part)
            elif isinstance(part, MultiPolygon):
                polygons.extend(p for p in part.geoms if not p.is_empty)
    if not polygons:
        raise ValueError(f"No polygonal geometry in {type(geom).__name__}")
    mp = MultiPolygon(polygons)
    if not mp.is_valid:
        mp = extract_multipolygon(make_valid(mp))
    minx, miny, maxx, maxy = mp.bounds
    if not (-180.0 <= minx <= maxx <= 180.0 and -90.0 <= miny <= maxy <= 90.0):
        raise ValueError(f"Geometry bounds outside WGS84: {mp.bounds}")
    return mp


def simplify_multipolygon(mp: MultiPolygon, tolerance: float) -> MultiPolygon:
    if tolerance <= 0:
        return mp
    simplified = mp.simplify(tolerance, preserve_topology=True)
    return extract_multipolygon(simplified)


def clean_and_simplify_coverage(
    geoms: list[MultiPolygon],
    *,
    tolerance: float,
    gap_width: float = 0.0002,
    snapping_distance: float = 1e-6,
    label: str = "coverage",
) -> list[MultiPolygon]:
    """Build a non-overlapping, edge-matched polygonal coverage and simplify shared arcs."""
    if not geoms:
        return []
    arr = np.array(geoms, dtype=object)
    cleaned = shapely.coverage_clean(arr, gap_width=gap_width, snapping_distance=snapping_distance)
    if any(g is None or g.is_empty for g in cleaned):
        raise RuntimeError(f"{label}: coverage_clean produced empty geometry")
    result = shapely.coverage_simplify(cleaned, tolerance=tolerance) if tolerance > 0 else cleaned
    if any(g is None or g.is_empty for g in result):
        raise RuntimeError(f"{label}: coverage_simplify produced empty geometry")
    if not shapely.coverage_is_valid(result):
        raise RuntimeError(f"{label}: simplified coverage failed topology validation")
    return [extract_multipolygon(g) for g in result]


def geodesic_area_km2(mp: MultiPolygon) -> float:
    area_m2, _ = GEOD.geometry_area_perimeter(mp)
    return abs(area_m2) / 1_000_000.0


@dataclass
class AdminUnitRow:
    id: str
    code: str
    name: str
    level: str
    parent_id: str | None
    region_id: str
    valid_during: str
    source: str
    geom: MultiPolygon


def load_pre2025_provinces(
    gb_path: Path, region_ids: dict[str, str], tolerance: float
) -> tuple[list[AdminUnitRow], dict[str, tuple[str, str, float]]]:
    data = json.loads(gb_path.read_text(encoding="utf-8"))
    by_name: dict[str, list[Any]] = {}
    for feat in data["features"]:
        raw_name = str(feat["properties"].get("shapeName", "")).strip()
        # Merge Con Dao island district into Ba Ria - Vung Tau (official pre-2025 province 77)
        target_name = "Bà Rịa–Vũng Tàu" if raw_name == "Côn Đảo" else raw_name
        by_name.setdefault(target_name, []).append(shape(feat["geometry"]))

    missing = set(PRE2025_MAP.keys()) - set(by_name.keys())
    extra = set(by_name.keys()) - set(PRE2025_MAP.keys())
    if missing or extra:
        raise RuntimeError(f"geoBoundaries mismatch: missing={missing}, extra={extra}")

    ordered_items = sorted(PRE2025_MAP.items(), key=lambda item: item[1][0])
    raw_geoms = [extract_multipolygon(unary_union(by_name[name_key])) for name_key, _ in ordered_items]
    cleaned_geoms = clean_and_simplify_coverage(
        raw_geoms,
        tolerance=tolerance,
        gap_width=0.0005,
        snapping_distance=1e-6,
        label="pre2025_provinces",
    )

    rows: list[AdminUnitRow] = []
    lineage_meta: dict[str, tuple[str, str, float]] = {}  # old_id -> (post2025_code, change_type, area_km2)
    for (name_key, (code, full_name, region_code, post_code, change_type)), mp in zip(
        ordered_items, cleaned_geoms, strict=True
    ):
        uid = stable_uuid("admin_unit", "province", code, VALID_PRE2025)
        rows.append(
            AdminUnitRow(
                id=uid,
                code=code,
                name=full_name,
                level="province",
                parent_id=None,
                region_id=region_ids[region_code],
                valid_during=VALID_PRE2025,
                source=SOURCE_PRE2025,
                geom=mp,
            )
        )
        lineage_meta[uid] = (post_code, change_type, geodesic_area_km2(mp))

    return rows, lineage_meta


def parse_geojson_feature_geom(payload: dict[str, Any]) -> tuple[dict[str, Any], MultiPolygon]:
    if payload.get("type") == "FeatureCollection":
        features = payload.get("features") or []
        if not features:
            raise ValueError("Empty FeatureCollection")
        geoms = [shape(f["geometry"]) for f in features if f.get("geometry")]
        props = features[0].get("properties") or {}
        return props, extract_multipolygon(unary_union(geoms))
    if payload.get("type") == "Feature":
        return payload.get("properties") or {}, extract_multipolygon(shape(payload["geometry"]))
    raise ValueError(f"Unsupported GeoJSON root type: {payload.get('type')}")


def load_post2025_units(
    units_json_path: Path,
    geojson_zip_path: Path,
    region_ids: dict[str, str],
    province_tolerance: float,
    commune_tolerance: float,
    include_communes: bool,
) -> tuple[list[AdminUnitRow], list[AdminUnitRow], dict[str, str]]:
    units_meta = json.loads(units_json_path.read_text(encoding="utf-8"))
    province_meta: dict[str, dict[str, Any]] = {}
    ward_meta: dict[str, dict[str, Any]] = {}
    for p in units_meta:
        p_code = str(p["Code"]).zfill(2)
        province_meta[p_code] = p
        for w in p.get("Wards", []):
            w_code = str(w["Code"]).zfill(5)
            ward_meta[w_code] = {**w, "ProvinceCode": p_code}

    province_records: list[tuple[str, str, str, str, MultiPolygon]] = []
    commune_records: list[tuple[str, str, str, str, str, str, MultiPolygon]] = []
    province_ids_by_code: dict[str, str] = {}
    seen_provinces: set[str] = set()
    seen_communes: set[str] = set()

    with zipfile.ZipFile(geojson_zip_path, "r") as zf:
        names = sorted(n for n in zf.namelist() if n.endswith(".geojson") and not n.startswith("__MACOSX"))
        province_files = [n for n in names if "/wards/" not in n]
        ward_files = [n for n in names if "/wards/" in n]

        for entry in province_files:
            payload = json.loads(zf.read(entry).decode("utf-8"))
            props, mp = parse_geojson_feature_geom(payload)
            code = str(props.get("code") or Path(entry).stem.split("_")[0]).zfill(2)
            if code in seen_provinces:
                continue
            seen_provinces.add(code)
            meta = province_meta.get(code, {})
            full_name = str(meta.get("FullName") or props.get("fullName") or props.get("name") or code).strip()
            region_code = POST2025_REGION_MAP.get(code, "R03")
            uid = stable_uuid("admin_unit", "province", code, VALID_POST2025)
            province_ids_by_code[code] = uid
            province_records.append((uid, code, full_name, region_code, mp))

        if include_communes:
            for entry in ward_files:
                payload = json.loads(zf.read(entry).decode("utf-8"))
                props, mp = parse_geojson_feature_geom(payload)
                code = str(props.get("code") or Path(entry).stem.split("_")[0]).zfill(5)
                if code in seen_communes:
                    continue
                seen_communes.add(code)
                meta = ward_meta.get(code, {})
                parent_code = str(
                    meta.get("ProvinceCode")
                    or props.get("provinceCode")
                    or Path(entry).parts[-3].split("_")[0]
                ).zfill(2)
                parent_id = province_ids_by_code.get(parent_code)
                if not parent_id:
                    raise RuntimeError(f"Ward {code} references unknown province code {parent_code}")
                full_name = str(meta.get("FullName") or props.get("fullName") or props.get("name") or code).strip()
                region_code = POST2025_REGION_MAP.get(parent_code, "R03")
                uid = stable_uuid("admin_unit", "commune", code, VALID_POST2025)
                commune_records.append((uid, code, full_name, parent_code, parent_id, region_code, mp))

    provinces: list[AdminUnitRow] = []
    communes: list[AdminUnitRow] = []

    if include_communes and commune_records:
        # Two-stage topological coverage cleaning:
        # 1) Clean & lightly simplify shared edges within each province to make nationwide snap-rounding fast.
        # 2) Clean & simplify across all 3,321 communes nationwide so inter-province borders are also edge-matched.
        by_province_idx: dict[str, list[int]] = {}
        for idx, rec in enumerate(commune_records):
            by_province_idx.setdefault(rec[3], []).append(idx)

        stage1_tolerance = min(commune_tolerance * 0.4, 0.00015) if commune_tolerance > 0 else 0.0
        stage1_geoms: list[MultiPolygon | None] = [None] * len(commune_records)
        for p_code, indices in sorted(by_province_idx.items()):
            cleaned_sub = clean_and_simplify_coverage(
                [commune_records[i][6] for i in indices],
                tolerance=stage1_tolerance,
                gap_width=0.0002,
                snapping_distance=1e-6,
                label=f"province_{p_code}_communes",
            )
            for i, geom in zip(indices, cleaned_sub, strict=True):
                stage1_geoms[i] = geom

        final_commune_geoms = clean_and_simplify_coverage(
            [g for g in stage1_geoms if g is not None],
            tolerance=commune_tolerance,
            gap_width=0.0002,
            snapping_distance=1e-6,
            label="nationwide_communes",
        )

        # Derive each province geometry directly from the topological union of its cleaned communes
        # so province borders align 100% vertex-for-vertex with commune borders.
        derived_province_geoms: dict[str, MultiPolygon] = {}
        for p_code, indices in sorted(by_province_idx.items()):
            derived_province_geoms[p_code] = extract_multipolygon(
                shapely.coverage_union_all([final_commune_geoms[i] for i in indices])
            )

        derived_list = [derived_province_geoms[rec[1]] for rec in province_records if rec[1] in derived_province_geoms]
        if len(derived_list) == len(province_records) and not shapely.coverage_is_valid(
            np.array(derived_list, dtype=object)
        ):
            raise RuntimeError("Derived post-2025 provinces failed coverage topology validation")

        for uid, code, full_name, region_code, fallback_mp in province_records:
            mp = derived_province_geoms.get(code) or simplify_multipolygon(fallback_mp, province_tolerance)
            provinces.append(
                AdminUnitRow(
                    id=uid,
                    code=code,
                    name=full_name,
                    level="province",
                    parent_id=None,
                    region_id=region_ids[region_code],
                    valid_during=VALID_POST2025,
                    source=SOURCE_POST2025_PROVINCE,
                    geom=mp,
                )
            )

        for (uid, code, full_name, _parent_code, parent_id, region_code, _raw_mp), mp in zip(
            commune_records, final_commune_geoms, strict=True
        ):
            communes.append(
                AdminUnitRow(
                    id=uid,
                    code=code,
                    name=full_name,
                    level="commune",
                    parent_id=parent_id,
                    region_id=region_ids[region_code],
                    valid_during=VALID_POST2025,
                    source=SOURCE_POST2025_COMMUNE,
                    geom=mp,
                )
            )
    else:
        cleaned_provinces = clean_and_simplify_coverage(
            [rec[4] for rec in province_records],
            tolerance=province_tolerance,
            gap_width=0.0005,
            snapping_distance=1e-6,
            label="post2025_provinces",
        )
        for (uid, code, full_name, region_code, _raw_mp), mp in zip(province_records, cleaned_provinces, strict=True):
            provinces.append(
                AdminUnitRow(
                    id=uid,
                    code=code,
                    name=full_name,
                    level="province",
                    parent_id=None,
                    region_id=region_ids[region_code],
                    valid_during=VALID_POST2025,
                    source=SOURCE_POST2025_PROVINCE,
                    geom=mp,
                )
            )

    return provinces, communes, province_ids_by_code


def build_lineage_rows(
    lineage_meta: dict[str, tuple[str, str, float]],
    post_province_ids: dict[str, str],
) -> list[tuple[str, str, str, str, float, str]]:
    total_area_by_target: dict[str, float] = {}
    for _, (post_code, _, area_km2) in lineage_meta.items():
        total_area_by_target[post_code] = total_area_by_target.get(post_code, 0.0) + area_km2

    rows: list[tuple[str, str, str, str, float, str]] = []
    for old_id, (post_code, change_type, area_km2) in lineage_meta.items():
        to_id = post_province_ids.get(post_code)
        if not to_id:
            raise RuntimeError(f"Lineage target province code {post_code} not found in post-2025 provinces")
        denom = total_area_by_target.get(post_code, 0.0)
        fraction = round(min(1.0, max(0.0, area_km2 / denom)), 4) if denom > 0 else 1.0
        rows.append((old_id, to_id, EFFECTIVE_DATE, change_type, fraction, SOURCE_LINEAGE))
    return rows


def build_region_geometries(
    region_ids: dict[str, str], post_provinces: list[AdminUnitRow]
) -> dict[str, MultiPolygon]:
    grouped: dict[str, list[MultiPolygon]] = {}
    id_to_code = {uid: code for code, uid in region_ids.items()}
    for row in post_provinces:
        rc = id_to_code[row.region_id]
        grouped.setdefault(rc, []).append(row.geom)
    return {
        rc: simplify_multipolygon(extract_multipolygon(shapely.coverage_union_all(geoms)), 0.002)
        for rc, geoms in grouped.items()
    }


def upsert_database(
    dsn: str,
    region_ids: dict[str, str],
    region_geoms: dict[str, MultiPolygon],
    all_units: list[AdminUnitRow],
    lineage_rows: list[tuple[str, str, str, str, float, str]],
) -> None:
    print(f"Connecting to Postgres and loading {len(all_units)} admin_units + {len(lineage_rows)} lineage rows...")
    with psycopg.connect(dsn, autocommit=False) as conn:
        with conn.cursor() as cur:
            for code, name in REGIONS:
                uid = region_ids[code]
                wkb = region_geoms[code].wkb if code in region_geoms else None
                cur.execute(
                    """
                    insert into public.admin_regions (id, code, name, valid_during, source, geom)
                    values (%s, %s, %s, %s::daterange, %s,
                            case when %s::bytea is null then null else extensions.st_setsrid(extensions.st_geomfromwkb(%s::bytea), 4326) end)
                    on conflict (code, valid_during) do update set
                      name = excluded.name,
                      source = excluded.source,
                      geom = excluded.geom
                    """,
                    (uid, code, name, VALID_REGION, SOURCE_REGIONS, wkb, wkb),
                )

            batch_size = 200
            for start in range(0, len(all_units), batch_size):
                batch = all_units[start : start + batch_size]
                cur.executemany(
                    """
                    insert into public.admin_units (id, code, name, level, parent_id, region_id, valid_during, source, geom)
                    values (%s, %s, %s, %s, %s, %s, %s::daterange, %s,
                            extensions.st_setsrid(extensions.st_geomfromwkb(%s::bytea), 4326))
                    on conflict (level, code, valid_during) do update set
                      name = excluded.name,
                      parent_id = excluded.parent_id,
                      region_id = excluded.region_id,
                      source = excluded.source,
                      geom = excluded.geom
                    """,
                    [
                        (
                            u.id,
                            u.code,
                            u.name,
                            u.level,
                            u.parent_id,
                            u.region_id,
                            u.valid_during,
                            u.source,
                            u.geom.wkb,
                        )
                        for u in batch
                    ],
                )
                print(f"  Upserted {min(start + batch_size, len(all_units))}/{len(all_units)} admin_units...")

            cur.executemany(
                """
                insert into public.admin_lineage (from_unit_id, to_unit_id, effective_on, change_type, area_fraction, source)
                values (%s, %s, %s::date, %s, %s, %s)
                on conflict (from_unit_id, to_unit_id, effective_on) do update set
                  change_type = excluded.change_type,
                  area_fraction = excluded.area_fraction,
                  source = excluded.source
                """,
                lineage_rows,
            )

            cur.execute(
                """
                select level, count(*), pg_size_pretty(pg_total_relation_size('public.admin_units'))
                from public.admin_units
                group by level
                order by level
                """
            )
            stats = cur.fetchall()
            cur.execute("select count(*) from public.admin_lineage")
            lineage_count = cur.fetchone()[0]
        conn.commit()

    print("Database load complete:")
    for level, count, total_size in stats:
        print(f"  - admin_units[{level}]: {count} rows (table+index total: {total_size})")
    print(f"  - admin_lineage: {lineage_count} rows")


def sql_str(value: str | None) -> str:
    if value is None:
        return "null"
    return "'" + value.replace("'", "''") + "'"


def write_sql_chunks(
    out_dir: Path,
    region_ids: dict[str, str],
    region_geoms: dict[str, MultiPolygon],
    all_units: list[AdminUnitRow],
    lineage_rows: list[tuple[str, str, str, str, float, str]],
    max_chunk_bytes: int = 900_000,
) -> list[Path]:
    out_dir.mkdir(parents=True, exist_ok=True)
    for old in out_dir.glob("chunk_*.sql"):
        old.unlink()

    files: list[Path] = []
    chunk_idx = 1
    buf: list[str] = ["begin;"]
    buf_bytes = len("begin;\n")

    def flush() -> None:
        nonlocal chunk_idx, buf, buf_bytes
        if len(buf) <= 1:
            return
        buf.append("commit;")
        target = out_dir / f"chunk_{chunk_idx:03d}.sql"
        target.write_text("\n".join(buf) + "\n", encoding="utf-8")
        files.append(target)
        chunk_idx += 1
        buf = ["begin;"]
        buf_bytes = len("begin;\n")

    def append_stmt(stmt: str) -> None:
        nonlocal buf_bytes
        stmt_bytes = len(stmt.encode("utf-8")) + 1
        if len(buf) > 1 and buf_bytes + stmt_bytes > max_chunk_bytes:
            flush()
        buf.append(stmt)
        buf_bytes += stmt_bytes

    for code, name in REGIONS:
        uid = region_ids[code]
        wkb_hex = region_geoms[code].wkb.hex() if code in region_geoms else None
        geom_sql = (
            f"extensions.st_setsrid(extensions.st_geomfromwkb(decode('{wkb_hex}', 'hex')), 4326)"
            if wkb_hex
            else "null"
        )
        append_stmt(
            f"insert into public.admin_regions (id, code, name, valid_during, source, geom) values "
            f"({sql_str(uid)}, {sql_str(code)}, {sql_str(name)}, {sql_str(VALID_REGION)}::daterange, "
            f"{sql_str(SOURCE_REGIONS)}, {geom_sql}) "
            f"on conflict (code, valid_during) do update set name = excluded.name, source = excluded.source, geom = excluded.geom;"
        )
    flush()

    for u in all_units:
        wkb_hex = u.geom.wkb.hex()
        geom_sql = f"extensions.st_setsrid(extensions.st_geomfromwkb(decode('{wkb_hex}', 'hex')), 4326)"
        append_stmt(
            f"insert into public.admin_units (id, code, name, level, parent_id, region_id, valid_during, source, geom) values "
            f"({sql_str(u.id)}, {sql_str(u.code)}, {sql_str(u.name)}, {sql_str(u.level)}, "
            f"{sql_str(u.parent_id)}, {sql_str(u.region_id)}, {sql_str(u.valid_during)}::daterange, "
            f"{sql_str(u.source)}, {geom_sql}) "
            f"on conflict (level, code, valid_during) do update set "
            f"name = excluded.name, parent_id = excluded.parent_id, region_id = excluded.region_id, "
            f"source = excluded.source, geom = excluded.geom;"
        )
    flush()

    for from_id, to_id, effective_on, change_type, fraction, source in lineage_rows:
        append_stmt(
            f"insert into public.admin_lineage (from_unit_id, to_unit_id, effective_on, change_type, area_fraction, source) values "
            f"({sql_str(from_id)}, {sql_str(to_id)}, {sql_str(effective_on)}::date, {sql_str(change_type)}, {fraction}, {sql_str(source)}) "
            f"on conflict (from_unit_id, to_unit_id, effective_on) do update set "
            f"change_type = excluded.change_type, area_fraction = excluded.area_fraction, source = excluded.source;"
        )
    flush()

    print(f"Wrote {len(files)} SQL chunk files into {out_dir}")
    return files


def main() -> int:
    parser = argparse.ArgumentParser(description="ETL Vietnam administrative boundaries into PostGIS/Supabase")
    parser.add_argument(
        "--dsn",
        default=os.environ.get("DATABASE_URL"),
        help="PostgreSQL connection string (or set DATABASE_URL env var)",
    )
    parser.add_argument(
        "--out-sql-dir",
        type=Path,
        default=None,
        help="Export chunked idempotent SQL files (usable with `supabase db query --remote --file`)",
    )
    parser.add_argument(
        "--cache-dir",
        type=Path,
        default=Path(__file__).resolve().parents[1] / ".cache" / "admin_boundaries",
        help="Directory for caching downloaded source datasets",
    )
    parser.add_argument("--province-tolerance", type=float, default=0.0008, help="Simplify tolerance (deg) for provinces")
    parser.add_argument("--commune-tolerance", type=float, default=0.0004, help="Simplify tolerance (deg) for communes")
    parser.add_argument("--skip-communes", action="store_true", help="Load provinces and regions only")
    parser.add_argument("--dry-run", action="store_true", help="Validate datasets without writing to DB")
    args = parser.parse_args()

    units_json = download_cached(POST2025_UNITS_URL, args.cache_dir / "vn_units_post2025.json")
    geojson_zip = download_cached(POST2025_GEOJSON_ZIP_URL, args.cache_dir / "vn_provinces_wards_geojson.zip")
    gb_geojson = download_cached(PRE2025_GEOBOUNDARIES_URL, args.cache_dir / "geoboundaries_vnm_adm1.geojson")

    region_ids = {code: stable_uuid("admin_region", code, VALID_REGION) for code, _ in REGIONS}

    print("Validating & simplifying pre-2025 63 provinces (geoBoundaries Public Domain)...")
    pre_provinces, lineage_meta = load_pre2025_provinces(gb_geojson, region_ids, args.province_tolerance)

    print("Validating & simplifying post-2025 34 provinces + communes (vietnamese-provinces-database MIT)...")
    post_provinces, post_communes, post_province_ids = load_post2025_units(
        units_json,
        geojson_zip,
        region_ids,
        args.province_tolerance,
        args.commune_tolerance,
        include_communes=not args.skip_communes,
    )

    lineage_rows = build_lineage_rows(lineage_meta, post_province_ids)
    region_geoms = build_region_geometries(region_ids, post_provinces)

    # Order matters: insert provinces before communes so parent_id FK exists.
    all_units = pre_provinces + post_provinces + post_communes
    print(
        f"Prepared & validated: {len(REGIONS)} regions, {len(pre_provinces)} pre-2025 provinces, "
        f"{len(post_provinces)} post-2025 provinces, {len(post_communes)} post-2025 communes, "
        f"{len(lineage_rows)} lineage mappings."
    )

    if args.out_sql_dir:
        write_sql_chunks(args.out_sql_dir, region_ids, region_geoms, all_units, lineage_rows)
        return 0

    if args.dry_run:
        print("Dry-run succeeded. No database changes applied.")
        return 0

    if not args.dsn:
        print("ERROR: Provide --dsn, --out-sql-dir, or --dry-run.", file=sys.stderr)
        return 2

    upsert_database(args.dsn, region_ids, region_geoms, all_units, lineage_rows)
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
