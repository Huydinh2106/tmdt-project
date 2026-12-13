import { getSupabaseBrowser } from "@/lib/supabase/browser";
import type { H3DatasetOption } from "./types";

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value && typeof value === "object" && !Array.isArray(value));
}

function asNumber(value: unknown): number | null {
  if (typeof value === "number" && Number.isFinite(value)) return value;
  if (typeof value === "string" && value.trim() && Number.isFinite(Number(value))) return Number(value);
  return null;
}

function asStringArray(value: unknown): string[] | undefined {
  if (!Array.isArray(value)) return undefined;
  const items = value.filter((item): item is string => typeof item === "string" && item.trim().length > 0);
  return items.length > 0 ? items : undefined;
}

function parseDatasetOption(raw: unknown): H3DatasetOption | null {
  if (!isRecord(raw)) return null;
  const periodStart = typeof raw.periodStart === "string" ? raw.periodStart.trim() : "";
  const resolution = asNumber(raw.resolution);
  const source = typeof raw.source === "string" ? raw.source.trim() : "";
  if (!periodStart || resolution === null || !source) return null;
  const cellCount = asNumber(raw.cellCount);
  const zeroCellCount = asNumber(raw.zeroCellCount);
  const maxPoiCount = asNumber(raw.maxPoiCount);
  const maxPopulationEst = asNumber(raw.maxPopulationEst);
  const availableMetrics = asStringArray(raw.availableMetrics);
  return {
    periodStart,
    resolution: Math.trunc(resolution),
    source,
    cellCount: cellCount !== null ? Math.trunc(cellCount) : undefined,
    zeroCellCount: zeroCellCount !== null ? Math.trunc(zeroCellCount) : undefined,
    maxPoiCount,
    maxPopulationEst,
    availableMetrics,
  };
}

export async function listH3DatasetOptions(signal: AbortSignal): Promise<H3DatasetOption[]> {
  const { data, error } = await getSupabaseBrowser().rpc("list_h3_datasets").abortSignal(signal);
  if (error) throw error;
  if (!Array.isArray(data)) return [];

  const options = data
    .map(parseDatasetOption)
    .filter((item): item is H3DatasetOption => item !== null);

  return options.sort((a, b) => {
    const periodCmp = b.periodStart.localeCompare(a.periodStart);
    if (periodCmp !== 0) return periodCmp;
    const v2Cmp = Number(b.source === "webgis_h3_v2") - Number(a.source === "webgis_h3_v2");
    if (v2Cmp !== 0) return v2Cmp;
    if (a.resolution !== b.resolution) return a.resolution - b.resolution;
    return a.source.localeCompare(b.source, "vi");
  });
}
