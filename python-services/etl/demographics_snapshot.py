"""Collect, normalize, validate and safely stage demographics snapshot v1."""

from __future__ import annotations

import argparse
import csv
import hashlib
import json
import os
import re
import sys
import unicodedata
import urllib.error
import urllib.parse
import urllib.request
import uuid
from collections import Counter, defaultdict
from datetime import UTC, datetime
from decimal import Decimal, InvalidOperation
from pathlib import Path
from typing import Any

try:
    import pymupdf
except ImportError as exc:
    raise SystemExit("Cần PyMuPDF: cài dependency trong python-services/pyproject.toml.") from exc

if hasattr(sys.stdout, "reconfigure"):
    sys.stdout.reconfigure(encoding="utf-8")
if hasattr(sys.stderr, "reconfigure"):
    sys.stderr.reconfigure(encoding="utf-8")

ROOT = Path(__file__).resolve().parents[2]
SNAPSHOT = ROOT / "python-services" / "data" / "demographics-snapshot-v1"
RAW = SNAPSHOT / "raw"
NORMALIZED = SNAPSHOT / "normalized.csv"
UNMATCHED = SNAPSHOT / "unmatched.csv"
MANIFEST = SNAPSHOT / "manifest.json"
VALIDATION = SNAPSHOT / "validation-report.json"
DRY_RUN = SNAPSHOT / "dry-run-report.json"
IMPORT_VERIFICATION = SNAPSHOT / "import-verification-report.json"
RECEIPT = SNAPSHOT / "import-receipt.json"
IMPORT_PLAN = SNAPSHOT / "import-plan.json"
SOURCE_NS = uuid.UUID("f287a550-835c-4595-8dbd-6c570e3eed24")
FIELDS = [
    "id", "admin_unit_id", "period_start", "period_end", "source",
    "population", "households", "income_per_capita_monthly_vnd",
]
SOURCE = {
    "communes": {
        "file": "xa.csv",
        "url": "https://raw.githubusercontent.com/HuyChuong/vietnam-administrative-units/main/data/xa.csv",
        "license": "CC BY 4.0; attribution: Địa Chỉ Việt / HuyChuong",
    },
    "province_book": {
        "file": "nso-ktxh-63-tinh-2024.pdf",
        "url": "https://www.nso.gov.vn/wp-content/uploads/2025/11/Sach-KT-XH-63-tinh-TP-2024.-PDF.pdf",
        "license": "NSO publication; retain attribution, redistribution terms not asserted",
    },
    "yearbook_2025": {
        "file": "nso-nien-giam-2025.pdf",
        "url": "https://www.nso.gov.vn/wp-content/uploads/2026/07/NG-TOAN-QUOC-2025.pdf",
        "license": "NSO publication; retain attribution, redistribution terms not asserted",
    },
    "midterm_2024": {
        "file": "nso-midterm-census-2024.pdf",
        "url": "https://www.nso.gov.vn/wp-content/uploads/2024/12/Dieu-tra-Dan-so-giua-ky-2024-31.12-2.pdf",
        "license": "NSO publication; retain attribution, redistribution terms not asserted",
    },
    "midterm_article": {
        "file": "nso-midterm-census-2024.html",
        "url": "https://www.nso.gov.vn/default/2024/12/ket-qua-chu-yeu-dieu-tra-dan-so-va-nha-o-giua-ky-thoi-diem-0-gio-01-4-2024/",
        "license": "NSO website; cite the source when reused",
    },
}
SOURCE_POP_NEW = "Địa Chỉ Việt (HuyChuong/vietnam-administrative-units), xa.csv; quy mô dân số từ đề án sắp xếp xã 2025, ước tính, không phải điều tra dân số; CC BY 4.0"
SOURCE_POP_NEW_PROVINCE = "Tổng hợp từ quy mô dân số xã/phường trong đề án sắp xếp 2025 (Địa Chỉ Việt, CC BY 4.0); tổng tỉnh chỉ tạo khi toàn bộ xã có số liệu"
SOURCE_POP_OLD = "Cục Thống kê, Niên giám thống kê 2025, bảng Dân số trung bình phân theo địa phương; nghìn người đổi sang người"
SOURCE_INCOME = "Cục Thống kê, Tư liệu kinh tế - xã hội 63 tỉnh, thành phố 2020-2024, chỉ tiêu Thu nhập bình quân đầu người một tháng theo giá hiện hành; nghìn đồng đổi sang VND"
SOURCE_HOUSEHOLDS = "Cục Thống kê, Điều tra dân số và nhà ở giữa kỳ 2024, Biểu 3; số hộ tại 01/04/2024"
UA = "webgis-vietnam-demographics-snapshot/1.0"


def now() -> str:
    return datetime.now(UTC).isoformat(timespec="seconds")


def sha256(path: Path) -> str:
    digest = hashlib.sha256()
    with path.open("rb") as stream:
        for chunk in iter(lambda: stream.read(1024 * 1024), b""):
            digest.update(chunk)
    return digest.hexdigest()


def parse_env(path: Path) -> dict[str, str]:
    values: dict[str, str] = {}
    for line in path.read_text(encoding="utf-8").splitlines():
        match = re.match(r"\s*(?:export\s+)?([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*)\s*$", line)
        if not match:
            continue
        value = match.group(2).strip()
        if len(value) >= 2 and value[0] == value[-1] and value[0] in "\"'":
            value = value[1:-1]
        else:
            value = re.sub(r"\s+#.*$", "", value).strip()
        values[match.group(1)] = value
    return values


