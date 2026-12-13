"""Shared metro definitions, 6-sector POI taxonomy, and geometry helpers for WebGIS ETL.

Single source of truth reused by:
- ``etl.pois_osm_geofabrik`` (multi-city, multi-sector POI extraction from Geofabrik OSM PBF)
- ``etl.demographics_metro`` (multi-city WorldPop R2025A + NSO calibrated SAE series)
- ``etl.h3_market_grid`` (compact Res 6-10 multi-metric H3 grid with zero-filled Res 7-8 coverage)
"""

from __future__ import annotations

import json
import re
import unicodedata
import zipfile
from dataclasses import dataclass
from pathlib import Path
from typing import Any

from shapely.geometry import MultiPolygon
from shapely.ops import unary_union

from .admin_boundaries import (
    POST2025_GEOJSON_ZIP_URL,
    POST2025_UNITS_URL,
    VALID_POST2025,
    download_cached,
    parse_geojson_feature_geom,
    stable_uuid,
)

SERVICE_ROOT = Path(__file__).resolve().parents[1]
REPO_ROOT = SERVICE_ROOT.parent
CACHE_ROOT = SERVICE_ROOT / ".cache"
ADMIN_CACHE = CACHE_ROOT / "admin_boundaries"


@dataclass(frozen=True)
class MetroConfig:
    code: str
    slug: str
    name: str
    expected_wards: int
    ancestor_codes: tuple[str, ...]
    cbd_lon_lat: tuple[float, float]
    worldpop_bbox: tuple[float, float, float, float]  # (west, south, east, north)


METRO_CONFIGS: dict[str, MetroConfig] = {
    "01": MetroConfig(
        code="01",
        slug="hanoi",
        name="Thành phố Hà Nội",
        expected_wards=126,
        ancestor_codes=("01",),
        cbd_lon_lat=(105.8480, 21.0285),
        worldpop_bbox=(105.24, 20.50, 106.06, 21.43),
    ),
    "48": MetroConfig(
        code="48",
        slug="danang",
        name="Thành phố Đà Nẵng",
        expected_wards=94,
        ancestor_codes=("48", "49"),  # Đà Nẵng + Quảng Nam
        cbd_lon_lat=(108.2208, 16.0678),
        # Mainland + Cù Lao Chàm (excludes far offshore Hoàng Sa archipelago from WorldPop raster crop)
        worldpop_bbox=(107.18, 14.90, 108.80, 16.25),
    ),
    "79": MetroConfig(
        code="79",
        slug="hcmc",
        name="Thành phố Hồ Chí Minh",
        expected_wards=168,
        ancestor_codes=("79", "74", "77"),  # TP.HCM + Bình Dương + Bà Rịa - Vũng Tàu
        cbd_lon_lat=(106.7009, 10.7769),
        # Covers TP.HCM, Bình Dương, BR-VT mainland & Côn Đảo
        worldpop_bbox=(106.10, 8.55, 107.65, 11.55),
    ),
}

DEFAULT_METRO_CODES: tuple[str, ...] = ("01", "48", "79")

# 6-sector taxonomy aligned with frontend POI & H3 metric definitions.
SECTOR_ORDER: tuple[str, ...] = ("fnb", "retail", "health", "finance", "education", "anchor")

SECTOR_LABELS_VI: dict[str, str] = {
    "fnb": "Ẩm thực & Đồ uống",
    "retail": "Bán lẻ & Tiêu dùng",
    "health": "Y tế & Sức khỏe",
    "finance": "Ngân hàng & Tài chính",
    "education": "Giáo dục & Đào tạo",
    "anchor": "Văn phòng, Lưu trú & Giao thông",
}

H3_COMPACT_RESOLUTIONS: tuple[int, ...] = (6, 7, 8, 9, 10)
H3_ZERO_FILL_RESOLUTIONS: tuple[int, ...] = (7, 8)


@dataclass(frozen=True)
class MetroWard:
    id: str
    code: str
    name: str
    province_code: str
    province_name: str
    kind: str  # 'Phường', 'Xã', or 'Đặc khu'
    geom: MultiPolygon


def normalize_vi(text: str) -> str:
    """Lowercase, strip Vietnamese diacritics, and collapse whitespace."""
    text = text.replace("đ", "d").replace("Đ", "D")
    decomposed = unicodedata.normalize("NFD", text)
    stripped = "".join(ch for ch in decomposed if unicodedata.category(ch) != "Mn")
    return re.sub(r"\s+", " ", stripped.lower()).strip()


