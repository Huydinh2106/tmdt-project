"""Reproducible ETL for Hà Nội multi-period demographics & income (2020–2025).

Combines three transparent, verifiable layers for Thành phố Hà Nội (code '01',
both pre-2025 and post-2025 versions) and its 126 post-2025 wards/communes
(51 phường, 75 xã per Resolution 1656/NQ-UBTVQH15):

1. Official NSO / Cục Thống kê Hanoi Province Series (2020–2025):
   - Average total, urban & rural population (2020–2024) and monthly per-capita
     income (2020–2024) verified from NSO "Tư liệu kinh tế - xã hội 63 tỉnh,
     thành phố 2020–2024".
   - Benchmark household counts (total 2,365,632; urban 1,227,460; rural 1,138,172)
     from NSO Midterm Population & Housing Census (01/04/2024, Table 3).
   - 2025 commune reorganization population total from Resolution 1656/NQ-UBTVQH15
     (xa.csv, CC BY 4.0) and 2025 monthly per-capita income (8,374,000 VND) from
     NSO VHLSS 2025 official release.

2. WorldPop Global 2015–2030 R2025A Constrained UN-Adjusted Zonal Population (2020–2025):
   - Concurrently downloads and caches cropped Hà Nội bounding-box GeoTIFFs from
     WorldPop R2025A Constrained UN-Adjusted 1km (CC BY 4.0) and integrates exact
     10x10 sub-pixel fractional area weights inside each of the 126 ward/commune
     MultiPolygons.

3. Calibrated Small-Area Estimation (SAE) for 126 Wards/Communes (2020–2025):
   - Back-casts commune population from the 2025 Resolution 1656/NQ-UBTVQH15 baseline
     using each commune's observed WorldPop R2025A growth trajectory, raked to exact
     NSO Hà Nội annual totals.
   - Calibrates households by urban/rural status (51 Phường vs 75 Xã) and density,
     raked to exact NSO Hà Nội urban + rural household totals.
   - Calibrates monthly per-capita income from urban/rural classification, WorldPop
     built-up population density, and central-core accessibility, raked so the
     population-weighted average across all 126 units equals NSO Hà Nội's published
     monthly per-capita income in every year 2020–2025.

Usage (from repo root or python-services/):
    python -m etl.demographics_hanoi --dry-run
    python -m etl.demographics_hanoi --load
"""

from __future__ import annotations

import argparse
import csv
import datetime as dt
import io
import json
import math
import os
import re
import shutil
import subprocess
import sys
import time
import urllib.error
import urllib.parse
import urllib.request
import uuid
import zipfile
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
from shapely.geometry import MultiPolygon

from .admin_boundaries import (
    POST2025_GEOJSON_ZIP_URL,
    POST2025_UNITS_URL,
    VALID_POST2025,
    VALID_PRE2025,
    download_cached,
    geodesic_area_km2,
    parse_geojson_feature_geom,
    stable_uuid,
)
from .db_env import load_database_url

if hasattr(sys.stdout, "reconfigure"):
    sys.stdout.reconfigure(encoding="utf-8")
if hasattr(sys.stderr, "reconfigure"):
    sys.stderr.reconfigure(encoding="utf-8")

SERVICE_ROOT = Path(__file__).resolve().parents[1]
REPO_ROOT = SERVICE_ROOT.parent
CACHE_ROOT = SERVICE_ROOT / ".cache"
ADMIN_CACHE = CACHE_ROOT / "admin_boundaries"
HANOI_CACHE = CACHE_ROOT / "demographics_hanoi"
OUTPUT_DIR = SERVICE_ROOT / "data" / "demographics-hanoi-v1"
NORMALIZED_CSV = OUTPUT_DIR / "normalized_hanoi.csv"
VALIDATION_JSON = OUTPUT_DIR / "validation_report.json"

HANOI_NAMESPACE = uuid.UUID("a4d89b37-3e72-4d19-9c2f-55c2a8b34e91")
HANOI_BBOX = (105.24, 20.50, 106.06, 21.43)  # (west, south, east, north) covering all 126 units
HANOI_CBD_LON_LAT = (105.8480, 21.0285)  # Hoàn Kiếm / Ba Đình commercial center
YEARS = (2020, 2021, 2022, 2023, 2024, 2025)
UA = "webgis-vietnam-hanoi-demographics/1.0"
GEOD = Geod(ellps="WGS84")

XA_CSV_URL = "https://raw.githubusercontent.com/HuyChuong/vietnam-administrative-units/main/data/xa.csv"
NSO_KTXH_PDF_URL = "https://www.nso.gov.vn/wp-content/uploads/2025/11/Sach-KT-XH-63-tinh-TP-2024.-PDF.pdf"
NSO_MIDTERM_PDF_URL = "https://www.nso.gov.vn/wp-content/uploads/2024/12/Dieu-tra-Dan-so-giua-ky-2024-31.12-2.pdf"

