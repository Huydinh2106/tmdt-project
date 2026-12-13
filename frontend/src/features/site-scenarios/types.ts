import type {
  BufferPoiCategoryItem,
  BufferSurveyMode,
  MultiRingMetricMode,
  MultiRingMetricsSlice,
} from "@/features/buffer/types";

export const MAX_SCENARIOS_PER_ACCOUNT = 50;
export const MIN_COMPARE_SITES = 2;
export const MAX_COMPARE_SITES = 3;
export const MAX_COMPARE_RINGS = 4;

/** Metrics captured at save time, shown as a quick preview in the saved list (comparisons recompute live). */
export type ScenarioRingPreview = {
  radiusMeters: number;
  population: number | null;
  pois: number;
  incomeMonthlyVnd: number | null;
};

export type SiteScenario = {
  id: string;
  name: string;
  note: string | null;
  placeLabel: string | null;
  center: [number, number];
  mode: BufferSurveyMode;
  radiiMeters: number[];
  ringMetricMode: MultiRingMetricMode;
  category: string | null;
  asOfDate: string;
  preview: ScenarioRingPreview[];
  createdAt: string;
  updatedAt: string;
};

/** Everything needed to save the survey currently open in the radius tab. */
export type ScenarioDraft = {
  placeLabel: string | null;
  center: [number, number];
  mode: BufferSurveyMode;
  radiiMeters: number[];
  ringMetricMode: MultiRingMetricMode;
  category: string | null;
  asOfDate: string;
  preview: ScenarioRingPreview[];
};

export type ScenarioSortKey = "recent" | "name" | "population";

/** One ring of one site, recomputed on the shared comparison ring set. */
export type CompareRing = {
  innerRadiusMeters: number;
  radiusMeters: number;
  cumulative: MultiRingMetricsSlice;
  band: MultiRingMetricsSlice;
  topCategories: BufferPoiCategoryItem[];
};

export type CompareSiteResult = {
  scenarioId: string;
  rings: CompareRing[];
};