def supabase_config() -> tuple[str, str]:
    env_path = ROOT / ".env"
    env = parse_env(env_path)
    url, key = env.get("SUPABASE_URL", "").strip(), env.get("SUPABASE_SECRET_KEY", "").strip()
    if not url or not key:
        raise RuntimeError("Thiếu SUPABASE_URL hoặc SUPABASE_SECRET_KEY trong .env.")
    if urllib.parse.urlparse(url).scheme != "https":
        raise RuntimeError("SUPABASE_URL phải là HTTPS.")
    return url.rstrip("/"), key


def api_request(path: str, *, method: str = "GET", body: Any = None, start: int | None = None, end: int | None = None) -> tuple[Any, int, str | None]:
    url, key = supabase_config()
    headers = {"apikey": key, "Authorization": f"Bearer {key}", "User-Agent": UA}
    if body is not None:
        headers["Content-Type"] = "application/json"
        headers["Prefer"] = "return=representation"
    if method == "DELETE":
        headers["Prefer"] = "return=representation"
    if start is not None and end is not None:
        headers["Range"] = f"{start}-{end}"
        headers["Prefer"] = "count=exact"
    payload = json.dumps(body, ensure_ascii=False).encode("utf-8") if body is not None else None
    req = urllib.request.Request(f"{url}/rest/v1/{path}", data=payload, headers=headers, method=method)
    try:
        with urllib.request.urlopen(req, timeout=45) as response:
            raw = response.read()
            return (json.loads(raw) if raw else None, response.status, response.headers.get("Content-Range"))
    except urllib.error.HTTPError as exc:
        # PostgREST's structured error identifies schema/data failures; redact the key before reporting it.
        try:
            payload = json.loads(exc.read(4096).decode("utf-8", errors="replace"))
            detail = "; ".join(str(payload.get(field, "")) for field in ("code", "message", "details", "hint") if payload.get(field))
        except (ValueError, AttributeError):
            detail = ""
        secret = parse_env(ROOT / ".env").get("SUPABASE_SECRET_KEY", "")
        if secret:
            detail = detail.replace(secret, "[REDACTED]")
        raise RuntimeError(f"Supabase Data API trả HTTP {exc.code}" + (f" ({detail[:800]})" if detail else ".")) from None
    except (urllib.error.URLError, TimeoutError) as exc:
        raise RuntimeError(f"Không kết nối được Supabase Data API ({type(exc).__name__}).") from None


def fetch_table(table: str, select: str) -> tuple[list[dict[str, Any]], int]:
    query = urllib.parse.urlencode({"select": select, "order": "id.asc"})
    page_size, offset, rows, exact_count = 1000, 0, [], None
    while exact_count is None or offset < exact_count:
        data, status, content_range = api_request(f"{table}?{query}", start=offset, end=offset + page_size - 1)
        if status not in (200, 206) or not isinstance(data, list):
            raise RuntimeError(f"Đọc {table} thất bại (HTTP {status}).")
        rows.extend(data)
        if content_range and "/" in content_range:
            count_text = content_range.rsplit("/", 1)[1]
            exact_count = int(count_text) if count_text != "*" else None
        if len(data) < page_size:
            if exact_count is None:
                exact_count = offset + len(data)
            break
        offset += len(data)
    return rows, exact_count or 0


def collect(refresh: bool) -> int:
    RAW.mkdir(parents=True, exist_ok=True)
    report: dict[str, Any] = {"collected_at": now(), "sources": {}}
    for source_id, item in SOURCE.items():
        target = RAW / item["file"]
        status = "cached" if target.exists() and target.stat().st_size > 0 and not refresh else "failed"
        error = None
        if status != "cached":
            partial = target.with_suffix(target.suffix + ".part")
            try:
                request = urllib.request.Request(item["url"], headers={"User-Agent": UA})
                with urllib.request.urlopen(request, timeout=120) as response, partial.open("wb") as output:
                    while chunk := response.read(1024 * 256):
                        output.write(chunk)
                partial.replace(target)
                status = "downloaded"
            except Exception as exc:  # Continue other source downloads independently.
                partial.unlink(missing_ok=True)
                error = type(exc).__name__
        entry: dict[str, Any] = {"url": item["url"], "license_or_terms": item["license"], "status": status}
        if target.exists() and target.stat().st_size:
            entry.update({"bytes": target.stat().st_size, "sha256": sha256(target)})
        if error:
            entry["error"] = error
        report["sources"][source_id] = entry
        print(f"{'PASS' if status in ('cached', 'downloaded') else 'FAIL'} collect {source_id}: {status}{' (' + error + ')' if error else ''}")
    SNAPSHOT.mkdir(parents=True, exist_ok=True)
    (SNAPSHOT / "collection-report.json").write_text(json.dumps(report, ensure_ascii=False, indent=2), encoding="utf-8")
    return 0 if any(item["status"] in ("cached", "downloaded") for item in report["sources"].values()) else 1


def normalize_label(value: str) -> str:
    value = unicodedata.normalize("NFD", value.strip().casefold().replace("đ", "d"))
    value = "".join(char for char in value if unicodedata.category(char) != "Mn")
    value = re.sub(r"^(tinh|thanh pho|tp)\.?\s*", "", value)
    value = re.sub(r"[^a-z0-9]+", " ", value)
    value = re.sub(r"\s+", " ", value).strip()
    return "thua thien hue" if value == "hue" else value


