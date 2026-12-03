import type { Feature, FeatureCollection } from "geojson";
import type { LayerDefinition } from "@/features/layers/catalog";

export type MapViewport = {
  west: number;
  south: number;
  east: number;
  north: number;
  zoom: number;
  center: [number, number];
};

export type MapOverlay = {
  id: string;
  color: string;
  opacity: number;
  kind: LayerDefinition["kind"];
  data: FeatureCollection;
};

export type MapSelection = {
  layerId: string;
  feature: Feature;
  at: [number, number];
};

export interface MapController {
  getViewport(): MapViewport;
  onViewportChange(listener: () => void): () => void;
  onSelect(listener: (selection: MapSelection | null) => void): () => void;
  setOverlays(overlays: MapOverlay[]): void;
  showSelection(selection: MapSelection | null): void;
  focus(selection: MapSelection): void;
  setDark(dark: boolean): void;
  zoomIn(): void;
  zoomOut(): void;
  resetView(): void;
  destroy(): void;
}

export interface MapProvider {
  mount(container: HTMLElement, signal: AbortSignal, regional: boolean, dark: boolean): Promise<MapController>;
}
