"""Extract named company locations in Hanoi from the Geofabrik OSM snapshot."""

import argparse
import csv
import json
import re
from collections import defaultdict

import osmium
import shapely
from pyproj import Geod

from .pois_osm_geofabrik import download_pbf
from .taxonomy import CACHE_ROOT, REPO_ROOT, load_metro_units, normalize_vi
from .db_env import sql_literal

COMPANY_NAME = re.compile(
    r"\b(cong ty|cty|ctcp|tnhh|doanh nghiep|tap doan|co\.?[,]? ltd|jsc|corporation|company)\b"
)
OFFICES = {"company", "corporate", "it", "telecommunication", "construction_company",
           "insurance", "logistics", "advertising_agency", "estate_agent", "financial",
           "travel_agent", "software", "consulting", "accountant", "architect", "lawyer"}
CACHE = CACHE_ROOT / "hanoi-enterprise-candidates.json"
OUTPUT = REPO_ROOT / "frontend/public/maps/hanoi-enterprises.geojson"
# Reviewed on the 2026-12-12 snapshot. The same site was mapped several times
# with the address appended to the name or different spellings at the same lot.
DUPLICATE_REFS = {
    "node/11775183830", "node/11775194345",  # Điện lực Mỹ Đức
    "node/11774712152", "node/11774766321",  # An Dương
    "node/14275667882",  # Q&T, ô 8-5, lô 8
}

# Some bus stops, apartments and public offices are named after nearby companies.
EXCLUDE_NAME = re.compile(
    r"^(khu |chung cu|mot day nha|truong |vien |hiep hoi|cong doan|ban quan ly|doi quan ly|"
    r"trung tam (ho tro|dich vu va ho tro|tro giup|internet|dich vu tai chinh)|"
    r"phong cong chung|so giao dich|nha mau|bao hiem (xa hoi|tien gui)|nha xuat ban|"
    r"tru so phong |phong giao dich huyen|doan tiep vien|van phong thua phat lai|"
    r"trung tam ha tang mang|trung tam vien thong|van phong 1001|international centre for |"
    r"toa nha |sd building|thong tin nha dat|van phong tu van nha dat|tour information|"
    r"van dien dai loan|chuyen nha tron goi|qpvn$|open bus office|dai ly bao hiem cho )"
)


def classify(row):
    tags = row["tags"]
    name = normalize_vi(row["name"])
    if (len(name) < 3 or ";" in name or EXCLUDE_NAME.search(name)
            or any(k in tags for k in ("highway", "public_transport", "railway", "construction"))
            or any(tags.get(k) == "yes" for k in ("disused", "abandoned", "demolished"))
            or tags.get("landuse") in {"military", "residential"}
            or tags.get("office") in {"government", "union"}
            or tags.get("amenity") not in {None, "consultant"}):
        return None
    if tags.get("shop") or name.startswith(("diem cung cap dich vu", "cua hang", "phong trung bay")):
        return "Cơ sở doanh nghiệp"
    if (tags.get("industrial") or tags.get("landuse") == "industrial"
            or tags.get("building") in {"industrial", "warehouse"}
            or re.match(r"^(nha may|xi nghiep|kho |tong kho)", name)):
        return "Sản xuất và kho vận"
    if tags.get("office") or tags.get("building") == "office" or name.startswith(("van phong", "tru so")):
        return "Văn phòng"
    return "Cơ sở doanh nghiệp"


def candidates(pbf, boundary):
    geom_factory = osmium.geom.WKBFactory()
    shapely.prepare(boundary)
    stream = (osmium.FileProcessor(pbf).with_locations().with_areas()
              .with_filter(osmium.filter.EntityFilter(osmium.osm.NODE | osmium.osm.AREA))
              .with_filter(osmium.filter.KeyFilter("name", "name:vi")))
    for obj in stream:
        tags = obj.tags
        name = (tags.get("name:vi") or tags.get("name") or "").strip()
        office = tags.get("office", "")
        if not name or (office not in OFFICES and not COMPANY_NAME.search(normalize_vi(name))):
            continue
        if obj.is_node():
            if not obj.location.valid():
                continue
            point = shapely.Point(obj.location.lon, obj.location.lat)
            ref = f"node/{obj.id}"
        else:
            try:
                area = shapely.from_wkb(geom_factory.create_multipolygon(obj))
            except (osmium.InvalidLocationError, RuntimeError):
                continue
            point = area.representative_point()
            ref = f"{'way' if obj.from_way() else 'relation'}/{obj.orig_id()}"
        if point.is_empty or not boundary.covers(point):
            continue
        yield {
            "ref": ref, "name": name, "lng": point.x, "lat": point.y,
            "tags": {k: tags[k] for k in (
                "office", "building", "amenity", "shop", "industrial", "landuse", "tourism",
                "addr:full", "addr:street", "addr:housenumber", "disused", "abandoned",
                "construction", "demolished", "highway", "public_transport", "railway",
            ) if k in tags},
        }


def collect():
    pbf = download_pbf(offline=True)
    timestamp = osmium.io.Reader(str(pbf)).header().get("osmosis_replication_timestamp")
    provinces, _ = load_metro_units()
    rows = list(candidates(pbf, provinces["01"]))
    if not timestamp or not rows:
        raise ValueError("Missing snapshot date or company locations")
    CACHE.write_text(json.dumps({"asOf": timestamp[:10], "rows": rows}, ensure_ascii=False), encoding="utf-8")
    print(timestamp, len(rows))


