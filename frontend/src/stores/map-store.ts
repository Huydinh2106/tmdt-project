import type { Feature } from "geojson";
import { create } from "zustand";
import {
  H3_DEFAULT_RESOLUTION,
  H3_MIN_ZOOM,
  stabilizeH3ResolutionForZoom,
} from "@/features/h3/types";
import { defaultLayerOrder } from "@/features/layers/catalog";
import type {
  LngLatBoundsTuple,
  MapBasemapMode,
  MapBufferOverlay,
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
} from "@/features/map/types/workspace-contracts";
import type { PoiDisplayMode } from "@/features/poi/types";

export type LayerSetting = { visible: boolean; opacity: number };

export const ADMIN_COMMUNE_ENTER_ZOOM = 8.15;
export const ADMIN_PROVINCE_EXIT_ZOOM = 7.88;
export const H3_ACTIVE_EXIT_ZOOM = H3_MIN_ZOOM - 0.15;

function nextAutoAdminLevel(zoom: number, previous: "province" | "commune"): "province" | "commune" {
  if (zoom >= ADMIN_COMMUNE_ENTER_ZOOM) return "commune";
  if (zoom <= ADMIN_PROVINCE_EXIT_ZOOM) return "province";
  return previous;
}

function nextH3ZoomActive(zoom: number, previous: boolean): boolean {
  if (zoom >= H3_MIN_ZOOM) return true;
  if (zoom < H3_ACTIVE_EXIT_ZOOM) return false;
  return previous;
}