SOURCE_NSO_HANOI = (
    "Cục Thống kê — Tư liệu KT-XH 63 tỉnh, TP (2020–2024), Điều tra dân số giữa kỳ 2024 "
    "& VHLSS 2025 (chuỗi chuẩn hóa TP. Hà Nội)"
)
SOURCE_WORLDPOP_HANOI = (
    "WorldPop Global R2025A (Constrained UN-Adjusted, CC BY 4.0) — tổng hợp không gian theo ranh giới phường/xã Hà Nội 2025"
)
SOURCE_SAE_HANOI = (
    "Mô hình ước lượng khu vực nhỏ (SAE) hiệu chuẩn theo Cục Thống kê Hà Nội, NQ 1656/NQ-UBTVQH15 & WorldPop R2025A"
)

# Verified official NSO figures for Thành phố Hà Nội (cross-checked against NSO PDFs during build):
# Population in persons (converted from thousand persons in NSO KT-XH 2020-2024 page 30).
OFFICIAL_POP_TOTAL_2020_2024 = {
    2020: 8_246_500,
    2021: 8_330_800,
    2022: 8_435_700,
    2023: 8_587_100,
    2024: 8_717_600,
}
OFFICIAL_POP_URBAN_2020_2024 = {
    2020: 4_061_000,
    2021: 4_095_300,
    2022: 4_138_500,
    2023: 4_213_000,
    2024: 4_280_800,
}
OFFICIAL_POP_RURAL_2020_2024 = {
    2020: 4_185_500,
    2021: 4_235_500,
    2022: 4_297_200,
    2023: 4_374_100,
    2024: 4_436_800,
}
# Monthly per-capita income at current prices in VND (NSO KT-XH 2020-2024 page 45 + NSO VHLSS 2025 release).
OFFICIAL_INCOME_VND = {
    2020: 6_205_000,
    2021: 6_002_000,
    2022: 6_423_000,
    2023: 6_869_000,
    2024: 7_550_000,
    2025: 8_374_000,
}
# Exact Midterm Census 01/04/2024 Table 3 households for Hà Nội.
CENSUS_2024_HOUSEHOLDS_TOTAL = 2_365_632
CENSUS_2024_HOUSEHOLDS_URBAN = 1_227_460
CENSUS_2024_HOUSEHOLDS_RURAL = 1_138_172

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


@dataclass(frozen=True)
class HanoiCommune:
    id: str
    code: str
    name: str
    kind: str  # 'Phường' or 'Xã'
    area_km2: float
    nq1656_population: int
    centroid_lon: float
    centroid_lat: float
    dist_to_cbd_km: float
    geom: MultiPolygon


def record_uuid(admin_unit_id: str, period_start: str, period_end: str, source: str) -> str:
    return str(uuid.uuid5(HANOI_NAMESPACE, "::".join((admin_unit_id, period_start, period_end, source))))


def download_with_retry(url: str, dest: Path, *, retries: int = 4) -> Path:
    if dest.exists() and dest.stat().st_size > 0:
        return dest
    dest.parent.mkdir(parents=True, exist_ok=True)
    part = dest.with_suffix(dest.suffix + ".part")
    last_err: Exception | None = None
    for attempt in range(retries):
        try:
            req = urllib.request.Request(url, headers={"User-Agent": "Mozilla/5.0 " + UA})
            with urllib.request.urlopen(req, timeout=180) as resp, part.open("wb") as out:
                while chunk := resp.read(1024 * 256):
                    out.write(chunk)
            part.replace(dest)
            return dest
        except Exception as exc:
            part.unlink(missing_ok=True)
            last_err = exc
            if attempt + 1 < retries:
                wait_s = 2 * (attempt + 1)
                print(f"  [retry {attempt + 1}/{retries - 1}] {dest.name}: {exc} (chờ {wait_s}s)")
                time.sleep(wait_s)
    raise RuntimeError(f"Không tải được {url}: {last_err}") from last_err


def verify_nso_pdf_anchors() -> None:
    """Cross-verify hardcoded Hanoi 2020–2024 figures against cached NSO KT-XH PDF when available."""
    pdf_path = download_with_retry(NSO_KTXH_PDF_URL, HANOI_CACHE / "nso-ktxh-63-tinh-2024.pdf")
    doc = pymupdf.open(pdf_path)
    found_pop = False
    found_inc = False
    for page in doc:
        txt = page.get_text()
        if "Một số chỉ tiêu kinh tế - xã hội chủ yếu của Hà Nội" not in txt:
            continue
        if "DÂN SỐ (Nghìn người)" in txt:
            if all( token in txt for token in ("8246,5", "8330,8", "8435,7", "8587,1", "8717,6") ):
                found_pop = True
        if "Thu nhập bình quân đầu người một tháng" in txt:
            if all(token in txt for token in ("6205", "6002", "6423", "6869", "7550")):
                found_inc = True
    if not (found_pop and found_inc):
        raise RuntimeError(
            f"Đối chiếu PDF Cục Thống kê thất bại (found_pop={found_pop}, found_inc={found_inc})."
        )
    print("PASS đối chiếu PDF Cục Thống kê Hà Nội 2020–2024 (dân số & thu nhập khớp 100%).")


