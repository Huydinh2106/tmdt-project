"""Phase-0 probe: a few WeMap calls in central Hanoi to check the token and the endpoints the ETL relies on.

Run from python-services/:  python -m etl.wemap_probe
Responses are cached in python-services/.cache/wemap/, so re-runs cost no API calls.
"""

from __future__ import annotations

import collections

from .wemap_client import WemapClient, WemapError, load_token

AREAS = {
    "Hoàn Kiếm": (105.840, 21.020, 105.860, 21.040),
    "Cầu Giấy": (105.785, 21.025, 105.805, 21.045),
}


def main() -> int:
    client = WemapClient(load_token())
    for area, bbox in AREAS.items():
        west, south, east, north = bbox
        print(f"\n=== {area} {bbox} ===")
        try:
            nearby = client.nearby_v1((west + east) / 2, (south + north) / 2, radius_km=1.0)
            feats = nearby.get("features", [])
            cats = collections.Counter(c for f in feats for c in f["properties"].get("category", []))
            print(f"[v1 nearby food] {len(feats)} điểm · {dict(cats.most_common(6))}")
            print(f"   mẫu: {[f['properties'].get('name') for f in feats[:5]]}")
        except WemapError as error:
            print(f"[v1 nearby food] LỖI {error}")
        try:
            search = client.search_v1("cafe", bbox, categories="food")
            feats = search.get("features", [])
            print(f"[v1 search 'cafe' trong khung] {len(feats)} điểm · "
                  f"mẫu: {[f['properties'].get('label') for f in feats[:3]]}")
        except WemapError as error:
            print(f"[v1 search] LỖI {error}")
    print(f"\nLượt gọi mạng: {client.network_calls} · lấy từ cache: {client.cache_hits}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