type MapState = {
  layerSettings: Record<string, LayerSetting>;
  layerOrder: string[];
  layerChoropleths: Record<string, MapChoroplethScale | undefined>;
  viewport: MapViewport | null;
  autoAdminLevel: "province" | "commune";
  autoH3Resolution: number;
  h3ZoomActive: boolean;
  selection: MapSelection | null;
  hoveredFeature: Feature | null;
  selectedAdminUnit: SelectedAdminUnit | null;
  provinceDrilldownActive: boolean;
  poiDisplayMode: PoiDisplayMode;
  transportCategory: string;
  setTransportCategory: (category: string) => void;
  bufferZone: MapBufferOverlay | null;
  bufferPickMode: boolean;
  aiPendingPrompt: string | null;
  requestedAiConversationId: string | null;
  leftPanelWidth: number | null;
  rightPanelWidth: number | null;
  referenceDate: string;
  adminLevelFilter: "auto" | AdminLevel;
  leftTab: LeftWorkspaceTab;
  focusCommand: MapFocusCommand | null;
  leftPanelOpen: boolean;
  rightPanelOpen: boolean;
  basemapMode: MapBasemapMode;
  setLayerSetting: (slug: string, change: Partial<LayerSetting>) => void;
  moveLayer: (slug: string, target: string, currentOrder: string[]) => void;
  setLayerChoropleth: (slug: string, scale: MapChoroplethScale | undefined) => void;
  setViewport: (viewport: MapViewport | null) => void;
  setSelection: (selection: MapSelection | null) => void;
  setHoveredFeature: (feature: Feature | null) => void;
  setSelectedAdminUnit: (unit: SelectedAdminUnit | null) => void;
  setProvinceDrilldownActive: (active: boolean) => void;
  setPoiDisplayMode: (mode: PoiDisplayMode) => void;
  setBufferZone: (zone: MapBufferOverlay | null) => void;
  setBufferPickMode: (active: boolean) => void;
  setAiPendingPrompt: (prompt: string | null) => void;
  setRequestedAiConversationId: (id: string | null) => void;
  setLeftPanelWidth: (width: number | null) => void;
  setRightPanelWidth: (width: number | null) => void;
  setReferenceDate: (date: string) => void;
  setAdminLevelFilter: (level: "auto" | AdminLevel) => void;
  setLeftTab: (tab: LeftWorkspaceTab) => void;
  setLeftPanelOpen: (open: boolean) => void;
  setRightPanelOpen: (open: boolean) => void;
  setBasemapMode: (mode: MapBasemapMode) => void;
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
  autoAdminLevel: "province",
  autoH3Resolution: H3_DEFAULT_RESOLUTION,
  h3ZoomActive: false,
  selection: null,
  hoveredFeature: null,
  selectedAdminUnit: null,
  provinceDrilldownActive: false,
  poiDisplayMode: "points", transportCategory: "",
  bufferZone: null,
  bufferPickMode: false,
  aiPendingPrompt: null,
  requestedAiConversationId: null,
  leftPanelWidth: null,
  rightPanelWidth: null,
  referenceDate: todayIsoDate(),
  adminLevelFilter: "auto",
  leftTab: "admin",
  focusCommand: null,
  leftPanelOpen: true,
  rightPanelOpen: false,
  basemapMode: "vector",
  setLayerSetting: (slug, change) =>
    set((state) => {
      const defaults = defaultLayerSetting(slug);
      const prev = state.layerSettings[slug] ?? defaults;
      const next = { ...prev, ...change };
      if (change.visible === true && next.opacity <= 0) {
        next.opacity = defaults.opacity;
      }
      return {
        layerSettings: {
          ...state.layerSettings,
          [slug]: next,
        },
      };
    }),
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
  setViewport: (viewport) =>
    set((state) => {
      if (!viewport) {
        return {
          viewport: null,
          autoAdminLevel: "province",
          autoH3Resolution: H3_DEFAULT_RESOLUTION,
          h3ZoomActive: false,
        };
      }
      return {
        viewport,
        autoAdminLevel: nextAutoAdminLevel(viewport.zoom, state.autoAdminLevel),
        autoH3Resolution: stabilizeH3ResolutionForZoom(viewport.zoom, state.autoH3Resolution),
        h3ZoomActive: nextH3ZoomActive(viewport.zoom, state.h3ZoomActive),
      };
    }),
  setSelection: (selection) => set({ selection }),
  setHoveredFeature: (hoveredFeature) => set({ hoveredFeature }),
  setSelectedAdminUnit: (selectedAdminUnit) =>
    set((state) => ({
      selectedAdminUnit,
      provinceDrilldownActive: !selectedAdminUnit
        ? false
        : selectedAdminUnit.id !== state.selectedAdminUnit?.id
          ? true
          : state.provinceDrilldownActive,
    })),
  setProvinceDrilldownActive: (provinceDrilldownActive) =>
    set((state) => ({
      provinceDrilldownActive,
      autoAdminLevel:
        !provinceDrilldownActive && (state.viewport?.zoom ?? 5) < ADMIN_COMMUNE_ENTER_ZOOM
          ? "province"
          : state.autoAdminLevel,
    })),
  setTransportCategory: (transportCategory) => set({ transportCategory }),
  setPoiDisplayMode: (poiDisplayMode) => set({ poiDisplayMode }),
  setBufferZone: (bufferZone) => set({ bufferZone }),
  setBufferPickMode: (bufferPickMode) => set({ bufferPickMode }),
  setAiPendingPrompt: (aiPendingPrompt) => set({ aiPendingPrompt }),
  setRequestedAiConversationId: (requestedAiConversationId) => set({ requestedAiConversationId }),
  setLeftPanelWidth: (leftPanelWidth) => set({ leftPanelWidth }),
  setRightPanelWidth: (rightPanelWidth) => set({ rightPanelWidth }),
  setReferenceDate: (referenceDate) => set({ referenceDate: referenceDate || todayIsoDate() }),
  setAdminLevelFilter: (adminLevelFilter) => set({ adminLevelFilter }),
  setLeftTab: (leftTab) =>
    set((state) => ({
      leftTab,
      bufferPickMode: leftTab === "buffer" ? state.bufferPickMode : false,
    })),
  setLeftPanelOpen: (leftPanelOpen) => set({ leftPanelOpen }),
  setRightPanelOpen: (rightPanelOpen) => set({ rightPanelOpen }),
  setBasemapMode: (basemapMode) => set({ basemapMode }),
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
      autoAdminLevel: "province",
      autoH3Resolution: H3_DEFAULT_RESOLUTION,
      h3ZoomActive: false,
      selection: null,
      hoveredFeature: null,
      selectedAdminUnit: null,
      provinceDrilldownActive: false,
      poiDisplayMode: "points", transportCategory: "",
      bufferZone: null,
      bufferPickMode: false,
      aiPendingPrompt: null,
      requestedAiConversationId: null,
      leftPanelWidth: null,
      rightPanelWidth: null,
      rightPanelOpen: false,
      referenceDate: todayIsoDate(),
      adminLevelFilter: "auto",
      leftTab: "admin",
      focusCommand: null,
    }),
}));