def load_metro_units(
    province_codes: tuple[str, ...] = DEFAULT_METRO_CODES,
) -> tuple[dict[str, MultiPolygon], list[MetroWard]]:
    """Load post-2025 province polygons and child ward/commune polygons for selected metro codes."""
    targets = tuple(str(c).zfill(2) for c in province_codes)
    units_json = download_cached(POST2025_UNITS_URL, ADMIN_CACHE / "vn_units_post2025.json")
    geojson_zip = download_cached(POST2025_GEOJSON_ZIP_URL, ADMIN_CACHE / "vn_provinces_wards_geojson.zip")

    meta = json.loads(units_json.read_text(encoding="utf-8"))
    ward_meta: dict[str, tuple[str, str, str]] = {}  # ward_code -> (prov_code, prov_name, ward_full_name)
    for province in meta:
        pcode = str(province["Code"]).zfill(2)
        if pcode not in targets:
            continue
        pname = str(province.get("FullName") or province.get("Name") or pcode).strip()
        for ward in province.get("Wards", []):
            wcode = str(ward["Code"]).zfill(5)
            wname = str(ward.get("FullName") or ward.get("Name") or wcode).strip()
            ward_meta[wcode] = (pcode, pname, wname)

    province_geoms: dict[str, MultiPolygon] = {}
    wards: list[MetroWard] = []
    with zipfile.ZipFile(geojson_zip, "r") as zf:
        for entry in sorted(zf.namelist()):
            if not entry.endswith(".geojson") or entry.startswith("__MACOSX") or "__MACOSX" in entry:
                continue
            if "/wards/" not in entry:
                pcode = Path(entry).stem.split("_")[0].zfill(2)
                if pcode not in targets:
                    continue
                props, geom = parse_geojson_feature_geom(json.loads(zf.read(entry).decode("utf-8")))
                code = str(props.get("code") or pcode).zfill(2)
                if code in targets:
                    province_geoms[code] = geom
                continue

            parent_code = Path(entry).parts[-3].split("_")[0].zfill(2)
            if parent_code not in targets:
                continue
            props, geom = parse_geojson_feature_geom(json.loads(zf.read(entry).decode("utf-8")))
            wcode = str(props.get("code") or Path(entry).stem.split("_")[0]).zfill(5)
            pcode, pname, wname = ward_meta.get(
                wcode,
                (parent_code, METRO_CONFIGS[parent_code].name if parent_code in METRO_CONFIGS else parent_code, str(props.get("fullName") or props.get("name") or wcode)),
            )
            low = wname.lower()
            kind = "Phường" if low.startswith("phường") else ("Đặc khu" if low.startswith("đặc khu") else "Xã")
            wards.append(
                MetroWard(
                    id=stable_uuid("admin_unit", "commune", wcode, VALID_POST2025),
                    code=wcode,
                    name=wname,
                    province_code=pcode,
                    province_name=pname,
                    kind=kind,
                    geom=geom,
                )
            )

    for code in targets:
        if code not in province_geoms:
            child_geoms = [w.geom for w in wards if w.province_code == code]
            if not child_geoms:
                raise RuntimeError(f"Không tìm thấy ranh giới cho tỉnh/thành mã {code}.")
            merged = unary_union(child_geoms)
            province_geoms[code] = merged if isinstance(merged, MultiPolygon) else MultiPolygon([merged])

    return province_geoms, wards


# --- Deterministic OSM Tag + Name Classifier for 6 Sectors ---

_FNB_EXCLUDE = (
    r"circle ?k", r"family ?mart", r"7[- ]?eleven", r"ministop", r"gs25", r"b'?s ?mart",
    r"vinmart", r"winmart", r"co\.?op ?(mart|food)", r"bach hoa", r"sieu thi", r"tap hoa",
    r"cay xang", r"nha thuoc", r"^cho\b", r"\bnha dan\b", r"karaoke", r"\bwm ?\+", r"^\[block\]",
)

