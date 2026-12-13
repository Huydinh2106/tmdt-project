import { create } from "zustand";
import type { MultiRingMetricMode } from "@/features/buffer/types";
import {
  defaultCompareCategory,
  defaultCompareMetricMode,
  defaultCompareRings,
  mostSharedRing,
} from "./compare";
import { MAX_COMPARE_SITES, type SiteScenario } from "./types";

/** "open": dialog shown · "minimized": user went to look at one site on the map and can come back. */
export type CompareDialogState = "closed" | "open" | "minimized";

export type CompareSettings = {
  rings: number[];
  metricMode: MultiRingMetricMode;
  category: string;
  /** Sites were saved with different POI groups, so the comparison started on all groups. */
  mixedCategory: boolean;
  /** Also compute rings a site was not saved with (marked as extra). Off: each site shows only its saved rings. */
  fillMissing: boolean;
  detailRadius: number | null;
};

type SiteScenarioUiState = {
  selectedIds: string[];
  compareIds: string[];
  compare: CompareSettings;
  dialog: CompareDialogState;
  listExpanded: boolean;
  saveFormOpen: boolean;
  setSaveFormOpen: (open: boolean) => void;
  toggleSelected: (id: string) => void;
  clearSelected: () => void;
  forgetScenario: (id: string) => void;
  openCompare: (sites: SiteScenario[]) => void;
  updateCompare: (patch: Partial<CompareSettings>) => void;
  setDialog: (dialog: CompareDialogState) => void;
  setListExpanded: (expanded: boolean) => void;
};

const EMPTY_COMPARE: CompareSettings = {
  rings: [],
  metricMode: "cumulative",
  category: "",
  mixedCategory: false,
  fillMissing: false,
  detailRadius: null,
};

/**
 * Selection and comparison settings survive switching tabs or looking at one site on the map;
 * they reset on page reload.
 */
export const useSiteScenarioStore = create<SiteScenarioUiState>((set) => ({
  selectedIds: [],
  compareIds: [],
  compare: EMPTY_COMPARE,
  dialog: "closed",
  listExpanded: true,
  saveFormOpen: false,
  setSaveFormOpen: (saveFormOpen) => set({ saveFormOpen }),
  toggleSelected: (id) =>
    set((state) => {
      if (state.selectedIds.includes(id)) {
        return { selectedIds: state.selectedIds.filter((value) => value !== id) };
      }
      if (state.selectedIds.length >= MAX_COMPARE_SITES) return state;
      return { selectedIds: [...state.selectedIds, id] };
    }),
  clearSelected: () => set({ selectedIds: [] }),
  forgetScenario: (id) =>
    set((state) => {
      const compareIds = state.compareIds.filter((value) => value !== id);
      return {
        selectedIds: state.selectedIds.filter((value) => value !== id),
        compareIds,
        dialog: compareIds.length < 2 ? "closed" : state.dialog,
      };
    }),
  openCompare: (sites) => {
    const category = defaultCompareCategory(sites);
    const rings = defaultCompareRings(sites);
    set({
      compareIds: sites.map((site) => site.id),
      compare: {
        rings,
        metricMode: defaultCompareMetricMode(sites),
        category: category.category ?? "",
        mixedCategory: category.mixed,
        fillMissing: false,
        detailRadius: mostSharedRing(sites, rings),
      },
      dialog: "open",
    });
  },
  updateCompare: (patch) => set((state) => ({ compare: { ...state.compare, ...patch } })),
  setDialog: (dialog) => set({ dialog }),
  setListExpanded: (listExpanded) => set({ listExpanded }),
}));
