import type { LngLatBoundsTuple } from "@/features/map/types/map-provider";
import { getSupabaseBrowser } from "@/lib/supabase/browser";
import type { Json } from "@/lib/supabase/database.types";
import type { FeatureCollection } from "geojson";
import type { CustomLayerItem, ImportedCustomLayerResult } from "./types";

export const MAX_CUSTOM_GEOJSON_BYTES = 5 * 1024 * 1024;
export const MAX_CUSTOM_GEOJSON_FEATURES = 5000;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function parseBoundsTuple(raw: unknown): LngLatBoundsTuple | null {
  if (!Array.isArray(raw) || raw.length !== 4) return null;
  const nums = raw.map((item) => (typeof item === "number" ? item : Number.NaN));
  if (nums.some((n) => !Number.isFinite(n))) return null;
  return [nums[0]!, nums[1]!, nums[2]!, nums[3]!];
}

export function validateGeoJsonCollectionText(rawText: string): {
  collection: Json;
  featureCount: number;
} {
  let parsed: unknown;
  try {
    parsed = JSON.parse(rawText);
  } catch {
    throw new Error("Tệp không phải định dạng JSON/GeoJSON hợp lệ.");
  }

  if (!isRecord(parsed) || parsed.type !== "FeatureCollection" || !Array.isArray(parsed.features)) {
    throw new Error("Tệp GeoJSON phải có cấu trúc FeatureCollection.");
  }

  const count = parsed.features.length;
  if (count < 1 || count > MAX_CUSTOM_GEOJSON_FEATURES) {
    throw new Error(`Số lượng đối tượng cần nằm trong khoảng 1 đến ${MAX_CUSTOM_GEOJSON_FEATURES} (hiện có ${count}).`);
  }

  for (const item of parsed.features) {
    if (!isRecord(item) || item.type !== "Feature" || !isRecord(item.geometry)) {
      throw new Error("Mỗi đối tượng trong FeatureCollection cần có trường geometry hợp lệ.");
    }
  }

  return {
    collection: parsed as Json,
    featureCount: count,
  };
}

export async function listOwnCustomLayers(userId: string, signal: AbortSignal): Promise<CustomLayerItem[]> {
  const { data, error } = await getSupabaseBrowser()
    .from("layer_catalog")
    .select("id, slug, name, description, color, created_at, updated_at")
    .eq("kind", "custom")
    .eq("owner_id", userId)
    .order("created_at", { ascending: false })
    .abortSignal(signal);

  if (error) throw error;

  return data.map((row) => ({
    id: row.id,
    slug: row.slug,
    name: row.name,
    description: row.description,
    color: row.color,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  }));
}

export async function importOwnCustomLayer(
  layerName: string,
  collection: Json,
): Promise<ImportedCustomLayerResult> {
  const cleanName = layerName.trim();
  if (cleanName.length < 1 || cleanName.length > 80) {
    throw new Error("Tên lớp cần từ 1 đến 80 ký tự.");
  }

  const { data, error } = await getSupabaseBrowser().rpc("import_custom_layer", {
    layer_name: cleanName,
    collection,
  });

  if (error) {
    if (/WGS84|EPSG:4326/i.test(error.message)) {
      throw new Error("Tọa độ trong tệp phải theo hệ WGS84 kinh độ/vĩ độ (EPSG:4326).");
    }
    if (/Invalid GeoJSON geometry/i.test(error.message)) {
      throw new Error("Hình học GeoJSON không hợp lệ hoặc bị lỗi cấu trúc.");
    }
    throw new Error("Không thể nhập tệp GeoJSON lúc này. Vui lòng kiểm tra lại định dạng tệp.");
  }

  if (!isRecord(data) || typeof data.id !== "string" || typeof data.slug !== "string" || typeof data.name !== "string") {
    throw new Error("Phản hồi nhập lớp không hợp lệ.");
  }

  return {
    id: data.id,
    slug: data.slug,
    name: data.name,
    features: typeof data.features === "number" ? data.features : 0,
    bbox: parseBoundsTuple(data.bbox),
  };
}

export async function renameOwnCustomLayer(layerId: string, nextName: string): Promise<void> {
  const cleanName = nextName.trim();
  if (cleanName.length < 1 || cleanName.length > 80) {
    throw new Error("Tên lớp cần từ 1 đến 80 ký tự.");
  }

  const { error } = await getSupabaseBrowser()
    .from("layer_catalog")
    .update({ name: cleanName })
    .eq("id", layerId)
    .eq("kind", "custom");

  if (error) {
    throw new Error("Không thể đổi tên lớp lúc này.");
  }
}

export async function deleteOwnCustomLayer(layerId: string): Promise<void> {
  const { error } = await getSupabaseBrowser()
    .from("layer_catalog")
    .delete()
    .eq("id", layerId)
    .eq("kind", "custom");

  if (error) {
    throw new Error("Không thể xóa lớp cá nhân lúc này.");
  }
}

/** Bảng màu gợi ý cho lớp cá nhân; màu đầu tiên trùng màu mặc định của lớp cá nhân. */
export const CUSTOM_LAYER_PALETTE = ["#7c4d6f", "#c2410c", "#ca8a04", "#15803d", "#0e7490", "#2563eb", "#7c3aed", "#db2777"];

const hexColor = /^#[0-9a-f]{6}$/;

export function normalizeLayerColor(value: string): string {
  const color = value.trim().toLowerCase();
  if (!hexColor.test(color)) throw new Error("Màu cần ở dạng #rrggbb.");
  return color;
}

export async function setOwnCustomLayerColor(layerId: string, color: string | null): Promise<void> {
  const { error } = await getSupabaseBrowser()
    .from("layer_catalog")
    .update({ color: color === null ? null : normalizeLayerColor(color) })
    .eq("id", layerId)
    .eq("kind", "custom");

  if (error) {
    throw new Error("Không thể đổi màu lớp lúc này.");
  }
}

/** Lấy toàn bộ đối tượng của lớp (không giới hạn theo khung nhìn) để tải về dạng GeoJSON. */
export async function exportOwnCustomLayer(layerId: string): Promise<FeatureCollection> {
  const { data, error } = await getSupabaseBrowser().rpc("export_custom_layer", { target_layer_id: layerId });
  if (error) throw new Error("Không thể xuất lớp lúc này.");
  if (!isRecord(data) || data.type !== "FeatureCollection" || !Array.isArray(data.features)) {
    throw new Error("Không tìm thấy lớp hoặc bạn không có quyền xuất lớp này.");
  }
  return data as unknown as FeatureCollection;
}

/** Tải một FeatureCollection về máy dưới dạng tệp .geojson. */
export function downloadGeoJson(collection: FeatureCollection, layerName: string) {
  const safeName = layerName.normalize("NFC").replace(/[\\/:*?"<>|]+/g, " ").trim() || "lop-ca-nhan";
  const blob = new Blob([JSON.stringify(collection, null, 2)], { type: "application/geo+json" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = `${safeName}.geojson`;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 0);
}