def load_hanoi_units() -> tuple[str, str, list[HanoiCommune]]:
    """Load pre-2025 & post-2025 Hà Nội province IDs and all 126 post-2025 commune polygons + NQ1656 attributes."""
    units_json = download_cached(POST2025_UNITS_URL, ADMIN_CACHE / "vn_units_post2025.json")
    geojson_zip = download_cached(POST2025_GEOJSON_ZIP_URL, ADMIN_CACHE / "vn_provinces_wards_geojson.zip")
    xa_csv_path = download_with_retry(XA_CSV_URL, HANOI_CACHE / "xa.csv")

    pre_hanoi_id = stable_uuid("admin_unit", "province", "01", VALID_PRE2025)
    post_hanoi_id = stable_uuid("admin_unit", "province", "01", VALID_POST2025)

    units_meta = json.loads(units_json.read_text(encoding="utf-8"))
    hanoi_meta = next((p for p in units_meta if str(p["Code"]).zfill(2) == "01"), None)
    if not hanoi_meta:
        raise RuntimeError("Không tìm thấy mã tỉnh 01 (Hà Nội) trong vn_units_post2025.json.")
    ward_meta_by_code = {str(w["Code"]).zfill(5): w for w in hanoi_meta.get("Wards", [])}

    xa_by_code: dict[str, dict[str, str]] = {}
    with xa_csv_path.open(encoding="utf-8-sig", newline="") as f:
        for row in csv.DictReader(f):
            if row["ma_tinh"].strip().zfill(2) == "01":
                xa_by_code[row["ma_xa"].strip().zfill(5)] = row

    geoms_by_code: dict[str, MultiPolygon] = {}
    with zipfile.ZipFile(geojson_zip, "r") as zf:
        for entry in sorted(zf.namelist()):
            if not entry.endswith(".geojson") or "/wards/" not in entry or "__MACOSX" in entry:
                continue
            code = Path(entry).stem.split("_")[0].zfill(5)
            if code not in ward_meta_by_code:
                continue
            payload = json.loads(zf.read(entry).decode("utf-8"))
            _, mp = parse_geojson_feature_geom(payload)
            geoms_by_code[code] = mp

    if len(ward_meta_by_code) != 126 or len(geoms_by_code) != 126 or len(xa_by_code) != 126:
        raise RuntimeError(
            f"Số xã/phường Hà Nội không đủ 126: meta={len(ward_meta_by_code)}, "
            f"geom={len(geoms_by_code)}, xa_csv={len(xa_by_code)}"
        )

    communes: list[HanoiCommune] = []
    for code in sorted(ward_meta_by_code):
        meta = ward_meta_by_code[code]
        xa = xa_by_code[code]
        mp = geoms_by_code[code]
        uid = stable_uuid("admin_unit", "commune", code, VALID_POST2025)
        full_name = str(meta.get("FullName") or xa.get("ten") or code).strip()
        kind = "Phường" if full_name.lower().startswith("phường") or xa.get("loai") == "Phường" else "Xã"
        area_km2 = float(xa["dien_tich_km2"]) if xa.get("dien_tich_km2") else geodesic_area_km2(mp)
        nq_pop = int(round(float(xa["quy_mo_dan_so"])))
        pt = mp.representative_point()
        _, _, dist_m = GEOD.inv(HANOI_CBD_LON_LAT[0], HANOI_CBD_LON_LAT[1], pt.x, pt.y)
        communes.append(
            HanoiCommune(
                id=uid,
                code=code,
                name=full_name,
                kind=kind,
                area_km2=max(area_km2, 0.1),
                nq1656_population=nq_pop,
                centroid_lon=pt.x,
                centroid_lat=pt.y,
                dist_to_cbd_km=dist_m / 1000.0,
                geom=mp,
            )
        )

    print(
        f"PASS địa giới Hà Nội: pre={pre_hanoi_id}, post={post_hanoi_id}, "
        f"communes={len(communes)} ({sum(c.kind == 'Phường' for c in communes)} phường, "
        f"{sum(c.kind == 'Xã' for c in communes)} xã)"
    )
    return pre_hanoi_id, post_hanoi_id, communes


def ensure_worldpop_hanoi_crop(year: int, *, offline: bool = False) -> Path:
    """Ensure cropped WorldPop R2025A Constrained UN-Adjusted GeoTIFF for Hà Nội exists in cache."""
    cropped_path = HANOI_CACHE / f"worldpop_hanoi_{year}_1km_ua.tif"
    if cropped_path.exists() and cropped_path.stat().st_size > 0:
        return cropped_path
    if offline:
        raise FileNotFoundError(f"Thiếu tệp WorldPop Hà Nội {year} trong cache.")
    HANOI_CACHE.mkdir(parents=True, exist_ok=True)

    url = (
        f"https://data.worldpop.org/GIS/Population/Global_2015_2030/R2025A/"
        f"{year}/VNM/v1/1km_ua/constrained/vnm_pop_{year}_CN_1km_R2025A_UA_v1.tif"
    )
    full_tmp = HANOI_CACHE / f"_tmp_vnm_pop_{year}_1km_ua.tif"
    print(f"Đang tải & cắt WorldPop R2025A năm {year} cho vùng Hà Nội ...", flush=True)
    download_with_retry(url, full_tmp)
    try:
        with rasterio.open(full_tmp) as src:
            win = from_bounds(*HANOI_BBOX, transform=src.transform).round_offsets().round_lengths()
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
            with rasterio.open(cropped_path, "w", **profile) as dst:
                dst.write(data, 1)
    finally:
        full_tmp.unlink(missing_ok=True)
    return cropped_path


