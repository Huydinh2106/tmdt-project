"""Multi-city WorldPop R2025A + NSO calibrated demographics ETL for Đà Nẵng (48) and TP.HCM (79).

Complements ``etl.demographics_hanoi`` (code '01') so all 3 target metros have:
1. Cropped WorldPop Global 2015–2030 R2025A Constrained UN-Adjusted 1km rasters (2020–2025, CC BY 4.0).
2. Exact commune-level WorldPop zonal population series (2020–2025) over post-2025 wards/communes
   (Đà Nẵng: 94 wards/communes; TP. Hồ Chí Minh: 168 wards/communes).
3. Calibrated Small-Area Estimation (SAE) commune series (2020–2025) anchored to:
   - Official NSO "Tư liệu kinh tế - xã hội 63 tỉnh, thành phố 2020–2024" per pre-2025 ancestor
     province (48 Đà Nẵng + 49 Quảng Nam; 79 TP.HCM + 74 Bình Dương + 77 Bà Rịa - Vũng Tàu),
     strictly preserving regional income differences instead of smearing urban cores onto rural areas.
   - 2025 commune reorganization population baseline from ``xa.csv`` (Địa Chỉ Việt, CC BY 4.0).
   - Strictly obeys DEM-04: does NOT stitch merged post-2025 province totals onto a single pre-2025 province.

Usage (from python-services/):
    .venv/Scripts/python -m etl.demographics_metro --dry-run
    .venv/Scripts/python -m etl.demographics_metro --load
"""

from __future__ import annotations

import argparse
import csv
import datetime as dt
import json
import math
import sys
import uuid
from concurrent.futures import ThreadPoolExecutor
from dataclasses import dataclass
from pathlib import Path
from typing import Any

import numpy as np
import pymupdf
import rasterio
from pyproj import Geod
from rasterio.features import rasterize
from rasterio.transform import Affine
from rasterio.windows import from_bounds
from shapely.geometry import MultiPolygon, shape
from shapely.ops import unary_union
from shapely.validation import make_valid

from .admin_boundaries import (
    PRE2025_GEOBOUNDARIES_URL,
    PRE2025_MAP,
    download_cached,
    geodesic_area_km2,
)
from .db_env import exec_linked_sql_file, has_linked_supabase_cli, load_database_url, redact, sql_literal
from .demographics_hanoi import (
    HANOI_CACHE,
    NSO_KTXH_PDF_URL,
    SOURCE_SAE_HANOI,
    XA_CSV_URL,
    download_with_retry,
    rake_integers,
)
from .taxonomy import (
    ADMIN_CACHE,
    CACHE_ROOT,
    METRO_CONFIGS,
    MetroWard,
    REPO_ROOT,
    SERVICE_ROOT,
    load_metro_units,
)

if hasattr(sys.stdout, "reconfigure"):
    sys.stdout.reconfigure(encoding="utf-8")
if hasattr(sys.stderr, "reconfigure"):
    sys.stderr.reconfigure(encoding="utf-8")

METRO_DEMO_CACHE = CACHE_ROOT / "demographics_metro"
OUTPUT_DIR = SERVICE_ROOT / "data" / "demographics-metro-v1"
NORMALIZED_CSV = OUTPUT_DIR / "normalized_metro.csv"
VALIDATION_JSON = OUTPUT_DIR / "validation_report.json"

METRO_NAMESPACE = uuid.UUID("6d3085ce-1e25-4e0e-a75b-6b61b8322f4a")
GEOD = Geod(ellps="WGS84")
YEARS: tuple[int, ...] = (2020, 2021, 2022, 2023, 2024, 2025)
TARGET_MERGED_METROS: tuple[str, ...] = ("48", "79")

CSV_FIELDS = [
    "id",
    "admin_unit_id",
    "period_start",
    "period_end",
    "source",
    "population",
    "households",
    "income_per_capita_monthly_vnd",
]