def parse_range(value: str) -> tuple[str, str | None]:
    match = re.search(r"(?:\[|\()\s*['\"]?(\d{4}-\d{2}-\d{2})['\"]?\s*,\s*['\"]?(\d{4}-\d{2}-\d{2})?", value or "")
    if not match:
        return "0001-01-01", None
    return match.group(1), match.group(2)


def valid_at(row: dict[str, Any], day: str) -> bool:
    start, end = parse_range(str(row.get("valid_during", "")))
    return start <= day and (end is None or day < end)


def index_units(rows: list[dict[str, Any]]) -> tuple[dict[tuple[str, str], list[dict[str, Any]]], dict[str, dict[str, Any]]]:
    by_code: dict[tuple[str, str], list[dict[str, Any]]] = defaultdict(list)
    by_id = {}
    for row in rows:
        by_code[(str(row["level"]), str(row["code"]).strip())].append(row)
        by_id[str(row["id"])] = row
    return by_code, by_id


def find_unit(rows: list[dict[str, Any]], name: str, day: str) -> dict[str, Any] | None:
    key = normalize_label(name)
    found = [row for row in rows if row["level"] == "province" and normalize_label(str(row["name"])) == key and valid_at(row, day)]
    return found[0] if len(found) == 1 else None


def period(year: int) -> tuple[str, str]:
    return f"{year:04d}-01-01", f"{year + 1:04d}-01-01"


def parse_decimal(value: str) -> float | None:
    value = value.strip().replace(" ", "")
    if not value:
        return None
    if "," in value:
        value = value.replace(".", "").replace(",", ".")
    try:
        return float(value)
    except ValueError:
        return None


def is_integer_text(value: str) -> bool:
    return bool(re.fullmatch(r"\d{1,3}(?:\.\d{3})*|\d+", value.strip()))


def business_id(unit_id: str, start: str, end: str, source: str) -> str:
    return str(uuid.uuid5(SOURCE_NS, "::".join((unit_id, start, end, source))))


def add_record(output: list[dict[str, Any]], unit: dict[str, Any], start: str, end: str, source: str, **metrics: Any) -> None:
    row = {"admin_unit_id": str(unit["id"]), "period_start": start, "period_end": end, "source": source,
           "population": metrics.get("population"), "households": metrics.get("households"),
           "income_per_capita_monthly_vnd": metrics.get("income_per_capita_monthly_vnd")}
    row["id"] = business_id(row["admin_unit_id"], start, end, source)
    output.append(row)


def extract_source_a(units: list[dict[str, Any]], by_code: dict[tuple[str, str], list[dict[str, Any]]], output: list[dict[str, Any]], unmatched: list[dict[str, str]]) -> dict[str, int]:
    counts: Counter[str] = Counter()
    province_totals: dict[str, dict[str, Any]] = defaultdict(lambda: {"children": 0, "known": 0, "population": 0, "name": ""})
    by_id = {str(row["id"]): row for row in units}
    with (RAW / SOURCE["communes"]["file"]).open(encoding="utf-8-sig", newline="") as stream:
        for item in csv.DictReader(stream):
            code, parent_code = item["ma_xa"].strip(), item["ma_tinh"].strip()
            matches = [row for row in by_code.get(("commune", code), []) if valid_at(row, "2025-07-01")]
            parent_matches = [row for row in by_code.get(("province", parent_code), []) if valid_at(row, "2025-07-01")]
            unit = matches[0] if len(matches) == 1 else None
            if not unit or len(parent_matches) != 1 or str(unit.get("parent_id")) != str(parent_matches[0]["id"]):
                unmatched.append({"source": "communes", "source_code": code, "source_name": item["ten"], "reason": "không khớp duy nhất mã+cấp+cha+hiệu lực 2025-07-01"})
                continue
            parent = parent_matches[0]
            province_totals[str(parent["id"])]["children"] += 1
            province_totals[str(parent["id"])]["name"] = str(parent["name"])
            value = parse_decimal(item.get("quy_mo_dan_so", ""))
            if value is None:
                unmatched.append({"source": "communes", "source_code": code, "source_name": item["ten"], "reason": "nguồn không công bố quy_mo_dan_so"})
                continue
            province_totals[str(parent["id"])]["known"] += 1
            province_totals[str(parent["id"])]["population"] += int(round(value))
            add_record(output, unit, "2025-07-01", "2026-07-01", SOURCE_POP_NEW, population=int(round(value)))
            counts[str(unit["level"])] += 1
    for province_id, total in province_totals.items():
        unit = by_id[province_id]
        if total["children"] == total["known"]:
            add_record(output, unit, "2025-07-01", "2026-07-01", SOURCE_POP_NEW_PROVINCE, population=total["population"])
            counts["province"] += 1
        else:
            unmatched.append({"source": "communes", "source_code": unit.get("code", ""), "source_name": total["name"], "reason": f"không tổng hợp dân số tỉnh: có {total['children'] - total['known']} xã/phường thiếu số liệu"})
    return dict(counts)