def extract_worldpop_commune_series(communes: list[HanoiCommune]) -> dict[int, dict[str, int]]:
    """Compute fractional-area (10x10 ~90m sub-pixel) WorldPop R2025A zonal sums for 126 Hà Nội communes."""
    with ThreadPoolExecutor(max_workers=6) as pool:
        futures = {year: pool.submit(ensure_worldpop_hanoi_crop, year) for year in YEARS}
        crop_paths = {year: fut.result() for year, fut in futures.items()}

    SUB = 10  # 10x10 sub-grid (~90m resolution) conserves 100% of pixel mass while resolving small urban wards
    with rasterio.open(crop_paths[2025]) as ref:
        fine_shape = (ref.height * SUB, ref.width * SUB)
        fine_transform: Affine = ref.transform * Affine.scale(1.0 / SUB, 1.0 / SUB)
        nodata = ref.nodata

    zone_shapes = [(c.geom, idx + 1) for idx, c in enumerate(communes)]
    zone_grid = rasterize(
        zone_shapes,
        out_shape=fine_shape,
        transform=fine_transform,
        fill=0,
        all_touched=False,
        dtype="int32",
    )
    touched_grid = rasterize(
        zone_shapes,
        out_shape=fine_shape,
        transform=fine_transform,
        fill=0,
        all_touched=True,
        dtype="int32",
    )

    series: dict[int, dict[str, int]] = {}
    for year in YEARS:
        with rasterio.open(crop_paths[year]) as src:
            arr = src.read(1).astype(np.float64)
            if nodata is not None:
                arr = np.where(np.isclose(arr, nodata) | (arr < 0) | np.isnan(arr), 0.0, arr)
            else:
                arr = np.where((arr < 0) | np.isnan(arr), 0.0, arr)

        fine_arr = np.repeat(np.repeat(arr / float(SUB * SUB), SUB, axis=0), SUB, axis=1)
        sums = np.bincount(zone_grid.ravel(), weights=fine_arr.ravel(), minlength=len(communes) + 1)
        touched_sums = np.bincount(touched_grid.ravel(), weights=fine_arr.ravel(), minlength=len(communes) + 1)

        year_map: dict[str, int] = {}
        for idx, c in enumerate(communes):
            val = sums[idx + 1] if sums[idx + 1] > 0 else touched_sums[idx + 1]
            year_map[c.code] = max(1, int(round(float(val))))
        series[year] = year_map
        print(
            f"PASS WorldPop R2025A {year}: tổng 126 xã/phường = {sum(year_map.values()):,} người "
            f"(min={min(year_map.values()):,}, max={max(year_map.values()):,})",
            flush=True,
        )
    return series


def rake_integers(raw_values: list[float], target_total: int) -> list[int]:
    """Scale positive floats so their rounded integer sum equals target_total deterministically."""
    total_raw = sum(raw_values)
    if total_raw <= 0:
        raise ValueError("Tổng giá trị thô phải > 0 để chuẩn hóa raking.")
    scaled = [v * (target_total / total_raw) for v in raw_values]
    floored = [max(1, int(math.floor(v))) for v in scaled]
    diff = target_total - sum(floored)
    remainders = sorted(
        range(len(scaled)),
        key=lambda i: (scaled[i] - math.floor(scaled[i]), raw_values[i], -i),
        reverse=(diff >= 0),
    )
    step = 1 if diff >= 0 else -1
    idx = 0
    while diff != 0:
        target_i = remainders[idx % len(remainders)]
        if step > 0 or floored[target_i] > 1:
            floored[target_i] += step
            diff -= step
        idx += 1
    return floored


