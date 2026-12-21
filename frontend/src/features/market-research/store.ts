import { create } from "zustand";
import type { FeatureCollection } from "geojson";
import { assumptions, profiles, type Point, type Search, type Finance } from "@market";

export type FocusedAiSite = { at: Point; label: string; rowId?: string };

type ResearchState = {
  search: Search;
  finance: Finance;
  financialView: boolean;
  picking: "point" | "polygon" | null;
  draft: Point[];
  overlay: FeatureCollection | null;
  aiSites: Point[];
  focusedAiSite: FocusedAiSite | null;
};
const initial: ResearchState = {
  search: {
    sector: "fnb",
    weights: profiles.fnb.weights,
    reference: null,
    polygon: [],
    mode: "score",
    minPopulation: 0,
    maxSupply: null,
  },
  finance: assumptions,
  financialView: false,
  picking: null,
  draft: [],
  overlay: null,
  aiSites: [],
  focusedAiSite: null,
};
export const useResearch = create<
  ResearchState & {
    update: (patch: Partial<ResearchState>) => void;
    configure: (patch: Partial<Search>) => void;
    reset: () => void;
  }
>((set) => ({
  ...initial,
  update: (patch) => set(patch),
  configure: (patch) => set((s) => ({ search: { ...s.search, ...patch } })),
  reset: () => set(initial),
}));

export function cancelPick() {
  useResearch.setState({ picking: null, draft: [] });
}

export function pickResearchPoint(at: Point) {
  const { picking, draft, configure } = useResearch.getState();
  if (picking === "polygon") {
    if (draft.length < 50) useResearch.setState({ draft: [...draft, at] });
  } else if (picking === "point") {
    configure({ reference: at });
    cancelPick();
  }
}

export function clearAiSites() {
  useResearch.setState({ aiSites: [], focusedAiSite: null });
}
