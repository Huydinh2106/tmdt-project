import type { FeatureCollection } from "geojson";
import type { Json } from "@/lib/supabase/database.types";
import { getSupabaseBrowser } from "@/lib/supabase/browser";
import type { MapViewport } from "@/features/map/types/map-provider";
import { layerColors, type LayerDefinition } from "./catalog";

export async function listLayers(signal: AbortSignal): Promise<LayerDefinition[]> {
  const { data, error } = await getSupabaseBrowser()
    .from("layer_catalog").select("id, slug, name, description, kind")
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

export type ImportedLayer = { id: string; slug: string; name: string; features: number };

function friendlyError(error: { code?: string; message: string }, fallback: string) {
  if (error.code === "22023") return new Error(fallback);
  if (error.code === "42501") return new Error("Phiên đăng nhập đã hết hạn. Hãy đăng nhập lại.");
  return new Error(fallback);
}

export async function importCustomLayer(name: string, collection: FeatureCollection): Promise<ImportedLayer> {
  const { data, error } = await getSupabaseBrowser().rpc("import_custom_layer", {
    layer_name: name, collection: collection as unknown as Json,
  });
  if (error) {
    throw friendlyError(error, error.message.includes("EPSG:4326")
      ? "Toạ độ phải là kinh độ/vĩ độ WGS84 (EPSG:4326)."
      : "Không thể nhập GeoJSON. Kiểm tra lại hình học trong tệp.");
  }
  if (!data || typeof data !== "object" || Array.isArray(data)
    || typeof data.id !== "string" || typeof data.slug !== "string"
    || typeof data.name !== "string" || typeof data.features !== "number") {
    throw new Error("Phản hồi nhập lớp không đúng định dạng.");
  }
  return { id: data.id, slug: data.slug, name: data.name, features: data.features };
}

export async function renameCustomLayer(id: string, name: string): Promise<void> {
  const { data, error } = await getSupabaseBrowser()
    .from("layer_catalog").update({ name }).eq("id", id).eq("kind", "custom").select("id");
  if (error) throw friendlyError(error, "Không thể đổi tên lớp.");
  if (!data.length) throw new Error("Không tìm thấy lớp hoặc bạn không có quyền sửa.");
}

export async function deleteCustomLayer(id: string): Promise<void> {
  const { data, error } = await getSupabaseBrowser()
    .from("layer_catalog").delete().eq("id", id).eq("kind", "custom").select("id");
  if (error) throw friendlyError(error, "Không thể xóa lớp.");
  if (!data.length) throw new Error("Không tìm thấy lớp hoặc bạn không có quyền xóa.");
}
