import { create } from "zustand";

type MapState = {
  visibleLayers: Record<string, boolean>;
  setLayerVisible: (slug: string, visible: boolean) => void;
};

export const useMapStore = create<MapState>((set) => ({
  visibleLayers: {},
  setLayerVisible: (slug, visible) => set((state) => ({
    visibleLayers: { ...state.visibleLayers, [slug]: visible },
  })),
}));
