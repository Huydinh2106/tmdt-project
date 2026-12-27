import type { FeatureCollection } from "geojson";
import { hanoiBounds } from "@/features/admin-units/hanoi";
import { isFeatureCollection, property } from "@/features/layers/geojson";
import { getSupabaseBrowser } from "@/lib/supabase/browser";

export async function getTransportPoints(signal: AbortSignal): Promise<FeatureCollection> {
  const { data, error } = await getSupabaseBrowser().rpc("get_hanoi_transport", {}).abortSignal(signal);
  if (error) throw error;
  if (!isFeatureCollection(data) || !data.features.every((feature) => {
    if (feature.geometry.type !== "Point" || typeof feature.id !== "string" ||
        !property(feature, "name") || !property(feature, "category") ||
        !property(feature, "adminUnitName") || !property(feature, "asOf")) return false;
    const [x, y] = feature.geometry.coordinates;
    return Number.isFinite(x) && Number.isFinite(y) && x >= hanoiBounds.west && x <= hanoiBounds.east &&
      y >= hanoiBounds.south && y <= hanoiBounds.north;
  })) throw new Error("Dữ liệu điểm giao thông không hợp lệ.");
  return data;
}