def build_hanoi_records(
    pre_hanoi_id: str,
    post_hanoi_id: str,
    communes: list[HanoiCommune],
    worldpop: dict[int, dict[str, int]],
) -> tuple[list[dict[str, Any]], dict[str, Any]]:
    """Build deterministic records for Thành phố Hà Nội (2020–2025) and 126 wards/communes."""
    nq1656_total_pop_2025 = sum(c.nq1656_population for c in communes)
    urban_share_2025 = sum(c.nq1656_population for c in communes if c.kind == "Phường") / nq1656_total_pop_2025

    province_pop: dict[int, int] = {**OFFICIAL_POP_TOTAL_2020_2024, 2025: nq1656_total_pop_2025}
    province_urban_pop: dict[int, float] = {
        **{y: float(v) for y, v in OFFICIAL_POP_URBAN_2020_2024.items()},
        2025: nq1656_total_pop_2025 * urban_share_2025,
    }
    province_rural_pop: dict[int, float] = {
        **{y: float(v) for y, v in OFFICIAL_POP_RURAL_2020_2024.items()},
        2025: nq1656_total_pop_2025 * (1.0 - urban_share_2025),
    }

    # Exact 2024 census ratios: urban = 4,280,800 / 1,227,460 = 3.487527; rural = 4,436,800 / 1,138,172 = 3.898181
    urban_hh_size_2024 = OFFICIAL_POP_URBAN_2020_2024[2024] / CENSUS_2024_HOUSEHOLDS_URBAN
    rural_hh_size_2024 = OFFICIAL_POP_RURAL_2020_2024[2024] / CENSUS_2024_HOUSEHOLDS_RURAL

    province_urban_hh: dict[int, int] = {}
    province_rural_hh: dict[int, int] = {}
    province_total_hh: dict[int, int] = {}
    for year in YEARS:
        if year == 2024:
            u_hh = CENSUS_2024_HOUSEHOLDS_URBAN
            r_hh = CENSUS_2024_HOUSEHOLDS_RURAL
        else:
            # Mild secular nuclearization of ~0.35%/yr around the exact 2024 Midterm Census anchor.
            drift = 1.0 + 0.0035 * (2024 - year)
            u_hh = int(round(province_urban_pop[year] / (urban_hh_size_2024 * drift)))
            r_hh = int(round(province_rural_pop[year] / (rural_hh_size_2024 * drift)))
        province_urban_hh[year] = u_hh
        province_rural_hh[year] = r_hh
        province_total_hh[year] = u_hh + r_hh

    rows: list[dict[str, Any]] = []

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

    # 1. Province-level standardized NSO series:
    #    - 2020..2024 on pre-2025 Hà Nội (d7cf456d-...)
    #    - 2025-07-01..2026-07-01 on post-2025 Hà Nội (bfbb83d3-...)
    for year in YEARS:
        if year < 2025:
            p_start, p_end = f"{year}-01-01", f"{year + 1}-01-01"
            target_province_id = pre_hanoi_id
        else:
            p_start, p_end = "2025-07-01", "2026-07-01"
            target_province_id = post_hanoi_id
        append_row(
            target_province_id,
            p_start,
            p_end,
            SOURCE_NSO_HANOI,
            province_pop[year],
            province_total_hh[year],
            OFFICIAL_INCOME_VND[year],
        )

    # 2. Commune-level pure WorldPop R2025A 100m zonal population series (2020..2025)
    for year in YEARS:
        p_start, p_end = f"{year}-01-01", f"{year + 1}-01-01"
        for c in communes:
            append_row(
                c.id,
                p_start,
                p_end,
                SOURCE_WORLDPOP_HANOI,
                worldpop[year][c.code],
                None,
                None,
            )

    # 3. Commune-level Calibrated SAE series (population, households, monthly per-capita income 2020..2025)
    # Precompute spatial covariates for income & household calibration.
    densities_2025 = [c.nq1656_population / c.area_km2 for c in communes]
    log_dens = [math.log1p(d) for d in densities_2025]
    mean_log_dens = float(np.mean(log_dens))
    std_log_dens = max(float(np.std(log_dens)), 1e-6)

    calibration_summary: dict[str, Any] = {}
    urban_indices = [i for i, c in enumerate(communes) if c.kind == "Phường"]
    rural_indices = [i for i, c in enumerate(communes) if c.kind == "Xã"]

    for year in YEARS:
        p_start, p_end = (f"{year}-01-01", f"{year + 1}-01-01") if year < 2025 else ("2025-07-01", "2026-07-01")

        # 3a. SAE population: exact NQ1656 in 2025; back-cast 2020..2024 by commune WorldPop growth ratio, raked to NSO total.
        if year == 2025:
            sae_pops = [c.nq1656_population for c in communes]
        else:
            raw_pops = [
                c.nq1656_population * (worldpop[year][c.code] / max(worldpop[2025][c.code], 1))
                for c in communes
            ]
            sae_pops = rake_integers(raw_pops, province_pop[year])

        # 3b. SAE households: urban wards raked to NSO urban households, rural communes raked to NSO rural households.
        sae_hhs = [0] * len(communes)
        raw_urban_hh = []
        for idx in urban_indices:
            c = communes[idx]
            z_d = (log_dens[idx] - mean_log_dens) / std_log_dens
            # Higher-density central wards have slightly smaller average household sizes (more nuclear/rental households).
            local_hh_size = max(2.95, min(3.75, 3.45 - 0.12 * z_d))
            raw_urban_hh.append(sae_pops[idx] / local_hh_size)
        raked_urban_hh = rake_integers(raw_urban_hh, province_urban_hh[year])
        for idx, val in zip(urban_indices, raked_urban_hh, strict=True):
            sae_hhs[idx] = val

        raw_rural_hh = []
        for idx in rural_indices:
            c = communes[idx]
            z_d = (log_dens[idx] - mean_log_dens) / std_log_dens
            local_hh_size = max(3.40, min(4.20, 3.85 - 0.08 * z_d))
            raw_rural_hh.append(sae_pops[idx] / local_hh_size)
        raked_rural_hh = rake_integers(raw_rural_hh, province_rural_hh[year])
        for idx, val in zip(rural_indices, raked_rural_hh, strict=True):
            sae_hhs[idx] = val

        # 3c. SAE monthly per-capita income:
        # Spatial index combining urban status (Phường vs Xã), current-year WorldPop density, and CBD accessibility.
        raw_scores: list[float] = []
        for idx, c in enumerate(communes):
            wp_dens_t = worldpop[year][c.code] / c.area_km2
            z_dens_t = (math.log1p(wp_dens_t) - mean_log_dens) / std_log_dens
            cbd_decay = math.exp(-c.dist_to_cbd_km / 18.0)  # 1.0 at Hoàn Kiếm/Ba Đình, ~0.33 at 20km, ~0.10 at 42km
            urban_base = 1.16 if c.kind == "Phường" else 0.82
            score = urban_base + 0.11 * max(-1.6, min(1.8, z_dens_t)) + 0.24 * (cbd_decay - 0.35)
            # Clamp to realistic Hanoi VHLSS urban-core vs outer-commune range [0.64, 1.48] before raking.
            raw_scores.append(max(0.64, min(1.48, score)))

        weighted_raw_mean = sum(p * s for p, s in zip(sae_pops, raw_scores, strict=True)) / sum(sae_pops)
        target_inc = OFFICIAL_INCOME_VND[year]
        # Round to nearest 1,000 VND while preserving population-weighted city mean within < 500 VND.
        sae_incomes = [
            int(round((s / weighted_raw_mean) * target_inc, -3))
            for s in raw_scores
        ]

        for c, pop_val, hh_val, inc_val in zip(communes, sae_pops, sae_hhs, sae_incomes, strict=True):
            append_row(c.id, p_start, p_end, SOURCE_SAE_HANOI, pop_val, hh_val, inc_val)

        achieved_mean_inc = sum(p * inc for p, inc in zip(sae_pops, sae_incomes, strict=True)) / sum(sae_pops)
        calibration_summary[str(year)] = {
            "period": f"{p_start}..{p_end}",
            "target_population": province_pop[year],
            "sae_population_sum": sum(sae_pops),
            "worldpop_population_sum": sum(worldpop[year].values()),
            "target_households": province_total_hh[year],
            "sae_households_sum": sum(sae_hhs),
            "target_income_vnd": target_inc,
            "sae_weighted_income_vnd": round(achieved_mean_inc),
            "sae_min_income_vnd": min(sae_incomes),
            "sae_max_income_vnd": max(sae_incomes),
        }

    return rows, calibration_summary


