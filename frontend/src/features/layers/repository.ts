import type { FeatureCollection } from "geojson";
import { getSupabaseBrowser } from "@/lib/supabase/browser";
import type { MapViewport } from "@/features/map/types/map-provider";
import { layerColors, type LayerDefinition } from "./catalog";

export async function listLayers(signal: AbortSignal): Promise<LayerDefinition[]> {
  const { data, error } = await getSupabaseBrowser()
    .from("layer_catalog").select("slug, name, description, kind")
    .order("sort_order").order("slug").abortSignal(signal);
  if (error) throw error;

  return data.flatMap((layer) => {
    const kind = layer.kind;
    if (!Object.hasOwn(layerColors, kind)) return [];
    return [{ ...layer, kind: kind as LayerDefinition["kind"] }];
  });
}

export async function getLayerGeoJson(slug: string, viewport: MapViewport, signal: AbortSignal): Promise<FeatureCollection> {
  const { data, error } = await getSupabaseBrowser().rpc("get_layer_geojson", {
    layer_slug: slug, west: viewport.west, south: viewport.south,
    east: viewport.east, north: viewport.north, map_zoom: viewport.zoom,
  }).abortSignal(signal);
  if (error) throw error;
  if (!isFeatureCollection(data)) {
    throw new Error("Dữ liệu lớp bản đồ không đúng định dạng GeoJSON.");
  }
  return data;
}

function isFeatureCollection(data: unknown): data is FeatureCollection {
  return Boolean(data && typeof data === "object" && "type" in data && data.type === "FeatureCollection"
    && "features" in data && Array.isArray(data.features));
}
