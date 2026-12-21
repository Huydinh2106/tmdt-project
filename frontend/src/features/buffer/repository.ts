import type { LngLatBoundsTuple } from "@/features/map/types/map-provider";
import type { AdminLevel } from "@/features/map/types/workspace-contracts";
import { getSupabaseBrowser } from "@/lib/supabase/browser";
import type {
  BufferDemographicsSummary,
  BufferH3Summary,
  BufferIntersectingUnit,
  BufferNearestPoi,
  BufferPoiCategoryItem,
  BufferZoneAnalysis,
  MultiRingBufferAnalysis,
  MultiRingEntry,
  MultiRingMetricsSlice,
} from "./types";

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value && typeof value === "object" && !Array.isArray(value));
}

function asNumber(value: unknown): number | null {
  if (typeof value === "number" && Number.isFinite(value)) return value;
  if (typeof value === "string" && value.trim() !== "") {
    const num = Number(value);
    return Number.isFinite(num) ? num : null;
  }
  return null;
}

function asString(value: unknown): string | null {
  return typeof value === "string" && value.trim().length > 0 ? value.trim() : null;
}

function asAdminLevel(value: unknown): AdminLevel | null {
  return value === "province" || value === "district" || value === "commune" ? value : null;
}

function parseBoundsTuple(raw: unknown): LngLatBoundsTuple | null {
  if (!Array.isArray(raw) || raw.length !== 4) return null;
  const w = asNumber(raw[0]);
  const s = asNumber(raw[1]);
  const e = asNumber(raw[2]);
  const n = asNumber(raw[3]);
  if (w === null || s === null || e === null || n === null) return null;
  return [w, s, e, n];
}

function parseCategoryList(raw: unknown): BufferPoiCategoryItem[] {
  if (!Array.isArray(raw)) return [];
  return raw.flatMap((entry) => {
    if (!isRecord(entry)) return [];
    const category = asString(entry.category);
    const count = asNumber(entry.count);
    if (!category || count === null) return [];
    return [{ category, count: Math.max(0, Math.round(count)) }];
  });
}

function parseNearestPois(raw: unknown): BufferNearestPoi[] {
  if (!Array.isArray(raw)) return [];
  return raw.flatMap((entry) => {
    if (!isRecord(entry)) return [];
    const id = asString(entry.id);
    const name = asString(entry.name);
    const category = asString(entry.category) ?? "Khác";
    const lng = asNumber(entry.lng);
    const lat = asNumber(entry.lat);
    if (!id || !name || lng === null || lat === null) return [];
    return [
      {
        id,
        name,
        category,
        source: asString(entry.source) ?? "",
        address: asString(entry.address),
        adminUnitId: asString(entry.adminUnitId),
        adminUnitName: asString(entry.adminUnitName),
        coordinates: [lng, lat],
        distanceMeters: Math.max(0, Math.round(asNumber(entry.distanceMeters) ?? 0)),
      },
    ];
  });
}

function parseIntersectingUnits(raw: unknown): BufferIntersectingUnit[] {
  if (!Array.isArray(raw)) return [];
  return raw.flatMap((entry) => {
    if (!isRecord(entry)) return [];
    const id = asString(entry.id);
    const name = asString(entry.name);
    const level = asAdminLevel(entry.level);
    if (!id || !name || !level) return [];
    return [
      {
        id,
        code: asString(entry.code) ?? "",
        name,
        level,
        parentName: asString(entry.parentName),
        bounds: parseBoundsTuple(entry.bounds),
        unitAreaKm2: asNumber(entry.unitAreaKm2) ?? 0,
        intersectionAreaKm2: asNumber(entry.intersectionAreaKm2) ?? 0,
        unitOverlapPct: asNumber(entry.unitOverlapPct) ?? 0,
        bufferSharePct: asNumber(entry.bufferSharePct) ?? 0,
        population: asNumber(entry.population),
        estimatedPopulation: asNumber(entry.estimatedPopulation),
        estimatedHouseholds: asNumber(entry.estimatedHouseholds),
        incomePerCapitaMonthlyVnd: asNumber(entry.incomePerCapitaMonthlyVnd),
        periodStart: asString(entry.periodStart),
        periodEnd: asString(entry.periodEnd),
        source: asString(entry.source),
      },
    ];
  });
}

