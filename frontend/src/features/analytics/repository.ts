import { getSupabaseBrowser } from "@/lib/supabase/browser";

export type WorkspaceSummary = {
  adminUnits: number;
  pois: number;
  demographics: number;
  poiCategories: { category: string; count: number }[];
};

function isCategoryCount(value: unknown): value is { category: string; count: number } {
  return Boolean(
    value &&
      typeof value === "object" &&
      "category" in value &&
      typeof value.category === "string" &&
      "count" in value &&
      typeof value.count === "number" &&
      Number.isFinite(value.count),
  );
}

export async function getWorkspaceSummary(signal: AbortSignal): Promise<WorkspaceSummary> {
  const { data, error } = await getSupabaseBrowser().rpc("get_workspace_summary").abortSignal(signal);
  if (error) throw error;

  if (
    !data ||
    typeof data !== "object" ||
    !("adminUnits" in data) ||
    typeof data.adminUnits !== "number" ||
    !("pois" in data) ||
    typeof data.pois !== "number" ||
    !("demographics" in data) ||
    typeof data.demographics !== "number" ||
    !("poiCategories" in data) ||
    !Array.isArray(data.poiCategories) ||
    !data.poiCategories.every(isCategoryCount)
  ) {
    throw new Error("Dữ liệu tổng quan không đúng định dạng.");
  }
  return data as WorkspaceSummary;
}