def extract_source_c(units: list[dict[str, Any]], output: list[dict[str, Any]], unmatched: list[dict[str, str]]) -> dict[str, int]:
    path = RAW / SOURCE["yearbook_2025"]["file"]
    doc = pymupdf.open(path)
    table_pages: list[str] = []
    active = False
    for page in doc:
        text = page.get_text()
        if "Average population by province" in text and "Nghìn người - Thous. persons" in text:
            active = True
        if active:
            table_pages.append(text)
            if len(table_pages) >= 2:
                break
    counts: Counter[str] = Counter()
    matched_names: set[str] = set()
    years = [2020, 2022, 2023, 2024, 2025]
    for text in table_pages:
        lines = [line.strip() for line in text.splitlines() if line.strip()]
        for i, label in enumerate(lines):
            if not re.search(r"\D", label) or not label[:1].isalpha():
                continue
            unit = find_unit(units, label, "2024-01-01")
            if not unit:
                continue
            vals: list[float] = []
            for candidate in lines[i + 1:i + 7]:
                number = parse_decimal(candidate)
                if number is None:
                    break
                vals.append(number)
            if len(vals) < 5:
                continue
            matched_names.add(str(unit["id"]))
            for year, thousand_people in zip(years[:4], vals[:4], strict=True):
                start, end = period(year)
                add_record(output, unit, start, end, SOURCE_POP_OLD, population=int(round(thousand_people * 1000)))
                counts[str(unit["level"])] += 1
    if len(matched_names) < 60:
        unmatched.append({"source": "yearbook_2025", "source_code": "", "source_name": "bảng dân số tỉnh", "reason": f"chỉ ánh xạ được {len(matched_names)} tỉnh; kiểm tra layout hoặc tên địa bàn"})
    return dict(counts)


def extract_source_b(units: list[dict[str, Any]], output: list[dict[str, Any]], unmatched: list[dict[str, str]]) -> dict[str, int]:
    doc = pymupdf.open(RAW / SOURCE["province_book"]["file"])
    counts: Counter[str] = Counter()
    matched: set[str] = set()
    years = [2020, 2021, 2022, 2023, 2024]
    marker = "Thu nhập bình quân đầu người một tháng"
    for page in doc:
        text = page.get_text()
        if marker not in text:
            continue
        title = next((line for line in text.splitlines() if "chỉ tiêu kinh tế - xã hội chủ yếu của" in line), "")
        province_name = title.rsplit("của", 1)[-1].strip() if "của" in title else ""
        unit = find_unit(units, province_name, "2024-01-01")
        if not unit:
            unmatched.append({"source": "province_book", "source_code": "", "source_name": province_name or f"PDF page {page.number + 1}", "reason": "không ánh xạ duy nhất được tên tỉnh cấp tỉnh hiệu lực 2024"})
            continue
        lines = [line.strip() for line in text.splitlines()]
        marker_index = next(i for i, line in enumerate(lines) if marker in line)
        values: list[float] = []
        for line in lines[marker_index + 1:marker_index + 30]:
            number = parse_decimal(line)
            if number is not None:
                values.append(number)
                if len(values) == 5:
                    break
        if len(values) != 5:
            unmatched.append({"source": "province_book", "source_code": "", "source_name": province_name, "reason": "không trích được đủ năm giá trị 2020-2024"})
            continue
        matched.add(str(unit["id"]))
        for year, thousand_vnd in zip(years, values, strict=True):
            start, end = period(year)
            add_record(output, unit, start, end, SOURCE_INCOME, income_per_capita_monthly_vnd=int(round(thousand_vnd * 1000)))
            counts[str(unit["level"])] += 1
    if len(matched) < 60:
        unmatched.append({"source": "province_book", "source_code": "", "source_name": "thu nhập bình quân cấp tỉnh", "reason": f"chỉ ánh xạ được {len(matched)} tỉnh"})
    return dict(counts)


def extract_source_d(units: list[dict[str, Any]], output: list[dict[str, Any]], unmatched: list[dict[str, str]]) -> dict[str, int]:
    doc = pymupdf.open(RAW / SOURCE["midterm_2024"]["file"])
    counts: Counter[str] = Counter()
    found_units: set[str] = set()
    active = False
    for page in doc:
        text = page.get_text()
        if "Biểu 3. SỐ HỘ THEO THÀNH THỊ" in text:
            active = True
        if not active:
            continue
        if "Biểu 4." in text:
            break
        lines = [line.strip() for line in text.splitlines() if line.strip()]
        for i, label in enumerate(lines):
            unit = find_unit(units, label, "2024-04-01")
            if not unit:
                continue
            numeric = next((line for line in lines[i + 1:i + 4] if is_integer_text(line)), None)
            if numeric is None:
                continue
            households = int(numeric.replace(".", ""))
            start, end = period(2024)
            add_record(output, unit, start, end, SOURCE_HOUSEHOLDS, households=households)
            found_units.add(str(unit["id"]))
            counts[str(unit["level"])] += 1
    if len(found_units) < 60:
        unmatched.append({"source": "midterm_2024", "source_code": "", "source_name": "Biểu 3 số hộ theo tỉnh", "reason": f"chỉ ánh xạ được {len(found_units)} tỉnh"})
    return dict(counts)


def write_csv(path: Path, rows: list[dict[str, Any]], fields: list[str]) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    with path.open("w", encoding="utf-8-sig", newline="") as stream:
        writer = csv.DictWriter(stream, fieldnames=fields, extrasaction="ignore")
        writer.writeheader()
        writer.writerows(rows)