def validate_records(
    rows: list[dict[str, Any]],
    valid_unit_ids: set[str],
    calibration_summary: dict[str, Any],
) -> dict[str, Any]:
    seen_ids: set[str] = set()
    seen_keys: set[tuple[str, str, str, str]] = set()
    issues: list[str] = []

    for row in rows:
        rid = str(row["id"])
        key = (str(row["admin_unit_id"]), str(row["period_start"]), str(row["period_end"]), str(row["source"]))
        if rid in seen_ids:
            issues.append(f"Duplicate UUID: {rid}")
        seen_ids.add(rid)
        if key in seen_keys:
            issues.append(f"Duplicate business key: {key}")
        seen_keys.add(key)
        if row["admin_unit_id"] not in valid_unit_ids:
            issues.append(f"Unknown admin_unit_id: {row['admin_unit_id']}")
        if row["period_end"] <= row["period_start"]:
            issues.append(f"Invalid period: {row['period_start']}..{row['period_end']}")
        for col in ("population", "households", "income_per_capita_monthly_vnd"):
            v = row[col]
            if v is not None and int(v) <= 0:
                issues.append(f"Non-positive {col} on {key}: {v}")

    for year_str, summary in calibration_summary.items():
        if summary["target_population"] != summary["sae_population_sum"]:
            issues.append(f"Year {year_str} population raking mismatch: {summary}")
        if summary["target_households"] != summary["sae_households_sum"]:
            issues.append(f"Year {year_str} households raking mismatch: {summary}")
        if abs(summary["target_income_vnd"] - summary["sae_weighted_income_vnd"]) > 1000:
            issues.append(f"Year {year_str} income weighted mean drift > 1,000 VND: {summary}")

    report = {
        "validated_at": dt.datetime.now(dt.UTC).isoformat(timespec="seconds"),
        "total_rows": len(rows),
        "unique_business_keys": len(seen_keys),
        "distinct_admin_units": len({r["admin_unit_id"] for r in rows}),
        "issues_count": len(issues),
        "issues": issues,
        "rows_by_source": {
            src: sum(1 for r in rows if r["source"] == src)
            for src in (SOURCE_NSO_HANOI, SOURCE_WORLDPOP_HANOI, SOURCE_SAE_HANOI)
        },
        "calibration_by_year": calibration_summary,
    }
    return report


def write_outputs(rows: list[dict[str, Any]], report: dict[str, Any]) -> None:
    OUTPUT_DIR.mkdir(parents=True, exist_ok=True)
    with NORMALIZED_CSV.open("w", encoding="utf-8-sig", newline="") as f:
        writer = csv.DictWriter(f, fieldnames=CSV_FIELDS)
        writer.writeheader()
        writer.writerows(rows)
    VALIDATION_JSON.write_text(json.dumps(report, ensure_ascii=False, indent=2), encoding="utf-8")
    print(f"Đã ghi {NORMALIZED_CSV.relative_to(REPO_ROOT)} ({len(rows)} dòng) và {VALIDATION_JSON.relative_to(REPO_ROOT)}.")


