import type { SupabaseClient } from "@supabase/supabase-js";
import { isFeatureCollection } from "@/features/layers/geojson";
import type { MapViewport } from "@/features/map/types/map-provider";
import type { Database, Json } from "@/lib/supabase/database.types";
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

// Local RPC contract until the Cloud types are regenerated after review.
type RankingDatabase = Database & {
  public: {
    Functions: {
      rank_h3_potential: {
        Args: {
          p_west: number; p_south: number; p_east: number; p_north: number;
          p_period: string; p_resolution: number; p_source: string; p_metric: string;
        };
        Returns: Json;
      };
    };
  };
};

export async function rankH3Potential(
  dataset: H3DatasetOption,
  metric: string,
  viewport: MapViewport,
  signal: AbortSignal,
) {
  const client = getSupabaseBrowser() as SupabaseClient<RankingDatabase>;
  const { data, error } = await client.rpc("rank_h3_potential", {
    p_west: viewport.west, p_south: viewport.south, p_east: viewport.east, p_north: viewport.north,
    p_period: dataset.periodStart, p_resolution: dataset.resolution, p_source: dataset.source, p_metric: metric,
  }).abortSignal(signal);
  if (error) throw error;
  if (!isFeatureCollection(data)) throw new Error("Invalid H3 ranking");
  return data.features.filter(({ properties: p }) =>
    p?.metricKey === metric && p.source === dataset.source && p.periodStart === dataset.periodStart &&
    p.resolution === dataset.resolution && typeof p.h3Index === "string" &&
    typeof p.metricValue === "number" && Number.isFinite(p.metricValue) && p.metricValue > 0,
  );
}