_FNB_NAME_RULES: tuple[tuple[str, tuple[str, ...]], ...] = (
    ("Đồ ăn nhanh", (r"\bkfc\b", r"lotteria", r"mc ?donald", r"jollibee", r"burger", r"popeyes",
                     r"texas chicken", r"pizza", r"domino", r"fast ?food", r"\bga ran\b", r"subway")),
    ("Quán cà phê", (r"\bca ?phe\b", r"\bcafe\b", r"\bcaffe\b", r"coffee", r"highlands", r"starbucks",
                     r"cong ca phe", r"phuc long", r"trung nguyen", r"\bespresso\b", r"katinat", r"the coffee house")),
    ("Trà sữa & đồ uống", (r"tra sua", r"milk ?tea", r"bubble", r"boba", r"\btea\b", r"\btra\b", r"nuoc ep",
                           r"sinh to", r"juice", r"smoothie", r"gong cha", r"koi the", r"tocotoco",
                           r"ding tea", r"mixue", r"nuoc mia", r"\bdo uong\b", r"giai khat", r"phe la", r"chago")),
    ("Tiệm bánh", (r"bakery", r"banh ngot", r"tiem banh", r"\bcake", r"patisserie", r"boulangerie",
                   r"bread", r"abc bakery", r"tous les jours", r"paris baguette", r"\bbanh kem\b", r"banh sinh nhat")),
    ("Kem & tráng miệng", (r"\bkem\b", r"ice ?cream", r"gelato", r"\bche\b", r"sua chua", r"yogurt",
                           r"dessert", r"trang mieng", r"baskin", r"swensen")),
    ("Bar/Pub", (r"\bbar\b", r"\bpub\b", r"\bbeer\b", r"\bbia\b", r"brewery", r"\bclub\b", r"lounge",
                 r"\bwine\b", r"ruou", r"tavern")),
    ("Nhà hàng", (r"nha hang", r"restaurant", r"\blau\b", r"buffet", r"nuong", r"\bbbq\b", r"hai san",
                  r"sushi", r"steak", r"bistro", r"dimsum", r"dim sum", r"\bgrill\b", r"\bdining\b",
                  r"hotpot", r"\bhot pot\b", r"\bquan nhau\b")),
    ("Quán ăn bình dân", (r"\bquan\b", r"\bpho\b", r"\bbun\b", r"\bcom\b", r"\bmien\b", r"\bchao\b",
                          r"\bxoi\b", r"banh mi", r"hu tieu", r"\bmi\b", r"\bbanh cuon\b", r"\bnem\b",
                          r"\bga\b", r"\bvit\b", r"\bngan\b", r"\boc\b", r"\bbanh\b", r"an vat",
                          r"\bdo an\b", r"\bbep\b", r"\bnoodle", r"\bkitchen\b", r"\bfood\b", r"\beatery\b")),
)


def _match_any(norm_name: str, patterns: tuple[str, ...]) -> bool:
    return any(re.search(pat, norm_name) for pat in patterns)


