import { hanoiId, hanoiSince, historicalHanoiId, isHanoiUnit } from "./hanoi";
import type { Feature } from "geojson";
import { listDemographicsForUnit } from "@/features/demographics/repository";
import demoFixture from "@/features/demographics/fixtures/demo-series.json";
import { H3_NO_DATA_COLOR } from "@/features/h3/types";
import { featureBoundsTuple, isGeometry, searchText } from "@/features/layers/geojson";
import type { LngLatBoundsTuple, MapChoroplethScale, MapSelection } from "@/features/map/types/map-provider";
import {
  isUnitValidOnDate,
  type AdminLevel,
  type SelectedAdminUnit,
} from "@/features/map/types/workspace-contracts";
import { getPoiStats } from "@/features/poi/repository";
import { getSupabaseBrowser } from "@/lib/supabase/browser";
import type {
  AdminChoroplethMode,
  AdminComparisonProfile,
  AdminDateCoverage,
  AdminLineageEntry,
  AdminRankedUnit,
  AdminRankSortBy,
  AdminSearchItem,
  AdminSearchResponse,
  AdminUnitDetail,
  AdminVersionEntry,
} from "./types";

export function adminUnitsSearchQueryKey(
  userId: string | null,
  query: string,
  referenceDate: string,
  level: "auto" | AdminLevel,
  limit: number,
) {
  return ["admin-units-search", userId, query, referenceDate, level, limit] as const;
}

export function adminUnitDetailQueryKey(userId: string | null, unitId: string | null) {
  return ["admin-unit-detail", userId, unitId] as const;
}

export function sameBounds(a: LngLatBoundsTuple | null, b: LngLatBoundsTuple | null): boolean {
  if (!a || !b) return false;
  return a.every((value, index) => Math.abs(value - b[index]!) < 1e-6);
}

export function buildAdminSelection(
  unit: SelectedAdminUnit,
  fallbackCenter: [number, number] = [105.85, 21.03],
): MapSelection {
  const center: [number, number] = unit.bounds
    ? [(unit.bounds[0] + unit.bounds[2]) / 2, (unit.bounds[1] + unit.bounds[3]) / 2]
    : fallbackCenter;

  return {
    layerId: "dia-gioi",
    at: center,
    feature: {
      type: "Feature",
      id: unit.id,
      geometry: unit.geometry ?? { type: "Point", coordinates: center },
      properties: {
        id: unit.id,
        name: unit.name,
        code: unit.code,
        level: unit.level,
        parentId: unit.parentId,
        parentName: unit.parentName,
        region: unit.regionName,
        validFrom: unit.validFrom,
        validTo: unit.validTo,
        source: unit.source,
      },
    },
  };
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value && typeof value === "object" && !Array.isArray(value));
}

function asString(value: unknown): string | null {
  return typeof value === "string" ? value : null;
}

function asNumber(value: unknown): number | null {
  if (typeof value === "number" && Number.isFinite(value)) return value;
  if (typeof value === "string" && value.trim() !== "") {
    const parsed = Number(value);
    if (Number.isFinite(parsed)) return parsed;
  }
  return null;
}

function asAdminLevel(value: unknown): AdminLevel | null {
  if (value === "province" || value === "district" || value === "commune") return value;
  return null;
}

function asBounds(value: unknown): LngLatBoundsTuple | null {
  if (!Array.isArray(value) || value.length !== 4) return null;
  const numbers = value.map((item) => asNumber(item));
  if (numbers.some((item) => item === null)) return null;
  return numbers as LngLatBoundsTuple;
}

