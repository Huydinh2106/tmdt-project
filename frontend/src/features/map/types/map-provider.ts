import type { FeatureCollection } from "geojson";

export type MapViewport = {
  west: number;
  south: number;
  east: number;
  north: number;
  zoom: number;
};

export type MapOverlay = {
  id: string;
  color: string;
  data: FeatureCollection;
};

export interface MapController {
  getViewport(): MapViewport;
  onViewportChange(listener: () => void): () => void;
  setOverlays(overlays: MapOverlay[]): void;
  zoomIn(): void;
  zoomOut(): void;
  resetView(): void;
  destroy(): void;
}

export interface MapProvider {
  mount(container: HTMLElement, signal: AbortSignal): Promise<MapController>;
}