def build():
    data = json.loads(CACHE.read_text(encoding="utf-8"))
    provinces, wards = load_metro_units()
    tree = shapely.STRtree([w.geom for w in wards])
    geod = Geod(ellps="WGS84")
    seen = defaultdict(list)
    features = []
    # Keep the mapped point in preference to the representative point of a nearby area.
    for row in sorted(data["rows"], key=lambda r: (
        not r["ref"].startswith("node/"), not r["tags"].get("addr:street"), r["ref"]
    )):
        if data["asOf"] == "2026-12-12" and row["ref"] in DUPLICATE_REFS:
            continue
        kind = classify(row)
        if not kind:
            continue
        lng, lat = round(row["lng"], 7), round(row["lat"], 7)
        point = shapely.Point(lng, lat)
        matches = tree.query(point, predicate="within")
        if len(matches) != 1 or not provinces["01"].covers(point):
            continue
        ward = wards[matches[0]]
        key = re.sub(r"\W+", "", normalize_vi(row["name"]))
        if any(geod.inv(lng, lat, x, y)[2] <= 120 for x, y in seen[key]):
            continue
        seen[key].append((lng, lat))
        tags = row["tags"]
        address = tags.get("addr:full") or " ".join(
            tags[k] for k in ("addr:housenumber", "addr:street") if tags.get(k)
        )
        if normalize_vi(address) == normalize_vi(row["name"]) or re.fullmatch(r"[A-Za-z0-9+/-]{1,6}", address):
            address = ""
        features.append({
            "type": "Feature", "id": row["ref"],
            "geometry": {"type": "Point", "coordinates": [lng, lat]},
            "properties": {
                "name": row["name"].rstrip(", "), "siteType": kind, "address": address or None,
                "adminUnitId": ward.id, "adminUnitName": ward.name, "asOf": data["asOf"],
                "locationMethod": "node" if row["ref"].startswith("node/") else "point_on_surface",
            },
        })
    if not features or len({f["id"] for f in features}) != len(features):
        raise ValueError("Missing or duplicate enterprise locations")
    metadata = {"type": "FeatureCollection", "source": "© OpenStreetMap contributors · Geofabrik",
                "license": "ODbL 1.0", "asOf": data["asOf"]}
    lines = [json.dumps(f, ensure_ascii=False, separators=(",", ":")) for f in features]
    OUTPUT.write_text(json.dumps(metadata, ensure_ascii=False)[:-1] + ', "features":[\n'
                      + ",\n".join(lines) + "\n]}\n", encoding="utf-8")
    export_csv(features)
    print(len(features), "locations,", len({f["properties"]["adminUnitId"] for f in features}), "wards")


def export_csv(features):
    folder = REPO_ROOT / "output"
    folder.mkdir(exist_ok=True)
    with (folder / "doanh-nghiep-ha-noi.csv").open("w", encoding="utf-8-sig", newline="") as file:
        writer = csv.writer(file)
        writer.writerow(["Tên địa điểm", "Loại địa điểm", "Địa chỉ nguồn", "Phường/xã", "Kinh độ", "Vĩ độ",
                         "Cách xác định vị trí", "Kỳ dữ liệu", "Nguồn © OpenStreetMap contributors (ODbL 1.0)"])
        for feature in features:
            props = feature["properties"]
            cells = [props["name"], props["siteType"], props["address"] or "", props["adminUnitName"]]
            safe = ["'" + s if s.lstrip().startswith(("=", "-", "+", "@")) else s for s in cells]
            method = "Điểm gốc" if props["locationMethod"] == "node" else "Điểm đại diện trong khuôn viên"
            writer.writerow([*safe, *feature["geometry"]["coordinates"], method, props["asOf"],
                             "https://www.openstreetmap.org/" + feature["id"]])


def export_sql():
    data = json.loads(OUTPUT.read_text(encoding="utf-8"))
    values = []
    for feature in data["features"]:
        props = feature["properties"]
        lng, lat = feature["geometry"]["coordinates"]
        attrs = [feature["id"], props["name"], props["siteType"], props["address"],
                 props["adminUnitId"], props["asOf"], props["locationMethod"]]
        values.append("(" + ", ".join(map(sql_literal, attrs))
                      + f", extensions.st_setsrid(extensions.st_makepoint({lng},{lat}),4326))")
    sql = """insert into public.hanoi_enterprise_locations
(osm_ref, name, site_type, address, admin_unit_id, as_of, location_method, geom) values
""" + ",\n".join(values) + "\non conflict (osm_ref, as_of) do nothing;\n"
    CACHE_ROOT.mkdir(exist_ok=True)
    (CACHE_ROOT / "hanoi-enterprises.sql").write_text(sql, encoding="utf-8")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--cached", action="store_true", help="Reuse previously extracted candidates")
    parser.add_argument("--sql-only", action="store_true", help="Generate import SQL from the published snapshot")
    args = parser.parse_args()
    if not args.sql_only:
        if not args.cached:
            collect()
        build()
    export_sql()
