import type { Geometry } from "geojson";
import type { AdminLevel, SelectedAdminUnit } from "@/features/map/types/workspace-contracts";

export type AdminDateCoverage = {
  minDate: string | null;
  maxDate: string | null;
  hasOpenEnded: boolean;
  hasAnyUnits: boolean;
  hasUnitsOnDate: boolean;
};

export type AdminSearchItem = Omit<SelectedAdminUnit, "geometry">;

export type AdminSearchResponse = {
  asOfDate: string;
  coverage: AdminDateCoverage;
  items: AdminSearchItem[];
};

export type AdminLineageEntry = {
  unitId: string;
  code: string;
  name: string;
  level: AdminLevel;
  effectiveOn: string;
  changeType: string;
  areaFraction: number | null;
  source: string;
};

export type AdminVersionEntry = {
  id: string;
  name: string;
  validFrom: string;
  validTo: string | null;
  source: string;
};

export type AdminUnitDetail = SelectedAdminUnit & {
  geometry: Geometry | null;
  predecessors: AdminLineageEntry[];
  successors: AdminLineageEntry[];
  versions: AdminVersionEntry[];
};

export type AdminExplorerView = "browse" | "rank" | "compare";

export type AdminChoroplethMode = "none" | "population" | "income" | "pois";

export type AdminRankGoal = "underserved" | "wealth" | "busy";

export type AdminRankSortBy = "underserved_desc" | "population_desc" | "income_desc" | "pois_desc" | "pois_asc";

export type AdminUnitMetrics = {
  population: number | null;
  households: number | null;
  incomePerCapitaMonthlyVnd: number | null;
  poiCount: number | null;
};

export type AdminRankedUnit = AdminSearchItem & {
  population: number | null;
  households: number | null;
  incomePerCapitaMonthlyVnd: number | null;
  poiCount: number;
  poisPer10kPop: number | null;
  periodStart: string | null;
  periodEnd: string | null;
  demographicsSource: string | null;
};

export type AdminComparisonProfile = {
  unit: AdminSearchItem;
  population: number | null;
  households: number | null;
  incomePerCapitaMonthlyVnd: number | null;
  poiCount: number | null;
  areaKm2: number | null;
  densityPerKm2: number | null;
  poisPer10kPop: number | null;
  populationGrowthPct: number | null;
  populationGrowthSpan: string | null;
};