def normalize() -> int:
    required = [item["file"] for item in (SOURCE["communes"], SOURCE["province_book"], SOURCE["yearbook_2025"], SOURCE["midterm_2024"])]
    missing = [name for name in required if not (RAW / name).is_file()]
    if missing:
        raise RuntimeError("Thiếu raw source: " + ", ".join(missing) + ". Chạy collect trước.")
    SNAPSHOT.mkdir(parents=True, exist_ok=True)
    ref_path = RAW / "admin-units-reference.json"
    if ref_path.exists():
        reference = json.loads(ref_path.read_text(encoding="utf-8"))
        units, expected_count = reference["rows"], reference["exact_count"]
        print("PASS admin_units reference: dùng bản tham chiếu đã đóng băng trong raw.")
    else:
        print("Đang đọc admin_units qua Supabase Data API (phân trang 1.000 dòng).")
        units, expected_count = fetch_table("admin_units", "id,code,name,level,parent_id,valid_during,source")
        ref_path.write_text(json.dumps({"fetched_at": now(), "exact_count": expected_count, "rows_fetched": len(units), "rows": units}, ensure_ascii=False), encoding="utf-8")
    print(f"PASS admin_units: exact count={expected_count}; fetched={len(units)}")
    if len(units) != expected_count or expected_count != 3418:
        raise RuntimeError(f"admin_units chưa đọc đủ: exact count {expected_count}, fetched {len(units)}.")
    by_code, _ = index_units(units)
    normalized: list[dict[str, Any]] = []
    unmatched: list[dict[str, str]] = []
    coverage = {
        "communes": extract_source_a(units, by_code, normalized, unmatched),
        "yearbook_population": extract_source_c(units, normalized, unmatched),
        "province_income": extract_source_b(units, normalized, unmatched),
        "midterm_households": extract_source_d(units, normalized, unmatched),
    }
    write_csv(NORMALIZED, normalized, FIELDS)
    write_csv(UNMATCHED, unmatched, ["source", "source_code", "source_name", "reason"])
    files = {}
    for source_id, item in SOURCE.items():
        path = RAW / item["file"]
        if path.exists():
            files[source_id] = {"url": item["url"], "license_or_terms": item["license"], "bytes": path.stat().st_size, "sha256": sha256(path)}
    manifest = {
        "snapshot": "demographics-snapshot-v1", "created_at": now(), "state": "normalized; freeze after validation",
        "reference": {"table": "public.admin_units", "exact_count": expected_count, "rows_fetched": len(units), "pagination_size": 1000},
        "raw_sources": files,
        "methods": {
            "commune_population": "Match ma_xa to admin_units.code at level=commune, ma_tinh to the valid province parent, and valid_during at 2025-07-01. Store on [2025-07-01, 2026-07-01); population is an estimate from reorganization proposals, not a census. Province totals are summed only when every child commune has a value.",
            "historical_population": "Extract 2020, 2022, 2023, 2024 from the 2025 yearbook provincial table; convert thousand persons to persons; map exact normalized province name, province level and 2024-valid unit. Exclude 2025 because boundary changes occurred mid-year.",
            "income": "Extract each province's published 2020-2024 monthly average income; convert thousand VND to VND; do not aggregate across units.",
            "households": "Extract total household column in Census Table 3 as published by province at 2024-04-01; store on the 2024 annual period with measurement date retained in source label.",
            "unmatched_policy": "Never join by name when source codes are present. PDF tables have no unit code; require one unique exact normalized province name at province level and correct effective date; unresolved rows go to unmatched.csv.",
            "missing_policy": "Do not replace blank population or absent measures with zero. This snapshot stores source-specific rows; other metrics remain NULL.",
        },
        "source_row_counts": coverage,
        "normalization": {"file": "normalized.csv", "rows": len(normalized), "unmatched_file": "unmatched.csv", "unmatched_rows": len(unmatched)},
    }
    MANIFEST.write_text(json.dumps(manifest, ensure_ascii=False, indent=2), encoding="utf-8")
    print(f"PASS normalize: rows={len(normalized)}; unmatched={len(unmatched)}")
    return 0


def load_normalized() -> list[dict[str, Any]]:
    if not NORMALIZED.exists():
        raise RuntimeError("normalized.csv отсутствует; запусти normalize.")
    with NORMALIZED.open(encoding="utf-8-sig", newline="") as stream:
        rows = list(csv.DictReader(stream))
    for row in rows:
        for field in FIELDS[5:]:
            if row[field] == "":
                row[field] = None
    return rows


