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
