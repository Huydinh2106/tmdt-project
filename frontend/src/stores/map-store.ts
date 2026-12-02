import { create } from "zustand";

type MapState = {
  visibleLayers: Record<string, boolean>;
  setLayerVisible: (slug: string, visible: boolean) => void;
  forgetLayer: (slug: string) => void;
};

export const useMapStore = create<MapState>((set) => ({
  visibleLayers: {},
  setLayerVisible: (slug, visible) => set((state) => ({
    visibleLayers: { ...state.visibleLayers, [slug]: visible },
  })),
  forgetLayer: (slug) => set((state) => ({
    visibleLayers: Object.fromEntries(Object.entries(state.visibleLayers).filter(([key]) => key !== slug)),
  })),
}));