def validate() -> int:
    rows = load_normalized()
    reference = json.loads((RAW / "admin-units-reference.json").read_text(encoding="utf-8"))["rows"]
    by_id = {str(row["id"]): row for row in reference}
    duplicate_keys: Counter[tuple[str, str, str, str]] = Counter()
    issues: list[dict[str, str]] = []
    coverage: dict[str, Any] = {}
    for row in rows:
        key = (row["admin_unit_id"], row["period_start"], row["period_end"], row["source"])
        duplicate_keys[key] += 1
        unit = by_id.get(row["admin_unit_id"])
        if not unit:
            issues.append({"id": row["id"], "issue": "foreign_key_missing"})
        elif not valid_at(unit, row["period_start"]):
            issues.append({"id": row["id"], "issue": "unit_not_valid_for_period_start"})
        try:
            if row["period_end"] <= row["period_start"]:
                issues.append({"id": row["id"], "issue": "invalid_period"})
        except TypeError:
            issues.append({"id": row["id"], "issue": "invalid_period"})
        if not row["source"]:
            issues.append({"id": row["id"], "issue": "empty_source"})
        for field in FIELDS[5:]:
            value = row[field]
            if value in (None, ""):
                continue
            try:
                if float(value) < 0:
                    issues.append({"id": row["id"], "issue": f"negative_{field}"})
            except ValueError:
                issues.append({"id": row["id"], "issue": f"not_numeric_{field}"})
        source_stats = coverage.setdefault(row["source"], {"rows": 0, "admin_levels": Counter(), "years": Counter(), "population": 0, "households": 0, "income": 0})
        source_stats["rows"] += 1
        if unit:
            source_stats["admin_levels"][unit["level"]] += 1
        source_stats["years"][row["period_start"][:4]] += 1
        for field, key_name in (("population", "population"), ("households", "households"), ("income_per_capita_monthly_vnd", "income")):
            if row[field] not in (None, ""):
                source_stats[key_name] += 1
    for key, count in duplicate_keys.items():
        if count > 1:
            issues.append({"id": "::".join(key), "issue": f"duplicate_business_key_{count}"})
    report = {
        "validated_at": now(), "rows": len(rows), "unique_business_keys": len(duplicate_keys),
        "duplicate_business_keys": sum(1 for count in duplicate_keys.values() if count > 1),
        "foreign_key_issues": sum(issue["issue"] == "foreign_key_missing" for issue in issues),
        "negative_value_issues": sum(issue["issue"].startswith("negative_") for issue in issues),
        "issues": issues, "coverage_by_source": {source: {**stats, "admin_levels": dict(stats["admin_levels"]), "years": dict(stats["years"])} for source, stats in coverage.items()},
        "null_metrics": {field: sum(row[field] in (None, "") for row in rows) for field in FIELDS[5:]},
    }
    VALIDATION.write_text(json.dumps(report, ensure_ascii=False, indent=2), encoding="utf-8")
    if not issues and MANIFEST.exists():
        manifest = json.loads(MANIFEST.read_text(encoding="utf-8"))
        with UNMATCHED.open(encoding="utf-8-sig", newline="") as stream:
            unmatched_count = sum(1 for _ in csv.DictReader(stream))
        manifest["state"] = "validated and frozen"
        manifest["validated_at"] = report["validated_at"]
        manifest["validation"] = {"file": VALIDATION.name, "rows": len(rows), "issues": len(issues), "sha256": sha256(VALIDATION)}
        manifest["normalized"] = {"file": NORMALIZED.name, "rows": len(rows), "sha256": sha256(NORMALIZED)}
        manifest["unmatched"] = {"file": UNMATCHED.name, "rows": unmatched_count, "sha256": sha256(UNMATCHED)}
        MANIFEST.write_text(json.dumps(manifest, ensure_ascii=False, indent=2), encoding="utf-8")
    print(f"{'PASS' if not issues else 'FAIL'} validate: rows={len(rows)}; duplicates={report['duplicate_business_keys']}; issues={len(issues)}")
    return 0 if not issues else 1


def compare_database(rows: list[dict[str, Any]], units: list[dict[str, Any]]) -> tuple[dict[str, Any], list[dict[str, Any]]]:
    current, total = fetch_table("demographics_timeseries", ",".join(FIELDS))
    indexed = {(str(row["admin_unit_id"]), str(row["period_start"]), str(row["period_end"]), str(row["source"])): row for row in current}
    counts = Counter()
    by_source: dict[str, Counter[str]] = defaultdict(Counter)
    by_level: dict[str, Counter[str]] = defaultdict(Counter)
    unit_levels = {str(unit["id"]): str(unit["level"]) for unit in units}
    new_rows: list[dict[str, Any]] = []
    conflicts: list[dict[str, Any]] = []
    comparable = FIELDS[5:]
    for candidate in rows:
        key = (candidate["admin_unit_id"], candidate["period_start"], candidate["period_end"], candidate["source"])
        existing = indexed.get(key)
        if existing is None:
            counts["new"] += 1
            by_source[candidate["source"]]["new"] += 1
            by_level[unit_levels.get(candidate["admin_unit_id"], "unmapped")]["new"] += 1
            new_rows.append(candidate)
        elif all((None if existing.get(field) is None else str(existing.get(field))) == (None if candidate.get(field) in (None, "") else str(candidate.get(field))) for field in comparable):
            counts["unchanged"] += 1
            by_source[candidate["source"]]["unchanged"] += 1
            by_level[unit_levels.get(candidate["admin_unit_id"], "unmapped")]["unchanged"] += 1
        else:
            counts["conflict"] += 1
            by_source[candidate["source"]]["conflict"] += 1
            by_level[unit_levels.get(candidate["admin_unit_id"], "unmapped")]["conflict"] += 1
            conflicts.append({"admin_unit_id": candidate["admin_unit_id"], "period_start": candidate["period_start"], "period_end": candidate["period_end"], "source": candidate["source"], "reason": "same business key, different values"})
    report = {"checked_at": now(), "database_rows_read": total, "snapshot_rows": len(rows), "new": counts["new"], "unchanged": counts["unchanged"], "conflict": counts["conflict"], "insertable": counts["new"], "by_source": {key: dict(value) for key, value in by_source.items()}, "by_admin_level": {key: dict(value) for key, value in by_level.items()}}
    return report, new_rows


def dry_run() -> tuple[dict[str, Any], list[dict[str, Any]]]:
    validation = json.loads(VALIDATION.read_text(encoding="utf-8"))
    if validation["issues"]:
        raise RuntimeError("Validation chưa PASS; không chạy dry-run import.")
    units, unit_count = fetch_table("admin_units", "id,level,code")
    if len(units) != unit_count or unit_count != 3418:
        raise RuntimeError(f"admin_units fetch chưa đầy đủ ({len(units)}/{unit_count}).")
    report, insertable = compare_database(load_normalized(), units)
    report["admin_units_exact_count"] = unit_count
    report["scope"] = "INSERT-only candidates; existing rows are never updated or deleted"
    DRY_RUN.write_text(json.dumps(report, ensure_ascii=False, indent=2), encoding="utf-8")
    print(f"PASS dry-run: new={report['new']}; unchanged={report['unchanged']}; conflicts={report['conflict']}; Cloud writes=0")
    return report, insertable


