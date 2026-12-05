import type { Feature, FeatureCollection } from "geojson";
import type { LayerDefinition } from "@/features/layers/catalog";

export type LngLatBoundsTuple = [west: number, south: number, east: number, north: number];

export type MapPadding =
  | number
  | {
      top?: number;
      bottom?: number;
      left?: number;
      right?: number;
    };

export type MapViewport = {
  west: number;
  south: number;
  east: number;
  north: number;
  zoom: number;
  center: [number, number];
};

export type MapChoroplethScale = {
  property: string;
  stops: [number, string][];
  fallbackColor?: string;
  label?: string;
  unit?: string;
};

export type MapOverlay = {
  id: string;
  color: string;
  opacity: number;
  kind: LayerDefinition["kind"];
  data: FeatureCollection;
  choropleth?: MapChoroplethScale;
};

export type MapSelection = {
  layerId: string;
  feature: Feature;
  at: [number, number];
};

export type MapZoomEvent = {
  zoom: number;
  previousZoom: number;
  userInitiated: boolean;
};

export type MapBasemapMode = "vector" | "hybrid" | "satellite";

export type MapBufferOverlay = {
  lng: number;
  lat: number;
  radiusMeters: number;
  label?: string;
};

export interface MapController {
  getViewport(): MapViewport;
  onViewportChange(listener: () => void): () => void;
  onZoom(listener: (event: MapZoomEvent) => void): () => void;
  onSelect(listener: (selection: MapSelection | null) => void): () => void;
  onBasemapError(listener: (failed: boolean) => void): () => void;
  setBasemapMode(mode: MapBasemapMode): void;
  setOverlays(overlays: MapOverlay[]): void;
  setHighlight(feature: Feature | null): void;
  setBufferZone(zone: MapBufferOverlay | null): void;
  showSelection(selection: MapSelection | null): void;
  focus(selection: MapSelection): void;
  flyTo(center: [number, number], zoom?: number): number;
  fitBounds(bounds: LngLatBoundsTuple, options?: { padding?: MapPadding; maxZoom?: number }): number | null;
  resize(): void;
  zoomIn(): void;
  zoomOut(): void;
  resetView(options?: { padding?: MapPadding; duration?: number }): void;
  destroy(): void;
}

export interface MapProvider {
  mount(container: HTMLElement, signal: AbortSignal, fallbackBasemap: boolean): Promise<MapController>;
}
