import type { DemographicMetric } from "@/features/demographics/map-metrics";
import { create } from "zustand";

/**
 * Isolated filter slices per feature module so teammates (Người 2–4)
 * can read/update their own filter criteria without colliding on shared keys.
 */
export type DemographicsFilterState = {
  periodStart: string | null;
  source: string | null;
  metric: DemographicMetric;
};

export type PoiFilterState = {
  query: string;
  sector: string;
  category: string;
  scope: "auto" | "admin" | "viewport";
};

export type H3FilterState = {
  periodStart: string | null;
  resolution: number | null;
  source: string | null;
  metric: string;
};

export const emptyDemographicsFilter: DemographicsFilterState = {
  periodStart: null,
  source: null,
  metric: "population",
};

export const emptyPoiFilter: PoiFilterState = {
  query: "",
  sector: "",
  category: "",
  scope: "auto",
};

export const emptyH3Filter: H3FilterState = {
  periodStart: null,
  resolution: null,
  source: null,
  metric: "poiCount",
};

type FilterState = {
  demographics: DemographicsFilterState;
  poi: PoiFilterState;
  h3: H3FilterState;
  setDemographicsFilter: (patch: Partial<DemographicsFilterState>) => void;
  resetDemographicsFilter: () => void;
  setPoiFilter: (patch: Partial<PoiFilterState>) => void;
  resetPoiFilter: () => void;
  setH3Filter: (patch: Partial<H3FilterState>) => void;
  resetH3Filter: () => void;
  resetAllFilters: () => void;
};

export const useFilterStore = create<FilterState>((set) => ({
  demographics: emptyDemographicsFilter,
  poi: emptyPoiFilter,
  h3: emptyH3Filter,
  setDemographicsFilter: (patch) =>
    set((state) => ({ demographics: { ...state.demographics, ...patch } })),
  resetDemographicsFilter: () => set({ demographics: emptyDemographicsFilter }),
  setPoiFilter: (patch) =>
    set((state) => ({
      poi: {
        ...state.poi,
        ...patch,
        query: patch.query !== undefined ? patch.query : state.poi.query,
      },
    })),
  resetPoiFilter: () => set({ poi: emptyPoiFilter }),
  setH3Filter: (patch) =>
    set((state) => ({ h3: { ...state.h3, ...patch } })),
  resetH3Filter: () => set({ h3: emptyH3Filter }),
  resetAllFilters: () =>
    set({
      demographics: emptyDemographicsFilter,
      poi: emptyPoiFilter,
      h3: emptyH3Filter,
    }),
}));