def import_rows(execute: bool) -> int:
    report, insertable = dry_run()
    snapshot_rows = load_normalized()
    if report["conflict"]:
        raise RuntimeError("Có xung đột business key; dừng, không ghi.")
    if report["snapshot_rows"] != 3983 or report["new"] + report["unchanged"] != 3983:
        raise RuntimeError("Phạm vi import khác snapshot đã duyệt (3.983 bản ghi); dừng, không ghi.")
    if not execute:
        print("PREPARED import: chạy lại với --confirm-cloud-import chỉ sau khi snapshot được duyệt.")
        return 0
    plan_rows = [{"id": str(row["id"]), "source": str(row["source"]), "admin_unit_id": row["admin_unit_id"], "period_start": row["period_start"], "period_end": row["period_end"]} for row in snapshot_rows]
    if IMPORT_PLAN.exists():
        previous_plan = json.loads(IMPORT_PLAN.read_text(encoding="utf-8"))
        if previous_plan.get("rows") != plan_rows:
            raise RuntimeError("Danh sách import-plan tồn tại nhưng không khớp snapshot; dừng.")
    else:
        if report["new"] != 3983 or report["unchanged"] != 0:
            raise RuntimeError("Import mới cần đúng 3.983 dòng mới và 0 dòng đã tồn tại; dừng.")
        IMPORT_PLAN.write_text(json.dumps({"snapshot": "demographics-snapshot-v1", "planned_at": now(), "rows": plan_rows}, ensure_ascii=False, indent=2), encoding="utf-8")

    previous_receipt = json.loads(RECEIPT.read_text(encoding="utf-8")) if RECEIPT.exists() else {}
    inserted = previous_receipt.get("inserted", [])
    uncertain = previous_receipt.get("uncertain_ids", [])
    new_ids = {str(row["id"]) for row in insertable}
    reconciled = [item for item in uncertain if item["id"] not in new_ids]

    def save_state(status: str, uncertain_ids: list[dict[str, str]]) -> None:
        RECEIPT.write_text(json.dumps({"snapshot": "demographics-snapshot-v1", "updated_at": now(), "status": status, "planned_rows": 3983, "confirmed_inserted": len(inserted), "inserted": inserted, "reconciled_present": reconciled, "uncertain_ids": uncertain_ids}, ensure_ascii=False, indent=2), encoding="utf-8")

    save_state("in_progress", [])
    for offset in range(0, len(insertable), 200):
        batch = insertable[offset:offset + 200]
        candidate_ids = [{"id": str(row["id"]), "source": str(row["source"])} for row in batch]
        try:
            data, status, _ = api_request("demographics_timeseries", method="POST", body=batch)
        except Exception:
            save_state("partial_or_ambiguous", candidate_ids)
            raise
        returned = [{"id": str(item["id"]), "source": str(item["source"])} for item in data] if isinstance(data, list) else []
        inserted.extend(returned)
        if status not in (200, 201) or len(returned) != len(batch):
            returned_ids = {item["id"] for item in returned}
            uncertain_ids = [item for item in candidate_ids if item["id"] not in returned_ids]
            save_state("partial_or_ambiguous", uncertain_ids)
            raise RuntimeError(f"INSERT batch {offset // 200 + 1} không trả đủ bản ghi (HTTP {status}); không tự xóa, receipt ghi trạng thái để đối chiếu/tiếp tục.")
        save_state("in_progress", [])
        print(f"PASS import batch {offset // 200 + 1}: inserted={len(returned)}")
    save_state("completed", [])
    print(f"PASS import: inserted={len(inserted)}; reconciled={len(reconciled)}; plan={IMPORT_PLAN.name}; receipt={RECEIPT.name}")
    return 0


