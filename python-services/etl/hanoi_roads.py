"""Build Hanoi road tiles and matching length summaries from the cached Geofabrik extract."""

import json
import math
import shutil
import tempfile
from pathlib import Path

import geopandas as gpd
import osmium
import shapely

from .pois_osm_geofabrik import download_pbf
from .taxonomy import load_metro_units

ROOT = Path(__file__).resolve().parents[2]
TILES = ROOT / "frontend/public/maps/hanoi-roads"
SUMMARY = ROOT / "mcp-server/src/hanoi-roads.json"
GROUPS = {
    1: ("motorway", "trunk", "primary"),
    2: ("secondary", "tertiary"),
    3: ("unclassified", "residential", "living_street", "service"),
}
RANK = {kind: rank for rank, kinds in GROUPS.items() for kind in kinds}


def extract(pbf, boundary):
    west, south, east, north = boundary.bounds
    factory = osmium.geom.WKBFactory()
    rows = []
    ways = (osmium.FileProcessor(pbf).with_locations()
            .with_filter(osmium.filter.EntityFilter(osmium.osm.WAY))
            .with_filter(osmium.filter.KeyFilter("highway")))
    for way in ways:
        rank = RANK.get(way.tags["highway"].removesuffix("_link"))
        if not rank or way.tags.get("area") == "yes" or len(way.nodes) < 2:
            continue
        try:
            line = shapely.from_wkb(factory.create_linestring(way))
        except (osmium.InvalidLocationError, RuntimeError):
            continue
        x1, y1, x2, y2 = line.bounds
        if x1 <= east and x2 >= west and y1 <= north and y2 >= south:
            rows.append((rank, line))

    roads = gpd.GeoDataFrame(rows, columns=["rank", "geometry"], crs=4326)
    clipped = roads.clip(boundary, keep_geom_type=True).explode(ignore_index=True)
    return clipped[clipped.geom_type == "LineString"].sort_values("rank", ascending=False)


def tile_xy(lon, lat, zoom):
    scale = 2 ** zoom
    return (int((lon + 180) / 360 * scale),
            int((1 - math.asinh(math.tan(math.radians(lat))) / math.pi) / 2 * scale))


def write_tiles(roads, bounds):
    west, south, east, north = bounds
    with tempfile.TemporaryDirectory() as tmp:
        for start, end, rank in [(5, 9, 1), (10, 11, 2), (12, 12, 3)]:
            folder = Path(tmp) / str(start)
            roads[roads["rank"] <= rank].to_file(
                folder, driver="MVT", engine="pyogrio", layer="roads", index=False,
                MINZOOM=start, MAXZOOM=end, COMPRESS="NO", EXTENT=16384,
                MAX_SIZE=5_000_000, MAX_FEATURES=200_000,
            )
            # The SDK requests the bounding rectangle, including empty corners outside Hanoi.
            for z in range(start, end + 1):
                left, top = tile_xy(west, north, z)
                right, bottom = tile_xy(east, south, z)
                for x in range(left, right + 1):
                    for y in range(top, bottom + 1):
                        rel = Path(str(z), str(x), f"{y}.pbf")
                        target = TILES / rel
                        target.parent.mkdir(parents=True, exist_ok=True)
                        if (folder / rel).exists():
                            shutil.copyfile(folder / rel, target)
                        else:
                            target.write_bytes(b"")


def lengths(roads):
    km = roads.length.groupby(roads["rank"]).sum() / 1000
    return [round(km.get(rank, 0), 3) for rank in GROUPS]


def main():
    pbf = download_pbf(offline=True)
    timestamp = osmium.io.Reader(str(pbf)).header().get("osmosis_replication_timestamp")
    provinces, wards = load_metro_units()
    roads = extract(pbf, provinces["01"])
    if roads.empty or len(wards) != 126 or not timestamp:
        raise ValueError("Incomplete Hanoi snapshot")
    print(len(roads), roads.total_bounds, flush=True)
    bounds = provinces["01"].bounds
    write_tiles(roads, bounds)
    metric = roads.to_crs(32648)
    areas = gpd.GeoSeries([ward.geom for ward in wards], crs=4326).to_crs(32648)
    by_code = {"01": lengths(metric)}
    for ward, area in zip(wards, areas, strict=True):
        by_code[ward.code] = lengths(metric.clip(area))
    SUMMARY.write_text(json.dumps({"asOf": timestamp[:10], "km": by_code}, indent=2) + "\n", encoding="utf-8")
    print(timestamp, bounds, by_code["01"])


if __name__ == "__main__":
    main()