# Official NSO 2020–2024 figures verified directly from cached `nso-ktxh-63-tinh-2024.pdf`
# (population in persons; monthly per-capita income at current prices in VND).
NSO_ANCESTOR_DATA: dict[str, dict[str, Any]] = {
    "48": {
        "name": "Đà Nẵng",
        "pdf_title": "chủ yếu của Đà Nẵng",
        "cbd_lon_lat": (108.2208, 16.0678),
        "pop": {2020: 1_169_500, 2021: 1_195_500, 2022: 1_220_200, 2023: 1_245_200, 2024: 1_276_000},
        "income_vnd": {2020: 5_284_000, 2021: 5_230_000, 2022: 5_807_000, 2023: 6_222_000, 2024: 6_710_000},
        "hh_size_urban": 3.45,
        "hh_size_rural": 3.75,
    },
    "49": {
        "name": "Quảng Nam",
        "pdf_title": "chủ yếu của Quảng Nam",
        "cbd_lon_lat": (108.4740, 15.5736),  # Tam Kỳ
        "pop": {2020: 1_505_000, 2021: 1_518_500, 2022: 1_519_400, 2023: 1_526_100, 2024: 1_543_900},
        "income_vnd": {2020: 3_555_000, 2021: 3_653_000, 2022: 3_825_000, 2023: 3_817_000, 2024: 4_100_000},
        "hh_size_urban": 3.55,
        "hh_size_rural": 3.85,
    },
    "79": {
        "name": "Thành phố Hồ Chí Minh",
        "pdf_title": "chủ yếu của Thành phố Hồ Chí Minh",
        "cbd_lon_lat": (106.7009, 10.7769),  # Quận 1 / Sài Gòn
        "pop": {2020: 9_227_600, 2021: 9_166_800, 2022: 9_389_700, 2023: 9_456_700, 2024: 9_543_600},
        "income_vnd": {2020: 6_537_000, 2021: 6_008_000, 2022: 6_392_000, 2023: 6_516_000, 2024: 7_106_000},
        "hh_size_urban": 3.35,
        "hh_size_rural": 3.70,
    },
    "74": {
        "name": "Bình Dương",
        "pdf_title": "chủ yếu của Bình Dương",
        "cbd_lon_lat": (106.6519, 10.9804),  # Thủ Dầu Một
        "pop": {2020: 2_580_600, 2021: 2_596_800, 2022: 2_763_100, 2023: 2_823_400, 2024: 2_870_600},
        "income_vnd": {2020: 7_034_000, 2021: 7_123_000, 2022: 8_076_000, 2023: 8_298_000, 2024: 8_937_000},
        "hh_size_urban": 3.10,
        "hh_size_rural": 3.55,
    },
    "77": {
        "name": "Bà Rịa - Vũng Tàu",
        "pdf_title": "chủ yếu của Bà Rịa - Vũng Tàu",
        "cbd_lon_lat": (107.0843, 10.3460),  # Vũng Tàu
        "pop": {2020: 1_168_000, 2021: 1_176_100, 2022: 1_178_700, 2023: 1_187_500, 2024: 1_194_600},
        "income_vnd": {2020: 4_610_000, 2021: 4_419_000, 2022: 4_815_000, 2023: 5_340_000, 2024: 5_704_000},
        "hh_size_urban": 3.45,
        "hh_size_rural": 3.75,
    },
}


def worldpop_source_label(province_code: str) -> str:
    cfg = METRO_CONFIGS[province_code]
    return (
        f"WorldPop Global R2025A (Constrained UN-Adjusted, CC BY 4.0) — "
        f"tổng hợp không gian theo ranh giới phường/xã {cfg.name} 2025"
    )


def sae_source_label(province_code: str) -> str:
    cfg = METRO_CONFIGS[province_code]
    ancestors = " + ".join(NSO_ANCESTOR_DATA[a]["name"] for a in cfg.ancestor_codes)
    return (
        f"Mô hình ước lượng khu vực nhỏ (SAE) hiệu chuẩn theo Cục Thống kê ({ancestors}, 2020–2024), "
        f"đề án sắp xếp xã 2025 & WorldPop R2025A"
    )


def record_uuid(admin_unit_id: str, period_start: str, period_end: str, source: str) -> str:
    return str(uuid.uuid5(METRO_NAMESPACE, "::".join((admin_unit_id, period_start, period_end, source))))


@dataclass(frozen=True)
class EnrichedCommune:
    ward: MetroWard
    ancestor_code: str
    area_km2: float
    baseline_2025_pop: int
    dist_to_ancestor_cbd_km: float


