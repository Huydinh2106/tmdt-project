import { create } from "zustand";
import { defaultLayerOrder } from "@/features/layers/catalog";
import type { MapSelection, MapViewport } from "@/features/map/types/map-provider";

type LayerSetting = { visible: boolean; opacity: number };

type MapState = {
  layerSettings: Record<string, LayerSetting>;
  layerOrder: string[];
  viewport: MapViewport | null;
  selection: MapSelection | null;
  setLayerSetting: (slug: string, change: Partial<LayerSetting>) => void;
  moveLayer: (slug: string, target: string, currentOrder: string[]) => void;
  setViewport: (viewport: MapViewport | null) => void;
  setSelection: (selection: MapSelection | null) => void;
};

export function defaultLayerSetting(slug: string): LayerSetting {
  return { visible: ["dia-gioi", "poi", "h3"].includes(slug), opacity: slug === "h3" ? 0.8 : 1 };
}

export const useMapStore = create<MapState>((set) => ({
  layerSettings: {},
  layerOrder: defaultLayerOrder,
  viewport: null,
  selection: null,
  setLayerSetting: (slug, change) => set((state) => ({
    layerSettings: {
      ...state.layerSettings,
      [slug]: { ...(state.layerSettings[slug] ?? defaultLayerSetting(slug)), ...change },
    },
  })),
  moveLayer: (slug, target, currentOrder) => {
    if (slug === target) return;
    const nextOrder = currentOrder.filter((id) => id !== slug);
    nextOrder.splice(currentOrder.indexOf(target), 0, slug);
    set({ layerOrder: nextOrder });
  },
  setViewport: (viewport) => set({ viewport }),
  setSelection: (selection) => set({ selection }),
}));