def verify_import() -> int:
    snapshot = load_normalized()
    plan = json.loads(IMPORT_PLAN.read_text(encoding="utf-8"))
    expected_ids = {row["id"] for row in plan["rows"]}
    database, database_count = fetch_table("demographics_timeseries", ",".join(FIELDS))
    units, unit_count = fetch_table("admin_units", "id,level")
    unit_levels = {str(unit["id"]): str(unit["level"]) for unit in units}
    expected = {str(row["id"]): row for row in snapshot}
    actual = {str(row["id"]): row for row in database if str(row["id"]) in expected_ids}
    mismatches: list[str] = []
    duplicate_keys: Counter[tuple[str, str, str, str]] = Counter()
    foreign_key_issues = 0
    by_source: dict[str, Counter[str]] = defaultdict(Counter)
    by_level: dict[str, Counter[str]] = defaultdict(Counter)
    by_period: dict[str, Counter[str]] = defaultdict(Counter)
    null_metrics = Counter()
    for row in database:
        if str(row["id"]) not in expected_ids:
            continue
        candidate = expected.get(str(row["id"]))
        if candidate is None:
            mismatches.append(str(row["id"]))
            continue
        for field in FIELDS:
            left, right = row.get(field), candidate.get(field)
            if field in FIELDS[5:]:
                try:
                    left = None if left is None else Decimal(str(left))
                    right = None if right in (None, "") else Decimal(str(right))
                except InvalidOperation:
                    mismatches.append(str(row["id"]))
                    break
            elif left is not None and right is not None:
                left, right = str(left), str(right)
            if left != right:
                mismatches.append(str(row["id"]))
                break
        key = (str(row["admin_unit_id"]), str(row["period_start"]), str(row["period_end"]), str(row["source"]))
        duplicate_keys[key] += 1
        if str(row["admin_unit_id"]) not in unit_levels:
            foreign_key_issues += 1
        source = str(row["source"])
        level = unit_levels.get(str(row["admin_unit_id"]), "unmapped")
        by_source[source]["rows"] += 1
        by_level[level]["rows"] += 1
        by_period[str(row["period_start"])]["rows"] += 1
        for field in FIELDS[5:]:
            metric = "income_per_capita_monthly_vnd" if field == "income_per_capita_monthly_vnd" else field
            if row.get(field) is None:
                null_metrics[metric] += 1
            else:
                by_source[source][metric] += 1
                by_level[level][metric] += 1
                by_period[str(row["period_start"])][metric] += 1
    duplicate_count = sum(count > 1 for count in duplicate_keys.values())
    report = {
        "verified_at": now(), "snapshot": "demographics-snapshot-v1", "database_rows_total": database_count,
        "database_rows_fetched": len(database), "admin_units_exact_count": unit_count,
        "snapshot_rows_expected": len(expected_ids), "snapshot_rows_found": len(actual),
        "missing_ids": sorted(expected_ids - set(actual)), "unexpected_snapshot_ids": sorted(set(actual) - expected_ids),
        "value_mismatch_ids": sorted(set(mismatches)), "duplicate_business_keys": duplicate_count,
        "foreign_key_issues": foreign_key_issues, "by_source": {key: dict(value) for key, value in by_source.items()},
        "by_admin_level": {key: dict(value) for key, value in by_level.items()},
        "by_period": {key: dict(value) for key, value in sorted(by_period.items())},
        "null_metrics": {field: null_metrics[field] for field in FIELDS[5:]},
        "sample_ids_checked": sorted(expected_ids)[:5],
    }
    IMPORT_VERIFICATION.write_text(json.dumps(report, ensure_ascii=False, indent=2), encoding="utf-8")
    passed = len(database) == database_count and database_count == 3983 and unit_count == 3418 and len(actual) == 3983 and not report["missing_ids"] and not report["value_mismatch_ids"] and not duplicate_count and not foreign_key_issues
    print(f"{'PASS' if passed else 'FAIL'} verify-import: snapshot={len(actual)}/{len(expected_ids)}; table={database_count}; duplicates={duplicate_count}; FK issues={foreign_key_issues}; value mismatches={len(set(mismatches))}")
    return 0 if passed else 1


def cleanup_exact(inserted: list[dict[str, str]]) -> None:
    """Rollback only IDs returned by this import invocation, paired with their source."""
    for offset in range(0, len(inserted), 100):
        batch = inserted[offset:offset + 100]
        by_source: dict[str, list[str]] = defaultdict(list)
        for row in batch:
            by_source[row["source"]].append(row["id"])
        for source, ids in by_source.items():
            filters = {"id": f"in.({','.join(ids)})", "source": f"eq.{source}", "select": "id"}
            query = urllib.parse.urlencode(filters)
            deleted, status, _ = api_request(f"demographics_timeseries?{query}", method="DELETE")
            if status not in (200, 204) or (isinstance(deleted, list) and len(deleted) > len(ids)):
                raise RuntimeError("Tự dọn bản ghi của lần import thất bại; cần kiểm tra receipt và ID đã ghi.")
            remaining, _, _ = api_request(f"demographics_timeseries?{query}")
            if remaining:
                raise RuntimeError("Còn ID sau bước tự dọn; cần kiểm tra receipt.")


def self_check() -> None:
    assert normalize_label("TP. Hồ Chí Minh") == normalize_label("Thành phố Hồ Chí Minh")
    assert normalize_label("Huế") == normalize_label("Thừa Thiên Huế")
    assert parse_decimal("8.246,5") == 8246.5
    assert parse_decimal("28146939") == 28146939
    assert valid_at({"valid_during": "[2020-01-01,2025-07-01)"}, "2024-04-01")
    assert not valid_at({"valid_during": "[2020-01-01,2025-07-01)"}, "2025-07-01")
    assert business_id("unit", "2024-01-01", "2025-01-01", "source") == business_id("unit", "2024-01-01", "2025-01-01", "source")


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("command", choices=("collect", "normalize", "validate", "dry-run", "import", "verify-import", "self-check"))
    parser.add_argument("--refresh", action="store_true", help="tải lại raw source thay vì dùng cache")
    parser.add_argument("--confirm-cloud-import", action="store_true", help="xác nhận rõ ràng thao tác INSERT lên Supabase Cloud")
    args = parser.parse_args()
    if args.command == "self-check":
        self_check()
        print("PASS self-check")
        return 0
    if args.command == "collect":
        return collect(args.refresh)
    if args.command == "normalize":
        return normalize()
    if args.command == "validate":
        return validate()
    if args.command == "dry-run":
        dry_run()
        return 0
    if args.command == "import":
        if not args.confirm_cloud_import:
            return import_rows(False)
        print("IMPORT WRITE ENABLED: explicit cloud import flag received")
        return import_rows(True)
    if args.command == "verify-import":
        return verify_import()
    return 2


if __name__ == "__main__":
    try:
        raise SystemExit(main())
    except Exception as exc:
        print(f"FAIL {type(exc).__name__}: {exc}", file=sys.stderr)
        raise SystemExit(1)