def classify_osm_poi(name: str, tags: dict[str, str]) -> tuple[str, str] | None:
    """Map an OSM object's tags & name into ``(sector, category)`` or ``None`` if out of scope.

    Strict rule: only classify objects with explicit OSM business/amenity/infrastructure tags.
    Never invent speculative classifications for untagged residential/placeholder objects.
    """
    amenity = (tags.get("amenity") or "").strip().lower()
    shop = (tags.get("shop") or "").strip().lower()
    healthcare = (tags.get("healthcare") or "").strip().lower()
    tourism = (tags.get("tourism") or "").strip().lower()
    office = (tags.get("office") or "").strip().lower()
    leisure = (tags.get("leisure") or "").strip().lower()
    railway = (tags.get("railway") or "").strip().lower()
    public_transport = (tags.get("public_transport") or "").strip().lower()
    aeroway = (tags.get("aeroway") or "").strip().lower()
    building = (tags.get("building") or "").strip().lower()
    cuisine = (tags.get("cuisine") or "").strip().lower()
    norm = normalize_vi(name)

    # 1. Health (checked before general shops/amenities so pharmacies & clinics are never misfiled)
    if amenity == "pharmacy" or shop == "chemist" or healthcare == "pharmacy":
        return "health", "Nhà thuốc"
    if amenity == "hospital" or healthcare == "hospital":
        return "health", "Bệnh viện"
    if amenity == "dentist" or healthcare == "dentist":
        return "health", "Nha khoa"
    if amenity in ("clinic", "doctors") or healthcare in ("clinic", "doctor", "centre", "laboratory", "optometrist", "physiotherapist", "rehabilitation"):
        return "health", "Phòng khám"
    if shop in ("beauty", "massage", "cosmetics") or leisure == "spa" or (
        amenity == "spa" or (shop == "hairdresser" and _match_any(norm, (r"\bspa\b", r"tham my", r"clinic")))
    ):
        return "health", "Spa & Thẩm mỹ"

    # 2. Finance
    if amenity == "bank":
        return "finance", "Ngân hàng"
    if amenity == "atm":
        return "finance", "Cây ATM"

    # 3. Education
    if amenity in ("university", "college"):
        return "education", "Đại học & Cao đẳng"
    if amenity in ("school", "kindergarten"):
        return "education", "Trường học"
    if amenity in ("language_school", "training", "music_school", "prep_school", "driving_school"):
        return "education", "Trung tâm đào tạo"

    # 4. Retail (before F&B so convenience/supermarket chains are captured cleanly in retail)
    if shop == "convenience" or _match_any(norm, (r"circle ?k", r"family ?mart", r"7[- ]?eleven", r"ministop", r"\bgs25\b", r"winmart\+", r"\bwm ?\+")):
        if shop or amenity:
            return "retail", "Cửa hàng tiện lợi"
    if shop in ("mall", "department_store"):
        return "retail", "Trung tâm thương mại"
    if shop in ("supermarket", "hypermarket", "wholesale"):
        return "retail", "Siêu thị & Mini-mart"
    if amenity == "marketplace" or shop == "greengrocer":
        return "retail", "Chợ truyền thống"
    if shop in ("clothes", "shoes", "fashion", "bag", "jewelry", "watches", "boutique", "perfumery", "optician"):
        return "retail", "Thời trang & Mỹ phẩm"
    if shop in ("electronics", "mobile_phone", "computer", "appliance", "furniture", "hardware", "houseware", "doityourself", "interior_decoration"):
        return "retail", "Điện máy & Gia dụng"

    # 5. F&B (aligned 1-to-1 with existing 8 Hà Nội F&B category labels)
    is_fnb_tag = amenity in ("restaurant", "cafe", "fast_food", "bar", "pub", "biergarten", "food_court", "ice_cream", "nightclub") or shop in (
        "bakery", "pastry", "coffee", "tea", "beverages", "ice_cream", "confectionery"
    )
    if is_fnb_tag and not _match_any(norm, _FNB_EXCLUDE):
        for cat, patterns in _FNB_NAME_RULES:
            if _match_any(norm, patterns):
                return "fnb", cat
        if shop in ("bakery", "pastry", "confectionery"):
            return "fnb", "Tiệm bánh"
        if amenity == "ice_cream" or shop == "ice_cream":
            return "fnb", "Kem & tráng miệng"
        if amenity == "fast_food":
            return "fnb", "Đồ ăn nhanh"
        if amenity in ("bar", "pub", "biergarten", "nightclub"):
            return "fnb", "Bar/Pub"
        if shop in ("tea", "beverages") or "bubble_tea" in cuisine or "tea" in cuisine:
            return "fnb", "Trà sữa & đồ uống"
        if amenity == "cafe" or shop == "coffee" or "coffee" in cuisine:
            return "fnb", "Quán cà phê"
        if amenity in ("restaurant", "food_court"):
            return "fnb", "Nhà hàng"
        return "fnb", "Quán ăn bình dân"

    # 6. Anchor (Demand generators: offices, hotels, transit hubs, fuel stations, parks)
    if amenity == "fuel":
        return "anchor", "Trạm xăng"
    if tourism in ("hotel", "hostel", "motel", "guest_house", "resort", "apartment", "chalet"):
        return "anchor", "Khách sạn & Lưu trú"
    if (
        amenity in ("bus_station", "ferry_terminal")
        or railway in ("station", "subway_entrance")
        or public_transport == "station"
        or aeroway == "aerodrome"
    ):
        return "anchor", "Ga & Bến xe"
    if office in ("company", "corporate", "coworking", "it", "financial", "insurance", "telecommunication", "estate_agent", "commercial", "government") or (
        building == "office" and name
    ):
        return "anchor", "Tòa nhà văn phòng"
    if leisure in ("park", "water_park", "theme_park", "stadium", "sports_centre", "fitness_centre") or amenity == "cinema":
        return "anchor", "Công viên & Giải trí"

    return None


def compact_osm_attributes(
    tags: dict[str, str],
    *,
    osm_id: str,
    province_code: str,
    fetched_at: str,
) -> dict[str, Any]:
    """Build a compact JSONB attributes dict (omits empty/null keys & repeated boilerplate)."""
    housenumber = (tags.get("addr:housenumber") or "").strip()
    street = (tags.get("addr:street") or "").strip()
    full_addr = (tags.get("addr:full") or "").strip()
    if full_addr:
        address = full_addr
    else:
        address = " ".join(part for part in (housenumber, street) if part)

    attrs: dict[str, Any] = {
        "osm_id": osm_id,
        "province_code": province_code,
        "fetched_at": fetched_at,
    }
    if address:
        attrs["address"] = address
    if housenumber:
        attrs["housenumber"] = housenumber
    if street:
        attrs["street"] = street
    brand = (tags.get("brand") or tags.get("operator") or "").strip()
    if brand:
        attrs["brand"] = brand
    opening = (tags.get("opening_hours") or "").strip()
    if opening:
        attrs["opening_hours"] = opening
    phone = (tags.get("phone") or tags.get("contact:phone") or "").strip()
    if phone:
        attrs["phone"] = phone
    return attrs
