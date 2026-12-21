import type { FeatureCollection } from "geojson";
import type { MapViewport } from "@/features/map/types/map-provider";
import type { AdminLevel } from "@/features/map/types/workspace-contracts";
import { hanoiId, historicalHanoiId } from "@/features/admin-units/hanoi";
import { getSupabaseBrowser } from "@/lib/supabase/browser";
import type { Json } from "@/lib/supabase/database.types";
import { defaultCatalog, layerColors, type LayerDefinition } from "./catalog";
import { isFeatureCollection } from "./geojson";

export type LayerQueryOptions = {
  asOfDate?: string;
  adminLevel?: "auto" | AdminLevel;
  filters?: Record<string, string | number | null | undefined>;
};

export async function listLayers(signal: AbortSignal): Promise<LayerDefinition[]> {
  const { data, error } = await getSupabaseBrowser()
    .from("layer_catalog")
    .select("slug, name, description, kind, color")
    .order("sort_order")
    .order("slug")
    .abortSignal(signal);
  if (error) throw error;

  return data.flatMap((layer) => {
    const kind = layer.kind;
    if (!Object.hasOwn(layerColors, kind)) return [];
    const description = kind === "admin"
      ? defaultCatalog.find((entry) => entry.slug === layer.slug)?.description ?? layer.description
      : layer.description;
    return [{ ...layer, description, kind: kind as LayerDefinition["kind"] }];
  });
}

export async function getLayerGeoJson(
  slug: string,
  viewport: MapViewport,
  options: LayerQueryOptions,
  signal: AbortSignal,
): Promise<FeatureCollection> {
  const cleanFilters: { [key: string]: Json } = {};
  for (const [key, value] of Object.entries(options.filters ?? {})) {
    if (value !== undefined && value !== null && value !== "") {
      cleanFilters[key] = value;
    }
  }

  const { data, error, status } = await getSupabaseBrowser()
    .rpc("get_layer_geojson", {
      layer_slug: slug,
      west: viewport.west,
      south: viewport.south,
      east: viewport.east,
      north: viewport.north,
      map_zoom: viewport.zoom,
      as_of_date: options.asOfDate,
      admin_level: options.adminLevel && options.adminLevel !== "auto" ? options.adminLevel : undefined,
      filters: cleanFilters,
    })
    .abortSignal(signal);
  if (error) throw Object.assign(error, { status });
  if (!isFeatureCollection(data)) {
    throw new Error("Dữ liệu lớp bản đồ không đúng định dạng GeoJSON.");
  }
  // A bounding box also intersects neighboring provinces. Commune queries use parentId on the server.
  if ((slug === "dia-gioi" || slug === "dan-so") && options.adminLevel === "province") {
    return {
      type: "FeatureCollection",
      features: data.features.filter(({ id }) => id === hanoiId || id === historicalHanoiId),
    };
  }
  return data;
}
