import { create } from "zustand";
import { defaultLayerOrder } from "@/features/layers/catalog";
import type {
  LngLatBoundsTuple,
  MapChoroplethScale,
  MapPadding,
  MapSelection,
  MapViewport,
} from "@/features/map/types/map-provider";
import {
  todayIsoDate,
  type AdminLevel,
  type LeftWorkspaceTab,
  type MapFocusCommand,
  type SelectedAdminUnit,
  type WorkspaceTab,
} from "@/features/map/types/workspace-contracts";

export type LayerSetting = { visible: boolean; opacity: number };

type MapState = {
  layerSettings: Record<string, LayerSetting>;
  layerOrder: string[];
  layerChoropleths: Record<string, MapChoroplethScale | undefined>;
  viewport: MapViewport | null;
  selection: MapSelection | null;
  selectedAdminUnit: SelectedAdminUnit | null;
  referenceDate: string;
  adminLevelFilter: "auto" | AdminLevel;
  leftTab: LeftWorkspaceTab;
  activeTab: WorkspaceTab;
  focusCommand: MapFocusCommand | null;
  leftPanelOpen: boolean;
  rightPanelOpen: boolean;
  setLayerSetting: (slug: string, change: Partial<LayerSetting>) => void;
  moveLayer: (slug: string, target: string, currentOrder: string[]) => void;
  setLayerChoropleth: (slug: string, scale: MapChoroplethScale | undefined) => void;
  setViewport: (viewport: MapViewport | null) => void;
  setSelection: (selection: MapSelection | null) => void;
  setSelectedAdminUnit: (unit: SelectedAdminUnit | null) => void;
  setReferenceDate: (date: string) => void;
  setAdminLevelFilter: (level: "auto" | AdminLevel) => void;
  setLeftTab: (tab: LeftWorkspaceTab) => void;
  setActiveTab: (tab: WorkspaceTab) => void;
  setLeftPanelOpen: (open: boolean) => void;
  setRightPanelOpen: (open: boolean) => void;
  toggleLeftPanel: () => void;
  toggleRightPanel: () => void;
  focusPoint: (at: [number, number], zoom?: number) => void;
  focusBounds: (bounds: LngLatBoundsTuple, options?: { padding?: MapPadding; maxZoom?: number }) => void;
  resetSessionState: () => void;
};

let focusNonce = 0;

/**
 * Per MAP-02: when an authenticated session is ready, `dia-gioi` is enabled by default.
 */
export function defaultLayerSetting(slug: string): LayerSetting {
  return {
    visible: slug === "dia-gioi",
    opacity: slug === "h3" ? 0.8 : 1,
  };
}

export const useMapStore = create<MapState>((set) => ({
  layerSettings: {},
  layerOrder: defaultLayerOrder,
  layerChoropleths: {},
  viewport: null,
  selection: null,
  selectedAdminUnit: null,
  referenceDate: todayIsoDate(),
  adminLevelFilter: "auto",
  leftTab: "layers",
  activeTab: "overview",
  focusCommand: null,
  leftPanelOpen: true,
  rightPanelOpen: true,
  setLayerSetting: (slug, change) =>
    set((state) => ({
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
  setLayerChoropleth: (slug, scale) =>
    set((state) => ({
      layerChoropleths: { ...state.layerChoropleths, [slug]: scale },
    })),
  setViewport: (viewport) => set({ viewport }),
  setSelection: (selection) => set({ selection }),
  setSelectedAdminUnit: (selectedAdminUnit) => set({ selectedAdminUnit }),
  setReferenceDate: (referenceDate) => set({ referenceDate: referenceDate || todayIsoDate() }),
  setAdminLevelFilter: (adminLevelFilter) => set({ adminLevelFilter }),
  setLeftTab: (leftTab) => set({ leftTab }),
  setActiveTab: (activeTab) => set({ activeTab }),
  setLeftPanelOpen: (leftPanelOpen) => set({ leftPanelOpen }),
  setRightPanelOpen: (rightPanelOpen) => set({ rightPanelOpen }),
  toggleLeftPanel: () => set((state) => ({ leftPanelOpen: !state.leftPanelOpen })),
  toggleRightPanel: () => set((state) => ({ rightPanelOpen: !state.rightPanelOpen })),
  focusPoint: (at, zoom) => {
    focusNonce += 1;
    set({ focusCommand: { type: "point", at, zoom, nonce: focusNonce } });
  },
  focusBounds: (bounds, options) => {
    focusNonce += 1;
    set({
      focusCommand: {
        type: "bounds",
        bounds,
        padding: options?.padding,
        maxZoom: options?.maxZoom,
        nonce: focusNonce,
      },
    });
  },
  resetSessionState: () =>
    set({
      layerSettings: {},
      layerOrder: defaultLayerOrder,
      layerChoropleths: {},
      selection: null,
      selectedAdminUnit: null,
      referenceDate: todayIsoDate(),
      adminLevelFilter: "auto",
      leftTab: "layers",
      activeTab: "overview",
      focusCommand: null,
    }),
}));
