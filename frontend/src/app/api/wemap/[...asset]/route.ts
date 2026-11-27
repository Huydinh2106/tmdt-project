import { getWemapToken } from "@/lib/env/server";

const vendorOrigin = "https://apis.wemap.asia";
const spriteUrl = "https://openmaptiles.github.io/osm-bright-gl-style/sprite";
const stylePath = "v2/styles/osm-bright/style.json";
const apiPath = "/api/wemap/";

type TileDocument = { url?: string; tiles?: string[] };
type StyleDocument = {
  glyphs?: string;
  sprite?: string;
  sources?: Record<string, TileDocument>;
};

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

function mapDocumentResponse(document: StyleDocument | TileDocument, token: string) {
  const body = JSON.stringify(document);
  if (body.includes(token)) return new Response(null, { status: 502 });
  return new Response(body, {
    headers: { "Content-Type": "application/json", "Cache-Control": "no-store" },
  });
}

export async function GET(request: Request, context: RouteContext<"/api/wemap/[...asset]">) {
  const token = getWemapToken();
  if (!token) return new Response(null, { status: 404 });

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

  const url = isSprite
    ? new URL(spriteUrl + path.slice("sprite".length))
    : new URL(asset.map(encodeURIComponent).join("/"), vendorOrigin);
  if (!isSprite) url.searchParams.set("key", token);

  try {
    const response = await fetch(url, {
      signal: AbortSignal.timeout(12_000),
      redirect: "error",
      cache: "no-store",
    });
    if (!response.ok) {
      return new Response(null, { status: response.status === 404 ? 404 : 502 });
    }
    const requestUrl = new URL(request.url);
    requestUrl.host = request.headers.get("host") ?? requestUrl.host;
    const origin = requestUrl.origin;
    if (isStyle) {
      const style: StyleDocument = await response.json();
      if (style.glyphs) style.glyphs = assetUrl(style.glyphs, origin);
      if (style.sprite) style.sprite = assetUrl(style.sprite, origin);
      Object.values(style.sources ?? {}).forEach((source) => rewriteTileDocument(source, origin));
      return mapDocumentResponse(style, token);
    }
    if (isTileDocument) {
      const tiles: TileDocument = await response.json();
      rewriteTileDocument(tiles, origin);
      return mapDocumentResponse(tiles, token);
    }
    return new Response(response.body, {
      headers: {
        "Content-Type": response.headers.get("content-type") ?? "application/octet-stream",
        "Cache-Control": response.headers.get("cache-control") ?? "private, max-age=300",
      },
    });
  } catch {
    return new Response(null, { status: 502 });
  }
}
