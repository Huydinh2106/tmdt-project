import { getWemapToken } from "@/lib/env/server";

const vendorOrigin = "https://apis.wemap.asia";
const spriteUrl = "https://openmaptiles.github.io/osm-bright-gl-style/sprite";
const stylePath = "v2/styles/osm-bright/style.json";
const apiPath = "/api/wemap/";

const MAX_CACHE_ENTRIES = 512;
const MAX_CACHE_BYTES = 48 * 1024 * 1024;
const MAX_SINGLE_ASSET_BYTES = 2 * 1024 * 1024;

const DOCUMENT_TTL_MS = 10 * 60_000;
const TILE_TTL_MS = 30 * 60_000;
const STATIC_ASSET_TTL_MS = 6 * 60 * 60_000;

const DOCUMENT_CACHE_CONTROL = "private, max-age=300, stale-while-revalidate=3600";
const TILE_CACHE_CONTROL = "public, max-age=3600, stale-while-revalidate=86400";
const STATIC_ASSET_CACHE_CONTROL = "public, max-age=86400, stale-while-revalidate=604800";

type TileDocument = { url?: string; tiles?: string[] };
type StyleDocument = {
  glyphs?: string;
  sprite?: string;
  sources?: Record<string, TileDocument>;
};

type CachedEntry = {
  body: ArrayBuffer | string;
  contentType: string;
  cacheControl: string;
  varyHost: boolean;
  byteLength: number;
  expiresAt: number;
};

type FetchOutcome = { ok: true; entry: CachedEntry } | { ok: false; status: number };

const assetCache = new Map<string, CachedEntry>();
const inFlightRequests = new Map<string, Promise<FetchOutcome>>();
let activeCacheToken: string | null = null;
let totalCacheBytes = 0;

function ensureTokenScope(token: string) {
  if (activeCacheToken === token) return;
  assetCache.clear();
  inFlightRequests.clear();
  totalCacheBytes = 0;
  activeCacheToken = token;
}

function getCachedEntry(key: string, now: number): CachedEntry | null {
  const entry = assetCache.get(key);
  if (!entry) return null;
  if (entry.expiresAt <= now) {
    assetCache.delete(key);
    totalCacheBytes = Math.max(0, totalCacheBytes - entry.byteLength);
    return null;
  }
  assetCache.delete(key);
  assetCache.set(key, entry);
  return entry;
}

function setCachedEntry(key: string, entry: CachedEntry) {
  if (entry.byteLength > MAX_SINGLE_ASSET_BYTES) return;
  const existing = assetCache.get(key);
  if (existing) {
    assetCache.delete(key);
    totalCacheBytes = Math.max(0, totalCacheBytes - existing.byteLength);
  }
  while (
    assetCache.size > 0 &&
    (assetCache.size >= MAX_CACHE_ENTRIES || totalCacheBytes + entry.byteLength > MAX_CACHE_BYTES)
  ) {
    const oldestKey = assetCache.keys().next().value;
    if (oldestKey === undefined) break;
    const oldest = assetCache.get(oldestKey);
    assetCache.delete(oldestKey);
    if (oldest) {
      totalCacheBytes = Math.max(0, totalCacheBytes - oldest.byteLength);
    }
  }
  assetCache.set(key, entry);
  totalCacheBytes += entry.byteLength;
}

function buildAssetResponse(entry: CachedEntry): Response {
  const headers: Record<string, string> = {
    "Content-Type": entry.contentType,
    "Cache-Control": entry.cacheControl,
  };
  if (entry.varyHost) {
    headers.Vary = "Host";
  }
  return new Response(entry.body, { headers });
}

function assetUrl(url: string, origin: string) {
  if (url.startsWith(vendorOrigin + "/v2/")) {
    // Keep literal placeholders such as {z} and {fontstack} for the SDK.
    return origin + apiPath + url.slice(vendorOrigin.length + 1).split("?", 1)[0];
  }
  if (url === spriteUrl) return origin + apiPath + "sprite";
  return url;
}

function rewriteTileDocument(document: TileDocument, origin: string) {
  if (document.url) document.url = assetUrl(document.url, origin);
  if (document.tiles) document.tiles = document.tiles.map((url) => assetUrl(url, origin));
}