function shiftIsoDateDays(isoDate: string, deltaDays: number): string {
  const [y, m, d] = isoDate.split("-").map(Number);
  if (!y || !m || !d) return isoDate;
  const utc = new Date(Date.UTC(y, m - 1, d + deltaDays));
  const year = utc.getUTCFullYear();
  const month = String(utc.getUTCMonth() + 1).padStart(2, "0");
  const day = String(utc.getUTCDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

export function parsePostgresDateRange(raw: unknown): { validFrom: string | null; validTo: string | null } {
  if (typeof raw !== "string") return { validFrom: null, validTo: null };
  const match = /^([[(])(\d{4}-\d{2}-\d{2})?,(\d{4}-\d{2}-\d{2})?([\])])$/.exec(raw.trim());
  if (!match) return { validFrom: null, validTo: null };
  const [, lowerBracket, lowerRaw, upperRaw, upperBracket] = match;
  const validFrom = lowerRaw ? (lowerBracket === "(" ? shiftIsoDateDays(lowerRaw, 1) : lowerRaw) : null;
  const validTo = upperRaw ? (upperBracket === "]" ? shiftIsoDateDays(upperRaw, 1) : upperRaw) : null;
  return { validFrom, validTo };
}

function extractJoinedRegionName(raw: unknown): string | null {
  if (Array.isArray(raw)) {
    const first = raw[0];
    return isRecord(first) ? asString(first.name) : null;
  }
  if (isRecord(raw)) return asString(raw.name);
  return null;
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
  // Search the city's directory before applying the result limit. A national top-N
  // search would hide local wards whose names also occur in other provinces.
  const cityId = params.asOfDate >= hanoiSince ? hanoiId : historicalHanoiId;
  const includeWards = cityId === hanoiId && (params.level === "auto" || params.level === "commune");
  const [response, wards] = await Promise.all([
    getSupabaseBrowser()
      .rpc("search_admin_units", {
        search_query: "01",
        as_of_date: params.asOfDate,
        level_filter: "province",
        max_results: 1,
      })
      .abortSignal(signal),
    includeWards
      ? listCommunesForProvince({ id: cityId, name: "Thành phố Hà Nội", regionName: null }, params.asOfDate, signal)
      : [],
  ]);
  const { data, error } = response;
  if (error) throw error;
  if (!isRecord(data) || !Array.isArray(data.items)) {
    throw new Error("Kết quả tra cứu địa giới không đúng định dạng.");
  }
  const city = parseSearchItem(data.items[0]);
  const items = city?.id === cityId && (params.level === "auto" || params.level === "province")
    ? [city, ...wards]
    : wards;
  const q = searchText(params.query.trim());
  return {
    asOfDate: asString(data.asOfDate) ?? params.asOfDate,
    coverage: parseCoverage(data.coverage),
    items: items
      .filter((item) => searchText(item.name).includes(q) || item.code.includes(q))
      .slice(0, params.limit ?? 25),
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

  if (!isHanoiUnit(base)) return null;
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

export async function listCommunesForProvince(
  province: { id: string; name: string; regionName: string | null },
  referenceDate: string,
  signal: AbortSignal,
): Promise<AdminSearchItem[]> {
  const { data, error } = await getSupabaseBrowser()
    .from("admin_units")
    .select("id, code, name, level, parent_id, source, valid_during, admin_regions(name)")
    .eq("parent_id", province.id)
    .eq("level", "commune")
    .order("name", { ascending: true })
    .limit(1000)
    .abortSignal(signal);

  if (error) throw error;

  const items: AdminSearchItem[] = [];
  for (const row of data) {
    const { validFrom, validTo } = parsePostgresDateRange(row.valid_during);
    if (!isUnitValidOnDate(validFrom, validTo, referenceDate)) continue;
    const regionName = extractJoinedRegionName(row.admin_regions) ?? province.regionName;
    items.push({
      id: row.id,
      code: row.code,
      name: row.name,
      level: "commune",
      validFrom,
      validTo,
      parentId: row.parent_id,
      parentName: province.name,
      regionName,
      source: row.source,
      bounds: null,
    });
  }
  return items;
}

export async function getCommuneCountsByProvince(
  provinceIds: string[],
  referenceDate: string,
  signal: AbortSignal,
): Promise<Record<string, number>> {
  if (provinceIds.length === 0) return {};
  const supabase = getSupabaseBrowser();
  const pageSize = 1000;
  const counts: Record<string, number> = {};

  for (let offset = 0; offset < 5000; offset += pageSize) {
    const { data, error } = await supabase
      .from("admin_units")
      .select("parent_id, valid_during")
      .eq("level", "commune")
      .in("parent_id", provinceIds)
      .order("id", { ascending: true })
      .range(offset, offset + pageSize - 1)
      .abortSignal(signal);

    if (error) throw error;

    for (const row of data) {
      if (!row.parent_id) continue;
      const { validFrom, validTo } = parsePostgresDateRange(row.valid_during);
      if (!isUnitValidOnDate(validFrom, validTo, referenceDate)) continue;
      counts[row.parent_id] = (counts[row.parent_id] ?? 0) + 1;
    }

    if (data.length < pageSize) break;
  }

  return counts;
}

export type UnitDemographicsSummary = {
  population: number | null;
  households: number | null;
  incomePerCapitaMonthlyVnd: number | null;
};

export async function getDemographicsMetricsByUnits(
  unitIds: string[],
  signal: AbortSignal,
): Promise<Record<string, UnitDemographicsSummary>> {
  const uniqueIds = Array.from(new Set(unitIds.filter(Boolean)));
  if (uniqueIds.length === 0) return {};

  const result: Record<string, UnitDemographicsSummary> = {};

  if (process.env.NEXT_PUBLIC_DEMOGRAPHICS_FIXTURE === "true") {
    const sorted = [...demoFixture.records].sort((a, b) => b.periodEnd.localeCompare(a.periodEnd));
    for (const record of sorted) {
      if (!uniqueIds.includes(record.adminUnitId)) continue;
      const prev = result[record.adminUnitId] ?? {
        population: null,
        households: null,
        incomePerCapitaMonthlyVnd: null,
      };
      result[record.adminUnitId] = {
        population: prev.population ?? record.population,
        households: prev.households ?? record.households,
        incomePerCapitaMonthlyVnd: prev.incomePerCapitaMonthlyVnd ?? record.incomePerCapitaMonthlyVnd,
      };
    }
    return result;
  }

  const supabase = getSupabaseBrowser();
  const chunkSize = 90;
  const chunks: string[][] = [];
  for (let i = 0; i < uniqueIds.length; i += chunkSize) {
    chunks.push(uniqueIds.slice(i, i + chunkSize));
  }

  const responses = await Promise.all(
    chunks.map(async (chunk) => {
      const { data, error } = await supabase
        .from("demographics_timeseries")
        .select("admin_unit_id, population, households, income_per_capita_monthly_vnd, period_end, period_start")
        .in("admin_unit_id", chunk)
        .order("period_end", { ascending: false })
        .order("period_start", { ascending: false })
        .order("source", { ascending: true })
        .limit(1000)
        .abortSignal(signal);
      if (error) throw error;
      return data;
    }),
  );

  for (const rows of responses) {
    for (const row of rows) {
      const prev = result[row.admin_unit_id] ?? {
        population: null,
        households: null,
        incomePerCapitaMonthlyVnd: null,
      };
      result[row.admin_unit_id] = {
        population: prev.population ?? row.population,
        households: prev.households ?? row.households,
        incomePerCapitaMonthlyVnd: prev.incomePerCapitaMonthlyVnd ?? row.income_per_capita_monthly_vnd,
      };
    }
  }

  return result;
}

function parseRankedUnit(raw: unknown): AdminRankedUnit | null {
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
    validFrom: null,
    validTo: null,
    parentId: asString(raw.parentId),
    parentName: asString(raw.parentName),
    regionName: asString(raw.regionName),
    source: asString(raw.demographicsSource),
    bounds: asBounds(raw.bounds),
    population: asNumber(raw.population),
    households: asNumber(raw.households),
    incomePerCapitaMonthlyVnd: asNumber(raw.incomePerCapitaMonthlyVnd),
    poiCount: asNumber(raw.poiCount) ?? 0,
    poisPer10kPop: asNumber(raw.poisPer10kPop),
    periodStart: asString(raw.periodStart),
    periodEnd: asString(raw.periodEnd),
    demographicsSource: asString(raw.demographicsSource),
  };
}

export async function rankAdminMarketUnits(
  params: {
    asOfDate: string;
    poiCategory?: string;
    minPopulation?: number | null;
    minIncome?: number | null;
    sortBy: AdminRankSortBy;
    limit?: number;
  },
  signal: AbortSignal,
): Promise<AdminRankedUnit[]> {
  const { data, error } = await getSupabaseBrowser()
    .rpc("rank_market_units", {
      p_as_of_date: params.asOfDate,
      p_level: "commune",
      p_parent_id: hanoiId,
      p_poi_category: params.poiCategory?.trim() || undefined,
      p_min_population: params.minPopulation ?? undefined,
      p_min_income: params.minIncome ?? undefined,
      p_sort_by: params.sortBy,
      p_limit: params.limit ?? 12,
    })
    .abortSignal(signal);

  if (error) throw error;
  if (!isRecord(data) || !Array.isArray(data.items)) {
    throw new Error("Kết quả xếp hạng địa bàn không đúng định dạng.");
  }

  return data.items.map(parseRankedUnit).filter((item): item is AdminRankedUnit => item !== null);
}

export async function getPoiCountsForProvinces(
  referenceDate: string,
  signal: AbortSignal,
): Promise<Record<string, number>> {
  if (referenceDate < hanoiSince) return {};
  const stats = await getPoiStats({ query: "", category: "", adminUnitId: hanoiId, bounds: null }, signal);
  return { [hanoiId]: stats.total };
}

export async function getPoiCountsForProvinceCommunes(
  provinceId: string,
  signal: AbortSignal,
): Promise<{
  provincePoiTotal: number;
  provinceAreaKm2: number | null;
  communePoiCounts: Record<string, number>;
  exhaustive: boolean;
}> {
  const { data, error } = await getSupabaseBrowser()
    .rpc("get_poi_stats", { p_admin_unit_id: provinceId, p_ward_limit: 50 })
    .abortSignal(signal);

  if (error) throw error;
  if (!isRecord(data)) {
    return { provincePoiTotal: 0, provinceAreaKm2: null, communePoiCounts: {}, exhaustive: false };
  }

  const total = asNumber(data.total) ?? 0;
  const areaKm2 = asNumber(data.scopeAreaKm2);
  const byWardRaw = Array.isArray(data.byWard) ? data.byWard : [];
  const communePoiCounts: Record<string, number> = {};
  let wardSum = 0;

  for (const entry of byWardRaw) {
    if (!isRecord(entry)) continue;
    const id = asString(entry.adminUnitId);
    const count = asNumber(entry.count);
    if (id && count !== null) {
      communePoiCounts[id] = count;
      wardSum += count;
    }
  }

  const exhaustive = byWardRaw.length < 50 || wardSum >= total;
  return {
    provincePoiTotal: total,
    provinceAreaKm2: areaKm2,
    communePoiCounts,
    exhaustive,
  };
}

export async function getAdminComparisonProfiles(
  units: AdminSearchItem[],
  signal: AbortSignal,
): Promise<AdminComparisonProfile[]> {
  return Promise.all(
    units.map(async (unit): Promise<AdminComparisonProfile> => {
      const [demoSeries, poiStats] = await Promise.all([
        listDemographicsForUnit(unit.id, signal),
        getPoiStats({ query: "", category: "", adminUnitId: unit.id, bounds: null }, signal),
      ]);

      const population = demoSeries.find((r) => r.population !== null)?.population ?? null;
      const households = demoSeries.find((r) => r.households !== null)?.households ?? null;
      const incomePerCapitaMonthlyVnd =
        demoSeries.find((r) => r.incomePerCapitaMonthlyVnd !== null)?.incomePerCapitaMonthlyVnd ?? null;

      // Compute real population change across periods only within the same source when >= 2 periods exist.
      const bySource = new Map<string, typeof demoSeries>();
      for (const row of demoSeries) {
        if (row.population !== null && row.population > 0) {
          const group = bySource.get(row.source) ?? [];
          group.push(row);
          bySource.set(row.source, group);
        }
      }

      let populationGrowthPct: number | null = null;
      let populationGrowthSpan: string | null = null;
      for (const rows of bySource.values()) {
        const chronological = [...rows].sort((a, b) => a.periodStart.localeCompare(b.periodStart));
        const first = chronological[0];
        const last = chronological[chronological.length - 1];
        if (
          first &&
          last &&
          first.periodStart !== last.periodStart &&
          first.population !== null &&
          last.population !== null &&
          first.population > 0
        ) {
          populationGrowthPct = Number((((last.population - first.population) / first.population) * 100).toFixed(1));
          populationGrowthSpan = `${first.periodStart.slice(0, 4)}–${last.periodStart.slice(0, 4)}`;
          break;
        }
      }

      const areaKm2 = poiStats.scopeAreaKm2;
      const poiCount = poiStats.total;
      const densityPerKm2 =
        population !== null && areaKm2 !== null && areaKm2 > 0 ? Math.round(population / areaKm2) : null;
      const poisPer10kPop =
        population !== null && population > 0 ? Number(((poiCount * 10000) / population).toFixed(1)) : null;

      return {
        unit,
        population,
        households,
        incomePerCapitaMonthlyVnd,
        poiCount,
        areaKm2,
        densityPerKm2,
        poisPer10kPop,
        populationGrowthPct,
        populationGrowthSpan,
      };
    }),
  );
}

export function choroplethScaleForAdminMetric(
  mode: AdminChoroplethMode,
  level: "province" | "commune",
): MapChoroplethScale | undefined {
  if (mode === "none") return undefined;

  if (mode === "population") {
    return {
      property: "population",
      label: "Dân số địa bàn",
      unit: "người",
      fallbackColor: H3_NO_DATA_COLOR,
      stops:
        level === "province"
          ? [
              [0, "#dff4ec"],
              [1_500_000, "#8ed4be"],
              [3_500_000, "#38a386"],
              [8_000_000, "#066d56"],
            ]
          : [
              [0, "#dff4ec"],
              [15_000, "#8ed4be"],
              [45_000, "#38a386"],
              [90_000, "#066d56"],
            ],
    };
  }

  if (mode === "income") {
    return {
      property: "incomePerCapitaMonthlyVnd",
      label: "Thu nhập bình quân",
      unit: "VND/tháng",
      fallbackColor: H3_NO_DATA_COLOR,
      stops: [
        [3_500_000, "#fef0c7"],
        [5_500_000, "#f3be61"],
        [7_500_000, "#d88322"],
        [10_000_000, "#9a4a12"],
      ],
    };
  }

  return {
    property: "poiCount",
    label: "Số điểm POI",
    unit: "POI",
    fallbackColor: H3_NO_DATA_COLOR,
    stops:
      level === "province"
        ? [
            [0, "#fae1dc"],
            [300, "#eba091"],
            [1_200, "#cf5c49"],
            [3_500, "#8f291c"],
          ]
        : [
            [0, "#fae1dc"],
            [15, "#eba091"],
            [60, "#cf5c49"],
            [200, "#8f291c"],
          ],
  };
}