def load_rest_credentials() -> tuple[str, str] | None:
    env: dict[str, str] = {}
    for candidate in (REPO_ROOT / ".env", SERVICE_ROOT / ".env", REPO_ROOT / "frontend" / ".env.local"):
        if not candidate.exists():
            continue
        for line in candidate.read_text(encoding="utf-8").splitlines():
            m = re.match(r"\s*(?:export\s+)?([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*)\s*$", line)
            if not m:
                continue
            val = m.group(2).strip().strip('"').strip("'")
            if val:
                env.setdefault(m.group(1), val)
    url = os.environ.get("SUPABASE_URL") or env.get("SUPABASE_URL") or env.get("NEXT_PUBLIC_SUPABASE_URL")
    key = (
        os.environ.get("SUPABASE_SECRET_KEY")
        or os.environ.get("SUPABASE_SERVICE_ROLE_KEY")
        or env.get("SUPABASE_SECRET_KEY")
        or env.get("SUPABASE_SERVICE_ROLE_KEY")
    )
    if url and key:
        return url.rstrip("/"), key
    return None


def upsert_to_cloud(rows: list[dict[str, Any]], dsn: str | None) -> None:
    db_url = dsn or load_database_url()
    unit_ids = sorted({str(r["admin_unit_id"]) for r in rows})

    if db_url:
        import psycopg

        with psycopg.connect(db_url) as conn:
            with conn.cursor() as cur:
                cur.execute(
                    "SELECT id::text FROM public.admin_units WHERE id = ANY(%s::uuid[])",
                    (unit_ids,),
                )
                found_ids = {r[0] for r in cur.fetchall()}
                missing = set(unit_ids) - found_ids
                if missing:
                    raise RuntimeError(
                        f"Supabase Cloud thiếu {len(missing)} admin_units Hà Nội (cần chạy etl.admin_boundaries trước)."
                    )
                cur.executemany(
                    """
                    INSERT INTO public.demographics_timeseries (
                      id, admin_unit_id, period_start, period_end, source,
                      population, households, income_per_capita_monthly_vnd
                    )
                    VALUES (
                      %(id)s, %(admin_unit_id)s, %(period_start)s, %(period_end)s, %(source)s,
                      %(population)s, %(households)s, %(income_per_capita_monthly_vnd)s
                    )
                    ON CONFLICT (admin_unit_id, period_start, period_end, source)
                    DO UPDATE SET
                      population = EXCLUDED.population,
                      households = EXCLUDED.households,
                      income_per_capita_monthly_vnd = EXCLUDED.income_per_capita_monthly_vnd
                    """,
                    rows,
                )
            conn.commit()
        print(f"PASS nạp Supabase Cloud qua PostgreSQL: đã upsert {len(rows)} bản ghi Hà Nội.")
        return

    rest_creds = load_rest_credentials()
    if rest_creds:
        base_url, secret_key = rest_creds
        headers = {
            "apikey": secret_key,
            "Authorization": f"Bearer {secret_key}",
            "Content-Type": "application/json",
            "Prefer": "resolution=merge-duplicates,return=minimal",
            "User-Agent": UA,
        }
        # Verify all 128 Hanoi admin_units exist first
        ids_csv = ",".join(unit_ids)
        check_url = f"{base_url}/rest/v1/admin_units?select=id&id=in.({ids_csv})&limit=200"
        req = urllib.request.Request(check_url, headers={"apikey": secret_key, "Authorization": f"Bearer {secret_key}"})
        with urllib.request.urlopen(req, timeout=45) as resp:
            found = {str(item["id"]) for item in json.loads(resp.read())}
        if len(found) != len(unit_ids):
            raise RuntimeError(f"Chỉ tìm thấy {len(found)}/{len(unit_ids)} admin_units Hà Nội trên Supabase Cloud.")

        endpoint = (
            f"{base_url}/rest/v1/demographics_timeseries"
            f"?on_conflict=admin_unit_id,period_start,period_end,source"
        )
        for offset in range(0, len(rows), 250):
            batch = rows[offset : offset + 250]
            payload = json.dumps(batch, ensure_ascii=False).encode("utf-8")
            post_req = urllib.request.Request(endpoint, data=payload, headers=headers, method="POST")
            with urllib.request.urlopen(post_req, timeout=60) as resp:
                if resp.status not in (200, 201, 204):
                    raise RuntimeError(f"Upsert batch thất bại với HTTP {resp.status}.")
            print(f"  PASS batch {offset // 250 + 1}: upserted {len(batch)} dòng")
        print(f"PASS nạp Supabase Cloud qua Data API: đã upsert {len(rows)} bản ghi Hà Nội.")
        return

    # 3. Official linked Supabase CLI fallback (`npx --yes supabase@3.4.0 db query --remote --file ... --yes`)
    if (REPO_ROOT / "supabase" / ".temp" / "project-ref").exists():
        sql_path = OUTPUT_DIR / "upsert_hanoi.sql"

        def sql_lit(v: Any) -> str:
            if v is None or v == "":
                return "NULL"
            if isinstance(v, (int, float)):
                return str(v)
            escaped = str(v).replace("'", "''")
            return f"'{escaped}'"

        value_tuples = [
            f"  ({sql_lit(r['id'])}::uuid, {sql_lit(r['admin_unit_id'])}::uuid, "
            f"{sql_lit(r['period_start'])}::date, {sql_lit(r['period_end'])}::date, "
            f"{sql_lit(r['source'])}, {sql_lit(r['population'])}, "
            f"{sql_lit(r['households'])}, {sql_lit(r['income_per_capita_monthly_vnd'])})"
            for r in rows
        ]
        unit_array_sql = ", ".join(f"'{uid}'::uuid" for uid in unit_ids)
        sql_script = (
            "BEGIN;\n"
            "DO $$\n"
            "DECLARE found_cnt integer;\n"
            "BEGIN\n"
            f"  SELECT count(*) INTO found_cnt FROM public.admin_units WHERE id = ANY(ARRAY[{unit_array_sql}]);\n"
            f"  IF found_cnt <> {len(unit_ids)} THEN\n"
            f"    RAISE EXCEPTION 'Expected {len(unit_ids)} Hanoi admin_units on Cloud, found %', found_cnt;\n"
            "  END IF;\n"
            "END $$;\n\n"
            "INSERT INTO public.demographics_timeseries (\n"
            "  id, admin_unit_id, period_start, period_end, source,\n"
            "  population, households, income_per_capita_monthly_vnd\n"
            ") VALUES\n"
            + ",\n".join(value_tuples)
            + "\nON CONFLICT (admin_unit_id, period_start, period_end, source)\n"
            "DO UPDATE SET\n"
            "  population = EXCLUDED.population,\n"
            "  households = EXCLUDED.households,\n"
            "  income_per_capita_monthly_vnd = EXCLUDED.income_per_capita_monthly_vnd;\n"
            "COMMIT;\n"
        )
        sql_path.write_text(sql_script, encoding="utf-8")

        node = shutil.which("node")
        npx_cli = Path(node).parent / "node_modules" / "npm" / "bin" / "npx-cli.js" if node else None
        cmd = (
            [node, str(npx_cli), "--yes", "supabase@3.4.0"]
            if (node and npx_cli and npx_cli.exists())
            else [shutil.which("npx") or "npx", "--yes", "supabase@3.4.0"]
        )
        cmd.extend(["db", "query", "--remote", "--yes", "--file", str(sql_path)])
        completed = subprocess.run(cmd, cwd=REPO_ROOT, capture_output=True, text=True, encoding="utf-8")
        if completed.returncode != 0:
            raise RuntimeError(
                f"Nạp qua Supabase CLI thất bại (exit {completed.returncode}): {completed.stderr or completed.stdout}"
            )
        print(f"PASS nạp Supabase Cloud qua Supabase CLI: đã upsert {len(rows)} bản ghi Hà Nội.")
        return

    raise RuntimeError(
        "Chưa tìm thấy DATABASE_URL (trong python-services/.env), SUPABASE_SECRET_KEY (trong .env) hoặc dự án Supabase CLI đã link. "
        "Dữ liệu chuẩn hóa đã sẵn sàng tại python-services/data/demographics-hanoi-v1/normalized_hanoi.csv."
    )