function buildDocumentEntry(document: StyleDocument | TileDocument, token: string, now: number): FetchOutcome {
  const body = JSON.stringify(document);
  if (body.includes(token)) return { ok: false, status: 502 };
  return {
    ok: true,
    entry: {
      body,
      contentType: "application/json",
      cacheControl: DOCUMENT_CACHE_CONTROL,
      varyHost: true,
      byteLength: Buffer.byteLength(body, "utf8"),
      expiresAt: now + DOCUMENT_TTL_MS,
    },
  };
}

export async function GET(request: Request, context: RouteContext<"/api/wemap/[...asset]">) {
  const token = getWemapToken();
  if (!token) return new Response(null, { status: 404 });
  ensureTokenScope(token);

  const { asset } = await context.params;
  if (asset.some((part) => !part || /[\/\\]/.test(part))) return new Response(null, { status: 404 });

  const path = asset.join("/");
  const isStyle = path === stylePath;
  const isTileDocument = /^v2\/data\/(vietnam|natural-earth)\.json$/.test(path);
  const isTile = /^v2\/data\/(vietnam|natural-earth)\/\d{1,2}\/\d{1,7}\/\d{1,7}\.pbf$/.test(path);
  const isGlyph = /^v2\/fonts\/[\p{L}\p{N} ,._()-]{1,200}\/\d{1,7}-\d{1,7}\.pbf$/u.test(path);
  const isSprite = /^sprite(?:@2x)?\.(json|png)$/.test(path);
  if (!isStyle && !isTileDocument && !isTile && !isGlyph && !isSprite) {
    return new Response(null, { status: 404 });
  }

  const requestUrl = new URL(request.url);
  requestUrl.host = request.headers.get("host") ?? requestUrl.host;
  const origin = requestUrl.origin;

  const isDocument = isStyle || isTileDocument;
  const cacheKey = isDocument ? `doc:${origin}:${path}` : `bin:${path}`;
  const now = Date.now();
  const hit = getCachedEntry(cacheKey, now);
  if (hit) {
    return buildAssetResponse(hit);
  }

  let pending = inFlightRequests.get(cacheKey);
  if (!pending) {
    const upstreamUrl = isSprite
      ? new URL(spriteUrl + path.slice("sprite".length))
      : new URL(asset.map(encodeURIComponent).join("/"), vendorOrigin);
    if (!isSprite) upstreamUrl.searchParams.set("key", token);

    pending = (async (): Promise<FetchOutcome> => {
      try {
        const response = await fetch(upstreamUrl, {
          signal: AbortSignal.timeout(12_000),
          redirect: "error",
          cache: "no-store",
        });
        if (!response.ok) {
          return { ok: false, status: response.status === 404 ? 404 : 502 };
        }
        const fetchedAt = Date.now();
        if (isStyle) {
          const style: StyleDocument = await response.json();
          if (style.glyphs) style.glyphs = assetUrl(style.glyphs, origin);
          if (style.sprite) style.sprite = assetUrl(style.sprite, origin);
          Object.values(style.sources ?? {}).forEach((source) => rewriteTileDocument(source, origin));
          return buildDocumentEntry(style, token, fetchedAt);
        }
        if (isTileDocument) {
          const tiles: TileDocument = await response.json();
          rewriteTileDocument(tiles, origin);
          return buildDocumentEntry(tiles, token, fetchedAt);
        }

        const body = await response.arrayBuffer();
        const isStaticAsset = isGlyph || isSprite;
        return {
          ok: true,
          entry: {
            body,
            contentType: response.headers.get("content-type") ?? "application/octet-stream",
            cacheControl: isStaticAsset ? STATIC_ASSET_CACHE_CONTROL : TILE_CACHE_CONTROL,
            varyHost: false,
            byteLength: body.byteLength,
            expiresAt: fetchedAt + (isStaticAsset ? STATIC_ASSET_TTL_MS : TILE_TTL_MS),
          },
        };
      } catch {
        return { ok: false, status: 502 };
      }
    })();

    inFlightRequests.set(cacheKey, pending);
    void pending.finally(() => {
      if (inFlightRequests.get(cacheKey) === pending) {
        inFlightRequests.delete(cacheKey);
      }
    });
  }

  const outcome = await pending;
  if (!outcome.ok) {
    return new Response(null, { status: outcome.status });
  }
  setCachedEntry(cacheKey, outcome.entry);
  return buildAssetResponse(outcome.entry);
}
