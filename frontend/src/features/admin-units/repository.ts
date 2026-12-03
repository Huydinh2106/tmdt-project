import type { Feature } from "geojson";
import { featureBoundsTuple, isGeometry } from "@/features/layers/geojson";
import type { LngLatBoundsTuple } from "@/features/map/types/map-provider";
import type { AdminLevel, SelectedAdminUnit } from "@/features/map/types/workspace-contracts";
import { getSupabaseBrowser } from "@/lib/supabase/browser";
import type {
  AdminDateCoverage,
  AdminLineageEntry,
  AdminSearchItem,
  AdminSearchResponse,
  AdminUnitDetail,
  AdminVersionEntry,
} from "./types";

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value && typeof value === "object" && !Array.isArray(value));
}

function asString(value: unknown): string | null {
  return typeof value === "string" ? value : null;
}

function asAdminLevel(value: unknown): AdminLevel | null {
  if (value === "province" || value === "district" || value === "commune") return value;
  return null;
}

function asBounds(value: unknown): LngLatBoundsTuple | null {
  if (!Array.isArray(value) || value.length !== 4) return null;
  const numbers = value.map((item) => (typeof item === "number" && Number.isFinite(item) ? item : null));
  if (numbers.some((item) => item === null)) return null;
  return numbers as LngLatBoundsTuple;
}

function parseSearchItem(raw: unknown): AdminSearchItem | null {
  if (!isRecord(raw)) return null;
  const id = asString(raw.id);
  const code = asString(raw.code);
  const name = asString(raw.name);
  const level = asAdminLevel(raw.level);
  if (!id || !code || !name || !level) return null;

  return {
    id,
    code,
    name,
    level,
    validFrom: asString(raw.validFrom),
    validTo: asString(raw.validTo),
    parentId: asString(raw.parentId),
    parentName: asString(raw.parentName),
    regionName: asString(raw.regionName),
    source: asString(raw.source),
    bounds: asBounds(raw.bounds),
  };
}

function parseCoverage(raw: unknown): AdminDateCoverage {
  if (!isRecord(raw)) {
    return { minDate: null, maxDate: null, hasOpenEnded: false, hasAnyUnits: false, hasUnitsOnDate: false };
  }
  return {
    minDate: asString(raw.minDate),
    maxDate: asString(raw.maxDate),
    hasOpenEnded: raw.hasOpenEnded === true,
    hasAnyUnits: raw.hasAnyUnits === true,
    hasUnitsOnDate: raw.hasUnitsOnDate === true,
  };
}

function parseLineageEntry(raw: unknown): AdminLineageEntry | null {
  if (!isRecord(raw)) return null;
  const unitId = asString(raw.unitId);
  const code = asString(raw.code);
  const name = asString(raw.name);
  const level = asAdminLevel(raw.level);
  const effectiveOn = asString(raw.effectiveOn);
  const changeType = asString(raw.changeType);
  const source = asString(raw.source);
  if (!unitId || !code || !name || !level || !effectiveOn || !changeType || !source) return null;
  return {
    unitId,
    code,
    name,
    level,
    effectiveOn,
    changeType,
    areaFraction: typeof raw.areaFraction === "number" ? raw.areaFraction : null,
    source,
  };
}

function parseVersionEntry(raw: unknown): AdminVersionEntry | null {
  if (!isRecord(raw)) return null;
  const id = asString(raw.id);
  const name = asString(raw.name);
  const validFrom = asString(raw.validFrom);
  const source = asString(raw.source);
  if (!id || !name || !validFrom || !source) return null;
  return {
    id,
    name,
    validFrom,
    validTo: asString(raw.validTo),
    source,
  };
}

export async function searchAdminUnits(
  params: { query: string; asOfDate: string; level: "auto" | AdminLevel; limit?: number },
  signal: AbortSignal,
): Promise<AdminSearchResponse> {
  const { data, error } = await getSupabaseBrowser()
    .rpc("search_admin_units", {
      search_query: params.query.trim(),
      as_of_date: params.asOfDate,
      level_filter: params.level === "auto" ? undefined : params.level,
      max_results: params.limit ?? 25,
    })
    .abortSignal(signal);

  if (error) throw error;
  if (!isRecord(data) || !Array.isArray(data.items)) {
    throw new Error("Kết quả tra cứu địa giới không đúng định dạng.");
  }

  return {
    asOfDate: asString(data.asOfDate) ?? params.asOfDate,
    coverage: parseCoverage(data.coverage),
    items: data.items.flatMap((item) => {
      const parsed = parseSearchItem(item);
      return parsed ? [parsed] : [];
    }),
  };
}

export async function getAdminUnitDetail(unitId: string, signal: AbortSignal): Promise<AdminUnitDetail | null> {
  const { data, error } = await getSupabaseBrowser()
    .rpc("get_admin_unit_detail", { unit_id: unitId })
    .abortSignal(signal);

  if (error) throw error;
  if (data === null) return null;

  const base = parseSearchItem(data);
  if (!base || !isRecord(data)) {
    throw new Error("Chi tiết địa bàn không đúng định dạng.");
  }

  const geometry = isGeometry(data.geometry) ? data.geometry : null;
  const predecessors = Array.isArray(data.predecessors)
    ? data.predecessors.flatMap((entry) => {
        const parsed = parseLineageEntry(entry);
        return parsed ? [parsed] : [];
      })
    : [];
  const successors = Array.isArray(data.successors)
    ? data.successors.flatMap((entry) => {
        const parsed = parseLineageEntry(entry);
        return parsed ? [parsed] : [];
      })
    : [];
  const versions = Array.isArray(data.versions)
    ? data.versions.flatMap((entry) => {
        const parsed = parseVersionEntry(entry);
        return parsed ? [parsed] : [];
      })
    : [];

  return {
    ...base,
    geometry,
    predecessors,
    successors,
    versions,
  };
}

export function selectedAdminUnitFromFeature(feature: Feature): SelectedAdminUnit | null {
  const props = feature.properties;
  if (!isRecord(props)) return null;
  const id = asString(props.id) ?? asString(props.adminUnitId) ?? (typeof feature.id === "string" ? feature.id : null);
  const name = asString(props.name);
  const code = asString(props.code) ?? "";
  const level = asAdminLevel(props.level) ?? "province";
  if (!id || !name) return null;

  return {
    id,
    code,
    name,
    level,
    validFrom: asString(props.validFrom),
    validTo: asString(props.validTo),
    parentId: asString(props.parentId),
    parentName: asString(props.parentName),
    regionName: asString(props.region),
    source: asString(props.source),
    bounds: featureBoundsTuple(feature),
    geometry: feature.geometry ?? null,
  };
}