def main() -> int:
    parser = argparse.ArgumentParser(description="ETL Nhân khẩu & Thu nhập đa kỳ (2020–2025) cho Hà Nội")
    parser.add_argument("--dry-run", action="store_true", help="Chuẩn hóa, kiểm định và xuất CSV/JSON (không ghi DB)")
    parser.add_argument("--load", action="store_true", help="Upsert dữ liệu Hà Nội đã kiểm định lên Supabase Cloud")
    parser.add_argument("--dsn", type=str, default=None, help="PostgreSQL connection string (tùy chọn)")
    args = parser.parse_args()

    if not args.dry_run and not args.load:
        args.dry_run = True

    verify_nso_pdf_anchors()
    pre_hanoi_id, post_hanoi_id, communes = load_hanoi_units()
    worldpop = extract_worldpop_commune_series(communes)
    rows, calibration = build_hanoi_records(pre_hanoi_id, post_hanoi_id, communes, worldpop)
    valid_ids = {pre_hanoi_id, post_hanoi_id, *(c.id for c in communes)}
    report = validate_records(rows, valid_ids, calibration)
    write_outputs(rows, report)

    if report["issues_count"] > 0:
        print(f"FAIL kiểm định: có {report['issues_count']} lỗi.", file=sys.stderr)
        for item in report["issues"][:10]:
            print("  -", item, file=sys.stderr)
        return 1

    print(
        f"PASS kiểm định Hà Nội 2020–2025: {report['total_rows']} bản ghi, "
        f"{report['distinct_admin_units']} đơn vị (2 bản cấp Thành phố + 126 phường/xã), 0 lỗi."
    )

    if args.load:
        upsert_to_cloud(rows, args.dsn)
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