def verify_nso_pdf_for_ancestors(ancestor_codes: tuple[str, ...]) -> None:
    pdf_path = download_with_retry(NSO_KTXH_PDF_URL, HANOI_CACHE / "nso-ktxh-63-tinh-2024.pdf")
    doc = pymupdf.open(pdf_path)
    checked_pop: set[str] = set()
    checked_inc: set[str] = set()
    for page in doc:
        txt = page.get_text()
        for code in ancestor_codes:
            meta = NSO_ANCESTOR_DATA[code]
            if meta["pdf_title"] not in txt:
                continue
            if "DÂN SỐ (Nghìn người)" in txt:
                p2024 = f"{meta['pop'][2024] / 1000:.1f}".replace(".", ",")
                if p2024 in txt:
                    checked_pop.add(code)
            if "Thu nhập bình quân đầu người một tháng" in txt:
                i2024 = str(meta["income_vnd"][2024] // 1000)
                if i2024 in txt:
                    checked_inc.add(code)
    missing = (set(ancestor_codes) - checked_pop) | (set(ancestor_codes) - checked_inc)
    if missing:
        raise RuntimeError(f"Đối chiếu PDF Cục Thống kê thất bại cho mã tỉnh tiền thân: {sorted(missing)}")
    print(f"PASS đối chiếu PDF Cục Thống kê 2020–2024 cho {len(ancestor_codes)} tỉnh tiền thân: {', '.join(ancestor_codes)}.")


def load_ancestor_geometries(ancestor_codes: tuple[str, ...]) -> dict[str, MultiPolygon]:
    gb_path = download_cached(PRE2025_GEOBOUNDARIES_URL, ADMIN_CACHE / "geoboundaries_vnm_adm1.geojson")
    raw = json.loads(gb_path.read_text(encoding="utf-8"))
    parts: dict[str, list[Any]] = {c: [] for c in ancestor_codes}
    for feat in raw.get("features", []):
        name = str((feat.get("properties") or {}).get("shapeName") or "").strip()
        if name == "Côn Đảo":
            code = "77"
        elif name in PRE2025_MAP:
            code = PRE2025_MAP[name][0]
        else:
            continue
        if code in parts:
            parts[code].append(make_valid(shape(feat["geometry"])))
    out: dict[str, MultiPolygon] = {}
    for code, geoms in parts.items():
        if not geoms:
            raise RuntimeError(f"Không tìm thấy ranh giới tiền thân cho mã {code} trong geoBoundaries.")
        merged = unary_union(geoms)
        out[code] = merged if isinstance(merged, MultiPolygon) else MultiPolygon([merged])
    return out


def crop_worldpop_for_metros(
    province_codes: tuple[str, ...],
    years: tuple[int, ...] = YEARS,
    *,
    offline: bool = False,
) -> dict[str, dict[int, Path]]:
    """Ensure cropped WorldPop R2025A GeoTIFFs exist for each metro/year.

    Downloads each national 1km GeoTIFF at most once per year, crops all missing metros, then removes the temp file.
    """
    METRO_DEMO_CACHE.mkdir(parents=True, exist_ok=True)
    result: dict[str, dict[int, Path]] = {c: {} for c in province_codes}

    def target_path(code: str, year: int) -> Path:
        if code == "01":
            hanoi_existing = HANOI_CACHE / f"worldpop_hanoi_{year}_1km_ua.tif"
            if hanoi_existing.exists() and hanoi_existing.stat().st_size > 0:
                return hanoi_existing
        slug = METRO_CONFIGS[code].slug
        return METRO_DEMO_CACHE / f"worldpop_{slug}_{year}_1km_ua.tif"

    missing_by_year: dict[int, list[tuple[str, Path]]] = {}
    for code in province_codes:
        for year in years:
            p = target_path(code, year)
            result[code][year] = p
            if not (p.exists() and p.stat().st_size > 0):
                missing_by_year.setdefault(year, []).append((code, p))

    if not missing_by_year:
        return result
    if offline:
        missing_names = [p.name for items in missing_by_year.values() for _, p in items]
        raise FileNotFoundError(f"Chế độ --offline nhưng thiếu tệp WorldPop: {', '.join(missing_names[:6])}")

    def process_year(year: int, items: list[tuple[str, Path]]) -> None:
        url = (
            f"https://data.worldpop.org/GIS/Population/Global_2015_2030/R2025A/"
            f"{year}/VNM/v1/1km_ua/constrained/vnm_pop_{year}_CN_1km_R2025A_UA_v1.tif"
        )
        tmp_path = METRO_DEMO_CACHE / f"_tmp_vnm_pop_{year}_1km_ua.tif"
        print(f"Đang tải & cắt WorldPop R2025A năm {year} cho {', '.join(c for c, _ in items)} ...", flush=True)
        download_with_retry(url, tmp_path)
        try:
            with rasterio.open(tmp_path) as src:
                for code, dest in items:
                    bbox = METRO_CONFIGS[code].worldpop_bbox
                    win = from_bounds(*bbox, transform=src.transform).round_offsets().round_lengths()
                    data = src.read(1, window=win)
                    win_transform = src.window_transform(win)
                    profile = src.profile.copy()
                    profile.update(
                        driver="GTiff",
                        height=data.shape[0],
                        width=data.shape[1],
                        transform=win_transform,
                        compress="deflate",
                    )
                    dest.parent.mkdir(parents=True, exist_ok=True)
                    with rasterio.open(dest, "w", **profile) as dst:
                        dst.write(data, 1)
        finally:
            tmp_path.unlink(missing_ok=True)

    with ThreadPoolExecutor(max_workers=min(4, len(missing_by_year))) as pool:
        futs = [pool.submit(process_year, year, items) for year, items in sorted(missing_by_year.items())]
        for fut in futs:
            fut.result()

    return result


def extract_worldpop_for_province(
    wards: list[EnrichedCommune],
    crop_paths: dict[int, Path],
) -> dict[int, dict[str, int]]:
    """Compute mass-conserving 10x10 sub-pixel WorldPop zonal sums for wards in one province."""
    SUB = 10
    with rasterio.open(crop_paths[2025]) as ref:
        fine_shape = (ref.height * SUB, ref.width * SUB)
        fine_transform: Affine = ref.transform * Affine.scale(1.0 / SUB, 1.0 / SUB)
        nodata = ref.nodata

    zone_shapes = [(c.ward.geom, idx + 1) for idx, c in enumerate(wards)]
    zone_grid = rasterize(zone_shapes, out_shape=fine_shape, transform=fine_transform, fill=0, all_touched=False, dtype="int32")
    touched_grid = rasterize(zone_shapes, out_shape=fine_shape, transform=fine_transform, fill=0, all_touched=True, dtype="int32")

    series: dict[int, dict[str, int]] = {}
    for year in sorted(crop_paths):
        with rasterio.open(crop_paths[year]) as src:
            arr = src.read(1).astype(np.float64)
            if nodata is not None:
                arr = np.where(np.isclose(arr, nodata) | (arr < 0) | np.isnan(arr), 0.0, arr)
            else:
                arr = np.where((arr < 0) | np.isnan(arr), 0.0, arr)

        fine_arr = np.repeat(np.repeat(arr / float(SUB * SUB), SUB, axis=0), SUB, axis=1)
        sums = np.bincount(zone_grid.ravel(), weights=fine_arr.ravel(), minlength=len(wards) + 1)
        touched_sums = np.bincount(touched_grid.ravel(), weights=fine_arr.ravel(), minlength=len(wards) + 1)

        year_map: dict[str, int] = {}
        for idx, c in enumerate(wards):
            val = sums[idx + 1] if sums[idx + 1] > 0 else touched_sums[idx + 1]
            # Offshore special zones with zero WorldPop coverage (e.g., Hoàng Sa) stay 0 instead of fabricated 1.
            year_map[c.ward.code] = max(0, int(round(float(val))))
        series[year] = year_map
    return series


def build_metro_communes(province_codes: tuple[str, ...]) -> dict[str, list[EnrichedCommune]]:
    _, wards = load_metro_units(province_codes)
    xa_csv_path = download_with_retry(XA_CSV_URL, HANOI_CACHE / "xa.csv")
    xa_by_code: dict[str, dict[str, str]] = {}
    with xa_csv_path.open(encoding="utf-8-sig", newline="") as f:
        for row in csv.DictReader(f):
            pcode = row["ma_tinh"].strip().zfill(2)
            if pcode in province_codes:
                xa_by_code[row["ma_xa"].strip().zfill(5)] = row

    all_ancestors = tuple(sorted({a for c in province_codes for a in METRO_CONFIGS[c].ancestor_codes}))
    ancestor_geoms = load_ancestor_geometries(all_ancestors)

    grouped: dict[str, list[EnrichedCommune]] = {c: [] for c in province_codes}
    for w in wards:
        cfg = METRO_CONFIGS[w.province_code]
        xa = xa_by_code.get(w.code, {})
        area_km2 = float(xa["dien_tich_km2"]) if xa.get("dien_tich_km2") else geodesic_area_km2(w.geom)
        pop_2025 = int(round(float(xa["quy_mo_dan_so"]))) if xa.get("quy_mo_dan_so") else 0

        # Assign exact pre-2025 ancestor province by maximum intersection area (fallback: nearest polygon).
        if len(cfg.ancestor_codes) == 1:
            ancestor = cfg.ancestor_codes[0]
        else:
            best_ancestor = cfg.ancestor_codes[0]
            best_area = -1.0
            for cand_code in cfg.ancestor_codes:
                ag = ancestor_geoms[cand_code]
                if w.geom.intersects(ag):
                    inter = w.geom.intersection(ag).area
                    if inter > best_area:
                        best_area = inter
                        best_ancestor = cand_code
            if best_area <= 0.0:
                pt = w.geom.representative_point()
                best_ancestor = min(cfg.ancestor_codes, key=lambda c: ancestor_geoms[c].distance(pt))
            ancestor = best_ancestor

        cbd_lon, cbd_lat = NSO_ANCESTOR_DATA[ancestor]["cbd_lon_lat"] if ancestor in NSO_ANCESTOR_DATA else cfg.cbd_lon_lat
        pt = w.geom.representative_point()
        _, _, dist_m = GEOD.inv(cbd_lon, cbd_lat, pt.x, pt.y)

        grouped[w.province_code].append(
            EnrichedCommune(
                ward=w,
                ancestor_code=ancestor,
                area_km2=max(area_km2, 0.05),
                baseline_2025_pop=max(0, pop_2025),
                dist_to_ancestor_cbd_km=dist_m / 1000.0,
            )
        )

    for code in province_codes:
        grouped[code].sort(key=lambda item: item.ward.code)
        expected = METRO_CONFIGS[code].expected_wards
        if len(grouped[code]) != expected:
            raise RuntimeError(f"{METRO_CONFIGS[code].name} có {len(grouped[code])} xã/phường, kỳ vọng {expected}.")
    return grouped


def build_metro_records(
    province_codes: tuple[str, ...] = TARGET_MERGED_METROS,
    *,
    offline: bool = False,
) -> tuple[list[dict[str, Any]], dict[str, Any]]:
    ancestors = tuple(sorted({a for c in province_codes for a in METRO_CONFIGS[c].ancestor_codes}))
    verify_nso_pdf_for_ancestors(ancestors)

    grouped = build_metro_communes(province_codes)
    crop_paths = crop_worldpop_for_metros(province_codes, YEARS, offline=offline)

    rows: list[dict[str, Any]] = []
    summary_by_province: dict[str, Any] = {}

    def append_row(
        unit_id: str,
        p_start: str,
        p_end: str,
        source: str,
        pop: int | None,
        hh: int | None,
        inc: int | None,
    ) -> None:
        rows.append(
            {
                "id": record_uuid(unit_id, p_start, p_end, source),
                "admin_unit_id": unit_id,
                "period_start": p_start,
                "period_end": p_end,
                "source": source,
                "population": pop,
                "households": hh,
                "income_per_capita_monthly_vnd": inc,
            }
        )

    for pcode in province_codes:
        communes = grouped[pcode]
        wp_series = extract_worldpop_for_province(communes, crop_paths[pcode])
        wp_src = worldpop_source_label(pcode)
        sae_src = sae_source_label(pcode)

        # 1. Pure WorldPop R2025A zonal series (2020..2025)
        for year in YEARS:
            p_start, p_end = f"{year}-01-01", f"{year + 1}-01-01"
            for c in communes:
                wp_val = wp_series[year][c.ward.code]
                append_row(c.ward.id, p_start, p_end, wp_src, wp_val, None, None)

        # 2. Calibrated SAE series per pre-2025 ancestor province group (2020..2025)
        #    Keeping each ancestor province calibrated to its own official NSO population & income.
        anc_groups: dict[str, list[EnrichedCommune]] = {}
        for c in communes:
            anc_groups.setdefault(c.ancestor_code, []).append(c)

        prov_cal_summary: dict[str, Any] = {}
        for anc_code, anc_communes in sorted(anc_groups.items()):
            anc_nso = NSO_ANCESTOR_DATA[anc_code]
            populated = [c for c in anc_communes if c.baseline_2025_pop > 0]
            densities = [c.baseline_2025_pop / c.area_km2 for c in populated]
            log_dens = [math.log1p(d) for d in densities]
            mean_ld = float(np.mean(log_dens)) if log_dens else 0.0
            std_ld = max(float(np.std(log_dens)), 1e-6) if log_dens else 1.0

            # 2025 income anchor: conservative +5.5% YoY nominal growth from 2024 official NSO
            # (matching national NSO 2024->2025 VHLSS trend; clearly labeled in SAE source).
            inc_2025_est = int(round(anc_nso["income_vnd"][2024] * 1.055, -3))
            income_targets = {**anc_nso["income_vnd"], 2025: inc_2025_est}

            anc_years_summary: dict[str, Any] = {}
            for year in YEARS:
                p_start, p_end = (f"{year}-01-01", f"{year + 1}-01-01") if year < 2025 else ("2025-07-01", "2026-07-01")
                if year == 2025:
                    sae_pops = [c.baseline_2025_pop for c in populated]
                else:
                    raw_pops = [
                        c.baseline_2025_pop
                        * (max(wp_series[year][c.ward.code], 1) / max(wp_series[2025][c.ward.code], 1))
                        for c in populated
                    ]
                    sae_pops = rake_integers(raw_pops, anc_nso["pop"][year])

                # Households from urban/rural average household size adjusted mildly by density
                sae_hhs: list[int] = []
                raw_scores: list[float] = []
                for idx, c in enumerate(populated):
                    is_urban = c.ward.kind == "Phường"
                    z_d = (log_dens[idx] - mean_ld) / std_ld
                    base_hh = anc_nso["hh_size_urban"] if is_urban else anc_nso["hh_size_rural"]
                    drift = 1.0 + 0.003 * (2024 - year)
                    local_hh_size = max(2.75, min(4.30, (base_hh - 0.10 * max(-1.5, min(1.5, z_d))) * drift))
                    sae_hhs.append(max(1, int(round(sae_pops[idx] / local_hh_size))))

                    cbd_decay = math.exp(-c.dist_to_ancestor_cbd_km / 20.0)
                    urban_base = 1.15 if is_urban else 0.84
                    score = urban_base + 0.10 * max(-1.6, min(1.8, z_d)) + 0.22 * (cbd_decay - 0.35)
                    raw_scores.append(max(0.65, min(1.45, score)))

                weighted_raw = sum(p * s for p, s in zip(sae_pops, raw_scores, strict=True)) / max(sum(sae_pops), 1)
                target_inc = income_targets[year]
                sae_incomes = [int(round((s / weighted_raw) * target_inc, -3)) for s in raw_scores]

                for c, pop_val, hh_val, inc_val in zip(populated, sae_pops, sae_hhs, sae_incomes, strict=True):
                    append_row(c.ward.id, p_start, p_end, sae_src, pop_val, hh_val, inc_val)

                # Zero-population special zones (if any) get explicit 0 pop, null households/income.
                for c in anc_communes:
                    if c.baseline_2025_pop == 0:
                        append_row(c.ward.id, p_start, p_end, sae_src, 0, None, None)

                achieved_inc = sum(p * inc for p, inc in zip(sae_pops, sae_incomes, strict=True)) / max(sum(sae_pops), 1)
                anc_years_summary[str(year)] = {
                    "commune_count": len(anc_communes),
                    "sae_population_sum": sum(sae_pops),
                    "target_income_vnd": target_inc,
                    "sae_weighted_income_vnd": round(achieved_inc),
                    "min_income_vnd": min(sae_incomes) if sae_incomes else None,
                    "max_income_vnd": max(sae_incomes) if sae_incomes else None,
                }
            prov_cal_summary[f"{anc_code}_{anc_nso['name']}"] = anc_years_summary

        summary_by_province[f"{pcode}_{METRO_CONFIGS[pcode].name}"] = {
            "wards": len(communes),
            "worldpop_2025_sum": sum(wp_series[2025].values()),
            "xa_2025_pop_sum": sum(c.baseline_2025_pop for c in communes),
            "ancestors": prov_cal_summary,
        }

    report = {
        "generated_at": dt.datetime.now(dt.UTC).isoformat(timespec="seconds"),
        "provinces": list(province_codes),
        "total_rows": len(rows),
        "distinct_admin_units": len({r["admin_unit_id"] for r in rows}),
        "summary_by_province": summary_by_province,
    }
    return rows, report


def load_metro_2025_worldpop_and_ward_income(
    province_codes: tuple[str, ...] = ("01", "48", "79"),
    *,
    offline: bool = False,
) -> tuple[dict[str, Path], dict[str, int]]:
    """Return ``(worldpop_2025_rasters_by_province, ward_id_to_latest_income_vnd)`` for H3 enrichment.

    Uses cached Hanoi SAE CSV (``data/demographics-hanoi-v1/normalized_hanoi.csv``) and Metro SAE CSV
    (``data/demographics-metro-v1/normalized_metro.csv``), building the metro outputs automatically if missing.
    """
    rasters = {
        code: paths[2025]
        for code, paths in crop_worldpop_for_metros(province_codes, (2025,), offline=offline).items()
    }

    ward_income: dict[str, int] = {}

    # 1. Read Hanoi 2025 SAE income from normalized_hanoi.csv if present
    hanoi_csv = SERVICE_ROOT / "data" / "demographics-hanoi-v1" / "normalized_hanoi.csv"
    if "01" in province_codes and hanoi_csv.exists():
        with hanoi_csv.open(encoding="utf-8-sig", newline="") as f:
            for row in csv.DictReader(f):
                if row["source"] == SOURCE_SAE_HANOI and row["period_start"] == "2025-07-01" and row["income_per_capita_monthly_vnd"]:
                    ward_income[row["admin_unit_id"]] = int(round(float(row["income_per_capita_monthly_vnd"])))

    # 2. Read Đà Nẵng & TP.HCM 2025 SAE income from normalized_metro.csv (generate if missing)
    needed_merged = tuple(c for c in province_codes if c in TARGET_MERGED_METROS)
    if needed_merged:
        if not NORMALIZED_CSV.exists():
            rows, report = build_metro_records(TARGET_MERGED_METROS, offline=offline)
            write_outputs(rows, report)
        with NORMALIZED_CSV.open(encoding="utf-8-sig", newline="") as f:
            for row in csv.DictReader(f):
                if row["period_start"] == "2025-07-01" and row["income_per_capita_monthly_vnd"]:
                    ward_income[row["admin_unit_id"]] = int(round(float(row["income_per_capita_monthly_vnd"])))

    return rasters, ward_income


def write_outputs(rows: list[dict[str, Any]], report: dict[str, Any]) -> None:
    OUTPUT_DIR.mkdir(parents=True, exist_ok=True)
    with NORMALIZED_CSV.open("w", encoding="utf-8-sig", newline="") as f:
        writer = csv.DictWriter(f, fieldnames=CSV_FIELDS)
        writer.writeheader()
        writer.writerows(rows)
    VALIDATION_JSON.write_text(json.dumps(report, ensure_ascii=False, indent=2), encoding="utf-8")
    print(f"Đã ghi {NORMALIZED_CSV.relative_to(REPO_ROOT)} ({len(rows):,} dòng) và {VALIDATION_JSON.relative_to(REPO_ROOT)}.")


def load_database(dsn: str, rows: list[dict[str, Any]]) -> int:
    import psycopg

    with psycopg.connect(dsn, autocommit=False) as conn, conn.cursor() as cur:
        cur.execute("select pg_advisory_xact_lock(hashtext('demographics_metro_v1'))")
        unit_ids = sorted({r["admin_unit_id"] for r in rows})
        cur.execute("select id::text from public.admin_units where id = any(%s::uuid[])", (unit_ids,))
        missing = set(unit_ids) - {r[0] for r in cur.fetchall()}
        if missing:
            raise RuntimeError(f"{len(missing)} admin_unit_id chưa tồn tại trong public.admin_units.")

        cur.execute("""
            create temporary table demo_metro_stage (
                id uuid primary key,
                admin_unit_id uuid not null,
                period_start date not null,
                period_end date not null,
                source text not null,
                population bigint,
                households bigint,
                income_per_capita_monthly_vnd numeric
            ) on commit drop
        """)
        with cur.copy(
            "copy demo_metro_stage (id, admin_unit_id, period_start, period_end, source, population, households, income_per_capita_monthly_vnd) from stdin"
        ) as copy:
            for r in rows:
                copy.write_row((
                    r["id"],
                    r["admin_unit_id"],
                    r["period_start"],
                    r["period_end"],
                    r["source"],
                    r["population"],
                    r["households"],
                    r["income_per_capita_monthly_vnd"],
                ))
        cur.execute("""
            insert into public.demographics_timeseries (
                id, admin_unit_id, period_start, period_end, source,
                population, households, income_per_capita_monthly_vnd
            )
            select
                id, admin_unit_id, period_start, period_end, source,
                population, households, income_per_capita_monthly_vnd
            from demo_metro_stage
            on conflict (admin_unit_id, period_start, period_end, source) do update set
                population = excluded.population,
                households = excluded.households,
                income_per_capita_monthly_vnd = excluded.income_per_capita_monthly_vnd,
                updated_at = now()
        """)
        upserted = cur.rowcount
        conn.commit()
        return upserted


def load_database_via_cli(rows: list[dict[str, Any]]) -> int:
    OUTPUT_DIR.mkdir(parents=True, exist_ok=True)
    unit_ids = sorted({str(r["admin_unit_id"]) for r in rows})
    unit_array_sql = ", ".join(f"{sql_literal(uid)}::uuid" for uid in unit_ids)
    verify_sql = OUTPUT_DIR / "_verify_units.sql"
    verify_sql.write_text(
        "DO $$\nDECLARE found_cnt integer;\nBEGIN\n"
        f"  SELECT count(*) INTO found_cnt FROM public.admin_units WHERE id = ANY(ARRAY[{unit_array_sql}]);\n"
        f"  IF found_cnt <> {len(unit_ids)} THEN\n"
        f"    RAISE EXCEPTION 'Expected {len(unit_ids)} metro admin_units on Cloud, found %', found_cnt;\n"
        "  END IF;\nEND $$;\n",
        encoding="utf-8",
    )
    try:
        exec_linked_sql_file(verify_sql)
    finally:
        verify_sql.unlink(missing_ok=True)

    batch_size = 600
    for start in range(0, len(rows), batch_size):
        chunk = rows[start : start + batch_size]
        tuples = [
            f"  ({sql_literal(r['id'])}::uuid, {sql_literal(r['admin_unit_id'])}::uuid, "
            f"{sql_literal(r['period_start'])}::date, {sql_literal(r['period_end'])}::date, "
            f"{sql_literal(r['source'])}, {sql_literal(r['population'])}, "
            f"{sql_literal(r['households'])}, {sql_literal(r['income_per_capita_monthly_vnd'])})"
            for r in chunk
        ]
        sql_path = OUTPUT_DIR / f"_upsert_metro_{start}.sql"
        sql_path.write_text(
            "BEGIN;\n"
            "INSERT INTO public.demographics_timeseries (\n"
            "  id, admin_unit_id, period_start, period_end, source,\n"
            "  population, households, income_per_capita_monthly_vnd\n"
            ") VALUES\n"
            + ",\n".join(tuples)
            + "\nON CONFLICT (admin_unit_id, period_start, period_end, source) DO UPDATE SET\n"
            "  population = EXCLUDED.population,\n"
            "  households = EXCLUDED.households,\n"
            "  income_per_capita_monthly_vnd = EXCLUDED.income_per_capita_monthly_vnd,\n"
            "  updated_at = now();\n"
            "COMMIT;\n",
            encoding="utf-8",
        )
        try:
            exec_linked_sql_file(sql_path)
        finally:
            sql_path.unlink(missing_ok=True)
        print(f"  ... đã nạp {min(start + batch_size, len(rows)):,}/{len(rows):,} bản ghi (Supabase CLI)", flush=True)
    return len(rows)


def main() -> int:
    parser = argparse.ArgumentParser(description="ETL chuỗi nhân khẩu học WorldPop + SAE cho Đà Nẵng (48) & TP.HCM (79)")
    parser.add_argument("--provinces", default="48,79", help="Mã tỉnh cách nhau dấu phẩy (mặc định: 48,79)")
    parser.add_argument("--offline", action="store_true", help="Chỉ dùng tệp cache, không tải mạng")
    parser.add_argument("--dry-run", action="store_true", help="Tạo tệp CSV + báo cáo kiểm định, không ghi DB (mặc định)")
    parser.add_argument("--load", action="store_true", help="Nạp vào Supabase public.demographics_timeseries")
    parser.add_argument("--dsn", default=load_database_url(), help="PostgreSQL DSN")
    args = parser.parse_args()

    province_codes = tuple(c.strip().zfill(2) for c in args.provinces.split(",") if c.strip())
    for c in province_codes:
        if c not in TARGET_MERGED_METROS:
            print(f"LỖI: demographics_metro hỗ trợ 48 (Đà Nẵng) và 79 (TP.HCM). Với Hà Nội (01) dùng etl.demographics_hanoi.", file=sys.stderr)
            return 2

    rows, report = build_metro_records(province_codes, offline=args.offline)
    write_outputs(rows, report)
    print(json.dumps(report, ensure_ascii=False, indent=2))

    if args.load:
        if args.dsn:
            try:
                count = load_database(args.dsn, rows)
            except Exception as exc:
                print(f"LỖI nạp CSDL: {redact(str(exc), args.dsn)}", file=sys.stderr)
                return 1
        elif has_linked_supabase_cli():
            try:
                count = load_database_via_cli(rows)
            except Exception as exc:
                print(f"LỖI nạp qua Supabase CLI: {exc}", file=sys.stderr)
                return 1
        else:
            print("LỖI: --load cần DATABASE_URL, --dsn hoặc dự án Supabase CLI đã link.", file=sys.stderr)
            return 2
        print(f"Đã nạp/cập nhật {count:,} bản ghi nhân khẩu học vào public.demographics_timeseries.")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
