import type { LngLatBoundsTuple } from "@/features/map/types/map-provider";
import type { AdminLevel } from "@/features/map/types/workspace-contracts";

export const BUFFER_PRESET_RADII = [500, 1000, 3000, 5000] as const;
export type BufferPresetRadius = (typeof BUFFER_PRESET_RADII)[number];

export const DEFAULT_SINGLE_BUFFER_RADIUS = 1000;
export const DEFAULT_MULTI_RING_RADII: readonly number[] = [500, 1000, 3000];

/**
 * Synchronized 1-to-1 with `BUFFER_FILL_PALETTE` in `wemap-provider.ts`
 * so ring cards in the panel match concentric circles on the map.
 */
export const BUFFER_RING_COLORS = ["#08876a", "#0284c7", "#d97706", "#7c3aed"] as const;

export type BufferSurveyMode = "single" | "multi";
export type MultiRingMetricMode = "band" | "cumulative";

export type BufferPoiCategoryItem = {
  category: string;
  count: number;
};

export type BufferNearestPoi = {
  id: string;
  name: string;
  category: string;
  source: string;
  address: string | null;
  adminUnitId: string | null;
  adminUnitName: string | null;
  coordinates: [number, number];
  distanceMeters: number;
};

export type BufferIntersectingUnit = {
  id: string;
  code: string;
  name: string;
  level: AdminLevel;
  parentName: string | null;
  bounds: LngLatBoundsTuple | null;
  unitAreaKm2: number;
  intersectionAreaKm2: number;
  unitOverlapPct: number;
  bufferSharePct: number;
  population: number | null;
  estimatedPopulation: number | null;
  estimatedHouseholds: number | null;
  incomePerCapitaMonthlyVnd: number | null;
  periodStart: string | null;
  periodEnd: string | null;
  source: string | null;
};

export type BufferDemographicsSummary = {
  spatialLevel: AdminLevel | null;
  intersectingUnitCount: number;
  coveredAreaKm2: number;
  landCoveragePct: number;
  estimatedPopulation: number | null;
  populationDensityPerKm2: number | null;
  estimatedHouseholds: number | null;
  estimatedIncomeMonthlyVnd: number | null;
  periodStart: string | null;
  periodEnd: string | null;
  source: string | null;
  incomePeriodStart: string | null;
  incomePeriodEnd: string | null;
  incomeSource: string | null;
  intersectingUnits: BufferIntersectingUnit[];
};

export type BufferH3Summary = {
  periodStart: string | null;
  resolution: number | null;
  cellCount: number;
  totalPoiMetric: number;
  avgPoiMetric: number;
};

export type BufferZoneAnalysis = {
  center: [number, number];
  asOfDate: string;
  radiusMeters: number;
  areaKm2: number;
  categoryFilter: string | null;
  totalPois: number;
  densityPerKm2: number;
  poisPer10kPop: number | null;
  byCategory: BufferPoiCategoryItem[];
  nearestPois: BufferNearestPoi[];
  demographics: BufferDemographicsSummary;
  h3Summary: BufferH3Summary;
};

export type MultiRingMetricsSlice = {
  areaKm2: number;
  totalPois: number;
  densityPerKm2: number | null;
  poisPer10kPop: number | null;
  estimatedPopulation: number | null;
  populationDensityPerKm2: number | null;
  estimatedHouseholds: number | null;
  estimatedIncomeMonthlyVnd: number | null;
};

export type MultiRingEntry = {
  innerRadiusMeters: number;
  radiusMeters: number;
  cumulative: MultiRingMetricsSlice;
  band: MultiRingMetricsSlice;
  topCategories: BufferPoiCategoryItem[];
};

export type MultiRingBufferAnalysis = {
  center: [number, number];
  asOfDate: string;
  categoryFilter: string | null;
  radiiMeters: number[];
  spatialLevel: AdminLevel | null;
  demographicsPeriodStart: string | null;
  demographicsPeriodEnd: string | null;
  demographicsSource: string | null;
  incomePeriodStart: string | null;
  incomePeriodEnd: string | null;
  incomeSource: string | null;
  rings: MultiRingEntry[];
  outerIntersectingUnits: BufferIntersectingUnit[];
};

const radiusDecFmt = new Intl.NumberFormat("vi-VN", { maximumFractionDigits: 1 });

export function formatBufferRadius(meters: number): string {
  if (meters >= 1000) {
    return `${radiusDecFmt.format(meters / 1000)} km`;
  }
  return `${Math.round(meters)} m`;
}

export function describeTradeAreaBand(outerRadiusMeters: number): string {
  if (outerRadiusMeters <= 600) return "Đi bộ tiếp cận";
  if (outerRadiusMeters <= 1500) return "Di chuyển gần";
  if (outerRadiusMeters <= 3500) return "Phục vụ liên phường";
  return "Thu hút mở rộng";
}

export function formatMultiRingTitle(
  innerMeters: number,
  outerMeters: number,
  metricMode: MultiRingMetricMode,
): string {
  if (metricMode === "cumulative" || innerMeters <= 0) {
    return `0 – ${formatBufferRadius(outerMeters)}`;
  }
  return `${formatBufferRadius(innerMeters)} – ${formatBufferRadius(outerMeters)}`;
}

export function computeBufferBounds(
  lng: number,
  lat: number,
  radiusMeters: number,
  paddingFactor = 1.24,
): LngLatBoundsTuple {
  const padded = Math.max(100, radiusMeters) * paddingFactor;
  const latDelta = padded / 111_320;
  const lngDelta = padded / (111_320 * Math.max(0.15, Math.cos((lat * Math.PI) / 180)));
  return [lng - lngDelta, lat - latDelta, lng + lngDelta, lat + latDelta];
}

export function maxZoomForBufferRadius(radiusMeters: number): number {
  if (radiusMeters <= 500) return 15.6;
  if (radiusMeters <= 1200) return 14.6;
  if (radiusMeters <= 3200) return 13.3;
  if (radiusMeters <= 6000) return 12.4;
  return 11.4;
}

/**
 * Parses either `lat, lng` (Google Maps convention, e.g. `21.0285, 105.8542`)
 * or `lng, lat` (GeoJSON convention, e.g. `105.8542, 21.0285`) into `[lng, lat]`.
 */
export function parseFlexibleCoordinates(raw: string): [number, number] | null {
  const cleaned = raw
    .replace(/[°NSEWnsew]/g, " ")
    .trim();
  const parts = cleaned.split(/[\s,;]+/).filter(Boolean);
  if (parts.length !== 2) return null;

  const first = Number(parts[0]?.replace(",", "."));
  const second = Number(parts[1]?.replace(",", "."));
  if (!Number.isFinite(first) || !Number.isFinite(second)) return null;

  // Vietnam & regional auto-detection: latitude [5..26], longitude [99..122]
  if (first >= 5 && first <= 26 && second >= 99 && second <= 122) {
    return [Number(second.toFixed(6)), Number(first.toFixed(6))];
  }
  if (second >= 5 && second <= 26 && first >= 99 && first <= 122) {
    return [Number(first.toFixed(6)), Number(second.toFixed(6))];
  }

  // General WGS84 fallback: assume `lat, lng` when |first| <= 90 and |second| > 90
  if (Math.abs(first) <= 90 && Math.abs(second) <= 180 && Math.abs(second) > 90) {
    return [Number(second.toFixed(6)), Number(first.toFixed(6))];
  }
  if (Math.abs(second) <= 90 && Math.abs(first) <= 180) {
    return [Number(first.toFixed(6)), Number(second.toFixed(6))];
  }
  return null;
}