function parseDemographicsSummary(raw: unknown): BufferDemographicsSummary {
  if (!isRecord(raw)) {
    return {
      spatialLevel: null,
      intersectingUnitCount: 0,
      coveredAreaKm2: 0,
      landCoveragePct: 0,
      estimatedPopulation: null,
      populationDensityPerKm2: null,
      estimatedHouseholds: null,
      estimatedIncomeMonthlyVnd: null,
      periodStart: null,
      periodEnd: null,
      source: null,
      incomePeriodStart: null,
      incomePeriodEnd: null,
      incomeSource: null,
      intersectingUnits: [],
    };
  }
  return {
    spatialLevel: asAdminLevel(raw.spatialLevel),
    intersectingUnitCount: Math.max(0, Math.round(asNumber(raw.intersectingUnitCount) ?? 0)),
    coveredAreaKm2: asNumber(raw.coveredAreaKm2) ?? 0,
    landCoveragePct: asNumber(raw.landCoveragePct) ?? 0,
    estimatedPopulation: asNumber(raw.estimatedPopulation),
    populationDensityPerKm2: asNumber(raw.populationDensityPerKm2),
    estimatedHouseholds: asNumber(raw.estimatedHouseholds),
    estimatedIncomeMonthlyVnd: asNumber(raw.estimatedIncomeMonthlyVnd),
    periodStart: asString(raw.periodStart),
    periodEnd: asString(raw.periodEnd),
    source: asString(raw.source),
    incomePeriodStart: asString(raw.incomePeriodStart),
    incomePeriodEnd: asString(raw.incomePeriodEnd),
    incomeSource: asString(raw.incomeSource),
    intersectingUnits: parseIntersectingUnits(raw.intersectingUnits),
  };
}

function parseH3Summary(raw: unknown): BufferH3Summary {
  if (!isRecord(raw)) {
    return {
      periodStart: null,
      resolution: null,
      cellCount: 0,
      totalPoiMetric: 0,
      avgPoiMetric: 0,
    };
  }
  return {
    periodStart: asString(raw.periodStart),
    resolution: asNumber(raw.resolution),
    cellCount: Math.max(0, Math.round(asNumber(raw.cellCount) ?? 0)),
    totalPoiMetric: asNumber(raw.totalPoiMetric) ?? 0,
    avgPoiMetric: asNumber(raw.avgPoiMetric) ?? 0,
  };
}

function parseBufferZonePayload(
  raw: unknown,
  fallbackCenter: [number, number],
  fallbackRadius: number,
  fallbackDate: string,
): BufferZoneAnalysis {
  const rec = isRecord(raw) ? raw : {};
  const centerArr = Array.isArray(rec.center) ? rec.center : [];
  const lng = asNumber(centerArr[0]) ?? fallbackCenter[0];
  const lat = asNumber(centerArr[1]) ?? fallbackCenter[1];
  const radiusMeters = asNumber(rec.radiusMeters) ?? fallbackRadius;
  const areaKm2 =
    asNumber(rec.areaKm2) ?? Number((Math.PI * Math.pow(radiusMeters / 1000, 2)).toFixed(3));
  const totalPois = Math.max(0, Math.round(asNumber(rec.totalPois) ?? 0));
  const demographics = parseDemographicsSummary(rec.demographics);
  const estPop = demographics.estimatedPopulation;
  const poisPer10kPop =
    asNumber(rec.poisPer10kPop) ??
    (estPop !== null && estPop > 0 ? Number(((totalPois * 10_000) / estPop).toFixed(2)) : null);

  return {
    center: [lng, lat],
    asOfDate: asString(rec.asOfDate) ?? fallbackDate,
    radiusMeters,
    areaKm2,
    categoryFilter: asString(rec.categoryFilter),
    totalPois,
    densityPerKm2:
      asNumber(rec.densityPerKm2) ?? (areaKm2 > 0 ? Number((totalPois / areaKm2).toFixed(2)) : 0),
    poisPer10kPop,
    byCategory: parseCategoryList(rec.byCategory),
    nearestPois: parseNearestPois(rec.nearestPois),
    demographics,
    h3Summary: parseH3Summary(rec.h3Summary),
  };
}

function parseMetricsSlice(raw: unknown): MultiRingMetricsSlice {
  const rec = isRecord(raw) ? raw : {};
  const areaKm2 = asNumber(rec.areaKm2) ?? 0;
  const count = asNumber(rec.totalPois);
  return {
    areaKm2,
    totalPois: Math.max(0, Math.round(count ?? 0)),
    densityPerKm2: asNumber(rec.densityPerKm2) ??
      (areaKm2 > 0 && count !== null && count >= 0 ? Number((count / areaKm2).toFixed(2)) : null),
    poisPer10kPop: asNumber(rec.poisPer10kPop),
    estimatedPopulation: asNumber(rec.estimatedPopulation),
    populationDensityPerKm2: asNumber(rec.populationDensityPerKm2),
    estimatedHouseholds: asNumber(rec.estimatedHouseholds),
    estimatedIncomeMonthlyVnd: asNumber(rec.estimatedIncomeMonthlyVnd),
  };
}

