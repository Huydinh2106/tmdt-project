"""Minimal WeMap geocoding client with on-disk response cache.

The API key is read from the ``WEMAP_WEB_TOKEN`` environment variable, falling back to
``frontend/.env.local``. It is never printed: URLs in logs and errors are redacted.
Responses are cached in ``python-services/.cache/wemap/`` so re-runs do not call WeMap again.
"""

from __future__ import annotations

import hashlib
import json
import os
import time
import urllib.error
import urllib.parse
import urllib.request
from pathlib import Path
from typing import Any

SERVICE_ROOT = Path(__file__).resolve().parents[1]
REPO_ROOT = SERVICE_ROOT.parent
CACHE_DIR = SERVICE_ROOT / ".cache" / "wemap"

V1_SEARCH_URL = "https://apis.wemap.asia/geocode-1/search"
V1_NEARBY_URL = "https://apis.wemap.asia/geocode-1/nearby"
V2_SEARCH_URL = "https://apis.wemap.asia/v2/geocode-2/search"
USER_AGENT = "tmdt-webgis-etl/0.1"


class WemapError(RuntimeError):
    pass


class CacheMiss(WemapError):
    """Raised in offline mode when a request is not cached."""


class CallBudgetExceeded(WemapError):
    """Raised when the per-run network call budget is used up."""


def load_token() -> str:
    token = os.environ.get("WEMAP_WEB_TOKEN", "").strip()
    if token:
        return token
    env_file = REPO_ROOT / "frontend" / ".env.local"
    if env_file.exists():
        for line in env_file.read_text(encoding="utf-8").splitlines():
            if line.startswith("WEMAP_WEB_TOKEN="):
                token = line.split("=", 1)[1].strip().strip('"').strip("'")
                if token:
                    return token
    raise WemapError("Thiếu WEMAP_WEB_TOKEN (biến môi trường hoặc frontend/.env.local).")


class WemapClient:
    def __init__(self, token: str, min_interval: float = 0.35, max_retries: int = 4, *,
                 max_network_calls: int | None = None, offline: bool = False) -> None:
        self._token = token
        self._min_interval = min_interval
        self._max_retries = max_retries
        self._max_network_calls = max_network_calls
        self._offline = offline
        self._last_call = 0.0
        self.network_calls = 0
        self.cache_hits = 0
        CACHE_DIR.mkdir(parents=True, exist_ok=True)

    def _cache_path(self, url: str, params: dict[str, Any]) -> Path:
        material = url + "?" + urllib.parse.urlencode(sorted(params.items()))
        return CACHE_DIR / (hashlib.sha256(material.encode("utf-8")).hexdigest() + ".json")

    def get(self, url: str, params: dict[str, Any]) -> Any:
        cache_path = self._cache_path(url, params)
        if cache_path.exists():
            self.cache_hits += 1
            return json.loads(cache_path.read_text(encoding="utf-8"))
        if self._offline:
            raise CacheMiss(f"Chế độ offline: chưa có cache cho {url} (params={params})")
        if self._max_network_calls is not None and self.network_calls >= self._max_network_calls:
            raise CallBudgetExceeded(f"Đã dùng hết {self._max_network_calls} lượt gọi cho phép trong lần chạy này.")

        query = urllib.parse.urlencode({**params, "key": self._token})
        # WeMap rejects the default "Python-urllib" User-Agent with HTTP 403; identify the tool honestly.
        request = urllib.request.Request(
            f"{url}?{query}", headers={"Accept": "application/json", "User-Agent": USER_AGENT}
        )
        delay = 1.0
        for attempt in range(self._max_retries + 1):
            wait = self._min_interval - (time.monotonic() - self._last_call)
            if wait > 0:
                time.sleep(wait)
            self._last_call = time.monotonic()
            try:
                self.network_calls += 1
                with urllib.request.urlopen(request, timeout=30) as response:
                    payload = json.loads(response.read().decode("utf-8"))
                cache_path.write_text(json.dumps(payload, ensure_ascii=False), encoding="utf-8")
                return payload
            except urllib.error.HTTPError as error:
                retryable = error.code == 429 or error.code >= 500
                if not retryable or attempt == self._max_retries:
                    raise WemapError(f"HTTP {error.code} từ {url} (params={params})") from None
            except (urllib.error.URLError, TimeoutError) as error:
                if attempt == self._max_retries:
                    raise WemapError(f"Lỗi mạng tới {url}: {type(error).__name__}") from None
            time.sleep(delay)
            delay *= 2
        raise WemapError("unreachable")

    def nearby_v1(self, lon: float, lat: float, *, radius_km: float, categories: str = "food",
                  size: int = 25) -> Any:
        """Pelias-style nearby search: venues of a category sorted by distance, no text needed.

        Verified 2026-12-05: returns GeoJSON features with ``properties.category`` such as
        ``food``, ``food:coffee_shop``, ``food:cuisine:vietnamese``.
        """
        return self.get(V1_NEARBY_URL, {
            "point.lat": round(lat, 6),
            "point.lon": round(lon, 6),
            "boundary.circle.radius": round(radius_km, 4),
            "categories": categories,
            "size": size,
        })

    def search_v1(self, text: str, bbox: tuple[float, float, float, float], *, categories: str | None = None,
                  size: int = 25) -> Any:
        # The documented ``bbox.*`` params are ignored by the server; ``boundary.rect.*`` filters strictly.
        west, south, east, north = bbox
        params: dict[str, Any] = {
            "text": text,
            "size": size,
            "boundary.rect.min_lon": west,
            "boundary.rect.min_lat": south,
            "boundary.rect.max_lon": east,
            "boundary.rect.max_lat": north,
        }
        if categories:
            params["categories"] = categories
        return self.get(V1_SEARCH_URL, params)

    def search_v2(self, q: str, bbox: tuple[float, float, float, float], *, limit: int = 50) -> Any:
        west, south, east, north = bbox
        return self.get(V2_SEARCH_URL, {
            "q": q,
            "limit": limit,
            "viewbox": f"{west},{south},{east},{north}",
            "bounded": 1,
            "addressdetails": 1,
            "format": "jsonv2",
            "accept-language": "vi",
        })
