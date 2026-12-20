import { hanoiId, historicalHanoiId } from "@/features/admin-units/hanoi";
import { getPoiStats } from "@/features/poi/repository";
import { getSupabaseBrowser } from "@/lib/supabase/browser";

export type WorkspaceSummary = {
  adminUnits: number;
  pois: number;
  demographics: number;
  poiCategories: { category: string; count: number }[];
};

export async function getWorkspaceSummary(signal: AbortSignal): Promise<WorkspaceSummary> {
  const client = getSupabaseBrowser();
  const [wards, poi] = await Promise.all([
    client.from("admin_units").select("id").eq("parent_id", hanoiId).eq("level", "commune").abortSignal(signal),
    getPoiStats({ query: "", category: "", adminUnitId: hanoiId, bounds: null }, signal),
  ]);
  if (wards.error) throw wards.error;
  const ids = [historicalHanoiId, hanoiId, ...wards.data.map((ward) => ward.id)];
  const { count, error } = await client
    .from("demographics_timeseries")
    .select("id", { head: true, count: "exact" })
    .in("admin_unit_id", ids)
    .abortSignal(signal);
  if (error) throw error;

  return {
    adminUnits: wards.data.length,
    pois: poi.total,
    demographics: count ?? 0,
    poiCategories: poi.byCategory.slice(0, 6),
  };
}