export async function analyzeBufferZone(
  params: {
    lng: number;
    lat: number;
    radiusMeters: number;
    category?: string | null;
    asOfDate: string;
  },
  signal?: AbortSignal,
): Promise<BufferZoneAnalysis> {
  const supabase = getSupabaseBrowser();
  const cleanCategory = params.category?.trim() ? params.category.trim() : undefined;

  let query = supabase.rpc("analyze_buffer_zone", {
    p_lng: params.lng,
    p_lat: params.lat,
    p_radius_meters: params.radiusMeters,
    p_category: cleanCategory,
    p_as_of_date: params.asOfDate,
  });
  if (signal) query = query.abortSignal(signal);

  const { data, error } = await query;

  // Graceful compatibility fallback if database still has the 4-parameter RPC signature
  if (error && (error.code === "PGRST202" || /p_as_of_date/i.test(error.message))) {
    let fallbackQuery = supabase.rpc("analyze_buffer_zone", {
      p_lng: params.lng,
      p_lat: params.lat,
      p_radius_meters: params.radiusMeters,
      p_category: cleanCategory,
    });
    if (signal) fallbackQuery = fallbackQuery.abortSignal(signal);
    const fallbackRes = await fallbackQuery;
    if (fallbackRes.error) {
      throw new Error(fallbackRes.error.message || "Không thể phân tích vùng bán kính.");
    }
    return parseBufferZonePayload(
      fallbackRes.data,
      [params.lng, params.lat],
      params.radiusMeters,
      params.asOfDate,
    );
  }

  if (error) {
    throw new Error(error.message || "Không thể phân tích vùng bán kính.");
  }

  return parseBufferZonePayload(data, [params.lng, params.lat], params.radiusMeters, params.asOfDate);
}

