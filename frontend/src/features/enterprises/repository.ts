import type { FeatureCollection } from "geojson";
import { isFeatureCollection, property } from "@/features/layers/geojson";
import { hanoiBounds } from "@/features/admin-units/hanoi";
import { getSupabaseBrowser } from "@/lib/supabase/browser";

function parseLocations(data: unknown): FeatureCollection {
  if (!isFeatureCollection(data) || !data.features.every((feature) => {
    if (feature.geometry.type !== "Point" || !property(feature, "name") || !property(feature, "adminUnitName")) {
      return false;
    }
    const [lng, lat] = feature.geometry.coordinates;
    return lng >= hanoiBounds.west && lng <= hanoiBounds.east &&
      lat >= hanoiBounds.south && lat <= hanoiBounds.north;
  })) throw new Error("Dữ liệu doanh nghiệp không hợp lệ.");
  return data;
}

export async function getEnterpriseLocations(authenticated: boolean, signal: AbortSignal) {
  if (authenticated) {
    const { data, error } = await getSupabaseBrowser().rpc("get_hanoi_enterprises").abortSignal(signal);
    if (!error) return parseLocations(data);
    // During rollout, only a missing RPC may use the published snapshot.
    if (error.code !== "PGRST202") throw error;
  }
  const response = await fetch("/maps/hanoi-enterprises.geojson", { signal });
  if (!response.ok) throw new Error("Không tải được vị trí doanh nghiệp.");
  return parseLocations(await response.json());
}