export async function analyzeMultiRingBuffer(
  params: {
    lng: number;
    lat: number;
    radiiMeters: number[];
    category?: string | null;
    asOfDate: string;
  },
  signal?: AbortSignal,
): Promise<MultiRingBufferAnalysis> {
  const supabase = getSupabaseBrowser();
  const sortedRadii = Array.from(
    new Set(params.radiiMeters.map((r) => Math.min(25_000, Math.max(100, Math.round(r))))),
  ).sort((a, b) => a - b);
  const cleanCategory = params.category?.trim() ? params.category.trim() : undefined;

  let query = supabase.rpc("analyze_multi_ring_buffer", {
    p_lng: params.lng,
    p_lat: params.lat,
    p_radii_meters: sortedRadii,
    p_category: cleanCategory,
    p_as_of_date: params.asOfDate,
  });
  if (signal) query = query.abortSignal(signal);

  const { data, error } = await query;

  // Fallback to parallel single-ring evaluations if multi-ring RPC is not yet deployed on remote
  if (error && error.code === "PGRST202") {
    const singles = await Promise.all(
      sortedRadii.map((radiusMeters) =>
        analyzeBufferZone(
          {
            lng: params.lng,
            lat: params.lat,
            radiusMeters,
            category: cleanCategory,
            asOfDate: params.asOfDate,
          },
          signal,
        ),
      ),
    );
    const outer = singles[singles.length - 1];
    const rings: MultiRingEntry[] = singles.map((item, idx) => {
      const prev = idx > 0 ? singles[idx - 1] : null;
      const bandArea = Number(Math.max(0, item.areaKm2 - (prev?.areaKm2 ?? 0)).toFixed(3));
      const bandPois = Math.max(0, item.totalPois - (prev?.totalPois ?? 0));
      const cumPop = item.demographics.estimatedPopulation;
      const prevPop = prev?.demographics.estimatedPopulation ?? 0;
      const bandPop = cumPop !== null ? Math.max(0, cumPop - prevPop) : null;
      const cumHh = item.demographics.estimatedHouseholds;
      const prevHh = prev?.demographics.estimatedHouseholds ?? 0;
      const bandHh = cumHh !== null ? Math.max(0, cumHh - prevHh) : null;
      const cumInc = item.demographics.estimatedIncomeMonthlyVnd;
      const prevInc = prev?.demographics.estimatedIncomeMonthlyVnd ?? null;
      let bandInc: number | null = cumInc;
      if (cumInc !== null && prevInc !== null && cumPop !== null && bandPop !== null && bandPop > 0) {
        bandInc = Math.round((cumInc * cumPop - prevInc * prevPop) / bandPop);
      }

      return {
        innerRadiusMeters: prev ? prev.radiusMeters : 0,
        radiusMeters: item.radiusMeters,
        cumulative: {
          areaKm2: item.areaKm2,
          totalPois: item.totalPois,
          densityPerKm2: item.densityPerKm2,
          poisPer10kPop: item.poisPer10kPop,
          estimatedPopulation: cumPop,
          populationDensityPerKm2: item.demographics.populationDensityPerKm2,
          estimatedHouseholds: cumHh,
          estimatedIncomeMonthlyVnd: cumInc,
        },
        band: {
          areaKm2: bandArea,
          totalPois: bandPois,
          densityPerKm2: bandArea > 0 ? Number((bandPois / bandArea).toFixed(2)) : null,
          poisPer10kPop: bandPop !== null && bandPop > 0 ? Number(((bandPois * 10_000) / bandPop).toFixed(2)) : null,
          estimatedPopulation: bandPop,
          populationDensityPerKm2:
            bandPop !== null && bandArea > 0 ? Number((bandPop / bandArea).toFixed(1)) : null,
          estimatedHouseholds: bandHh,
          estimatedIncomeMonthlyVnd: bandInc,
        },
        topCategories: item.byCategory.slice(0, 4),
      };
    });

    return {
      center: [params.lng, params.lat],
      asOfDate: params.asOfDate,
      categoryFilter: cleanCategory ?? null,
      radiiMeters: sortedRadii,
      spatialLevel: outer?.demographics.spatialLevel ?? null,
      demographicsPeriodStart: outer?.demographics.periodStart ?? null,
      demographicsPeriodEnd: outer?.demographics.periodEnd ?? null,
      demographicsSource: outer?.demographics.source ?? null,
      incomePeriodStart: outer?.demographics.incomePeriodStart ?? null,
      incomePeriodEnd: outer?.demographics.incomePeriodEnd ?? null,
      incomeSource: outer?.demographics.incomeSource ?? null,
      rings,
      outerIntersectingUnits: outer?.demographics.intersectingUnits ?? [],
    };
  }

  if (error) {
    throw new Error(error.message || "Không thể phân tích đa vành đai bán kính.");
  }

  const rec = isRecord(data) ? data : {};
  const centerArr = Array.isArray(rec.center) ? rec.center : [];
  const lng = asNumber(centerArr[0]) ?? params.lng;
  const lat = asNumber(centerArr[1]) ?? params.lat;
  const rawRings = Array.isArray(rec.rings) ? rec.rings : [];

  const rings: MultiRingEntry[] = rawRings.flatMap((entry) => {
    if (!isRecord(entry)) return [];
    const radiusMeters = asNumber(entry.radiusMeters);
    if (radiusMeters === null) return [];
    return [
      {
        innerRadiusMeters: Math.max(0, Math.round(asNumber(entry.innerRadiusMeters) ?? 0)),
        radiusMeters: Math.round(radiusMeters),
        cumulative: parseMetricsSlice(entry.cumulative),
        band: parseMetricsSlice(entry.band),
        topCategories: parseCategoryList(entry.topCategories),
      },
    ];
  });

  const parsedRadii = Array.isArray(rec.radiiMeters)
    ? rec.radiiMeters.map(asNumber).filter((v): v is number => v !== null)
    : sortedRadii;

  return {
    center: [lng, lat],
    asOfDate: asString(rec.asOfDate) ?? params.asOfDate,
    categoryFilter: asString(rec.categoryFilter),
    radiiMeters: parsedRadii.length > 0 ? parsedRadii : sortedRadii,
    spatialLevel: asAdminLevel(rec.spatialLevel),
    demographicsPeriodStart: asString(rec.demographicsPeriodStart),
    demographicsPeriodEnd: asString(rec.demographicsPeriodEnd),
    demographicsSource: asString(rec.demographicsSource),
    incomePeriodStart: asString(rec.incomePeriodStart),
    incomePeriodEnd: asString(rec.incomePeriodEnd),
    incomeSource: asString(rec.incomeSource),
    rings,
    outerIntersectingUnits: parseIntersectingUnits(rec.outerIntersectingUnits),
  };
}
