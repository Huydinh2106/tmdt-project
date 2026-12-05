import type { Feature, FeatureCollection } from "geojson";
import type {
  ExpressionSpecification,
  GeoJSONFeature,
  GeoJSONSource,
  LngLatBoundsLike,
  Map as WeMap,
  MapMouseEvent,
  Marker,
  Popup,
} from "wemap-gl-js/esm";
import { defaultH3Metrics, H3_NO_DATA_COLOR } from "@/features/h3/types";
import { featureName } from "@/features/layers/geojson";
import type {
  LngLatBoundsTuple,
  MapBasemapMode,
  MapChoroplethScale,
  MapController,
  MapOverlay,
  MapProvider,
} from "../types/map-provider";
import { regionalStyle, vietnamLabels } from "./regional-style";

export const VIETNAM_BOUNDS: LngLatBoundsLike = [[101.7, 7.0], [118.4, 24.0]];
const VIETNAM_MAX_BOUNDS: LngLatBoundsLike = [[88.0, -5.0], [130.0, 35.0]];
const VIEW_PADDING = 32;
const SHAPE_NAMES = ["fill", "casing", "edge", "line", "point"] as const;

const HOVER_SOURCE_ID = "webgis-hover-feature";
const HOVER_FILL_ID = "webgis-hover-feature-fill";
const HOVER_LINE_ID = "webgis-hover-feature-line";

const HIGHLIGHT_SOURCE_ID = "webgis-selected-highlight";
const HIGHLIGHT_FILL_ID = "webgis-selected-highlight-fill";
const HIGHLIGHT_CASING_ID = "webgis-selected-highlight-casing";
const HIGHLIGHT_LINE_ID = "webgis-selected-highlight-line";

const BUFFER_SOURCE_ID = "webgis-ai-buffer";
const BUFFER_FILL_ID = "webgis-ai-buffer-fill";
const BUFFER_LINE_ID = "webgis-ai-buffer-line";
const BUFFER_CENTER_ID = "webgis-ai-buffer-center";

const ESRI_SATELLITE_SOURCE_ID = "webgis-esri-satellite";
const ESRI_SATELLITE_LAYER_ID = "webgis-esri-satellite-layer";
const ESRI_SATELLITE_TILES = [
  "https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}",
];
const ESRI_SATELLITE_ATTRIBUTION =
  '<a href="https://www.esri.com/" target="_blank" rel="noopener noreferrer">&copy; Esri, Maxar, Earthstar Geographics</a>';

function createBufferFeatures(lng: number, lat: number, radiusMeters: number): FeatureCollection {
  const steps = 64;
  const earthRadius = 6_371_008.8;
  const angularDistance = radiusMeters / earthRadius;
  const latRad = (lat * Math.PI) / 180;
  const lngRad = (lng * Math.PI) / 180;
  const ring: [number, number][] = [];

  for (let i = 0; i <= steps; i += 1) {
    const bearing = (2 * Math.PI * i) / steps;
    const destLatRad = Math.asin(
      Math.sin(latRad) * Math.cos(angularDistance) +
        Math.cos(latRad) * Math.sin(angularDistance) * Math.cos(bearing),
    );
    const destLngRad =
      lngRad +
      Math.atan2(
        Math.sin(bearing) * Math.sin(angularDistance) * Math.cos(latRad),
        Math.cos(angularDistance) - Math.sin(latRad) * Math.sin(destLatRad),
      );
    ring.push([(destLngRad * 180) / Math.PI, (destLatRad * 180) / Math.PI]);
  }

  return {
    type: "FeatureCollection",
    features: [
      {
        type: "Feature",
        geometry: { type: "Polygon", coordinates: [ring] },
        properties: { radiusMeters },
      },
      {
        type: "Feature",
        geometry: { type: "Point", coordinates: [lng, lat] },
        properties: { radiusMeters },
      },
    ],
  };
}

const EMPTY_COLLECTION: FeatureCollection = { type: "FeatureCollection", features: [] };
const NO_TRANSITION = { duration: 0, delay: 0 };
const PROGRAMMATIC_CAMERA_EVENT = { _webgisProgrammatic: true };

const DEFAULT_H3_STOPS: [number, string][] = defaultH3Metrics[0].stops;
const hoverNumberFormat = new Intl.NumberFormat("vi-VN");

// Harmonious categorical palette so adjacent provinces & communes stand out clearly.
const ADMIN_PALETTE = [
  "#2563eb",
  "#059669",
  "#d97706",
  "#7c3aed",
  "#db2777",
  "#0891b2",
  "#65a30d",
  "#ea580c",
];

function waitForMap(map: WeMap, signal: AbortSignal) {
  return new Promise<void>((resolve, reject) => {
    function cleanup() {
      window.clearTimeout(timeout);
      signal.removeEventListener("abort", abort);
      map.off("load", loaded);
    }
    function abort() {
      cleanup();
      reject(signal.reason);
    }
    function loaded() {
      cleanup();
      resolve();
    }

    const timeout = window.setTimeout(() => {
      cleanup();
      reject(new Error("WeMap did not load within the time limit."));
    }, 15_000);
    if (signal.aborted) {
      abort();
      return;
    }
    signal.addEventListener("abort", abort, { once: true });
    map.on("load", loaded);
  });
}

function sameChoropleth(a: MapChoroplethScale | undefined, b: MapChoroplethScale | undefined): boolean {
  if (a === b) return true;
  if (!a || !b) return false;
  if (a.property !== b.property || a.fallbackColor !== b.fallbackColor || a.stops.length !== b.stops.length) {
    return false;
  }
  return a.stops.every(([val, col], index) => b.stops[index]?.[0] === val && b.stops[index]?.[1] === col);
}

function buildAdminFillColor(): ExpressionSpecification {
  return [
    "match",
    ["get", "_tint"],
    0, ADMIN_PALETTE[0],
    1, ADMIN_PALETTE[1],
    2, ADMIN_PALETTE[2],
    3, ADMIN_PALETTE[3],
    4, ADMIN_PALETTE[4],
    5, ADMIN_PALETTE[5],
    6, ADMIN_PALETTE[6],
    7, ADMIN_PALETTE[7],
    ADMIN_PALETTE[0],
  ] as unknown as ExpressionSpecification;
}

function buildFillColor(overlay: MapOverlay): string | ExpressionSpecification {
  if (overlay.choropleth && overlay.choropleth.stops.length >= 2) {
    const flatStops: (number | string)[] = [];
    for (const [value, color] of overlay.choropleth.stops) {
      flatStops.push(value, color);
    }
    const prop = overlay.choropleth.property;
    const fallback = overlay.choropleth.fallbackColor ?? H3_NO_DATA_COLOR;
    return [
      "case",
      ["all", ["has", prop], ["!=", ["get", prop], null]],
      ["interpolate", ["linear"], ["number", ["get", prop], 0], ...flatStops],
      fallback,
    ] as unknown as ExpressionSpecification;
  }

  if (overlay.kind === "admin") {
    return buildAdminFillColor();
  }

  if (overlay.kind === "h3") {
    const flatStops: (number | string)[] = [];
    for (const [value, color] of DEFAULT_H3_STOPS) flatStops.push(value, color);
    return [
      "case",
      ["all", ["has", "metricValue"], ["!=", ["get", "metricValue"], null]],
      ["interpolate", ["linear"], ["number", ["get", "metricValue"], 0], ...flatStops],
      ["all", ["has", "score"], ["!=", ["get", "score"], null]],
      ["interpolate", ["linear"], ["number", ["get", "score"], 0], ...flatStops],
      H3_NO_DATA_COLOR,
    ] as unknown as ExpressionSpecification;
  }

  return overlay.color;
}

function adminFillOpacity(opacity: number): ExpressionSpecification {
  return [
    "interpolate",
    ["linear"],
    ["zoom"],
    7.9, 0.2 * opacity,
    8.0, 0.15 * opacity,
  ] as unknown as ExpressionSpecification;
}

const ADMIN_EDGE_COLOR = "#173775";

function adminEdgeWidth(): ExpressionSpecification {
  return [
    "interpolate",
    ["linear"],
    ["zoom"],
    4, 1.35,
    7.9, 2.2,
    8.0, 1.3,
    13, 2.1,
  ] as unknown as ExpressionSpecification;
}

function adminCasingWidth(): ExpressionSpecification {
  return [
    "interpolate",
    ["linear"],
    ["zoom"],
    4, 2.8,
    7.9, 4.0,
    8.0, 2.5,
    13, 3.6,
  ] as unknown as ExpressionSpecification;
}

function makeController(
  map: WeMap,
  popup: Popup,
  hoverPopup: Popup,
  pin: Marker,
  fallbackBasemap: boolean,
): MapController {
  const overlays = new Map<string, MapOverlay>();
  const featureIndex = new Map<string, Map<number, Feature>>();
  const featurePropIndex = new Map<string, Map<string, Feature>>();
  const layerOwners = new Map<string, string>();
  const sourceId = (id: string) => `webgis-overlay-${id}`;
  const layerId = (id: string, shape: (typeof SHAPE_NAMES)[number]) => `${sourceId(id)}-${shape}`;
  const labelLayer = fallbackBasemap ? undefined : map.getStyle().layers.find(({ type }) => type === "symbol")?.id;
  // Hide WeMap's openmaptiles boundary layers (which include untagged maritime lines in Vịnh Bắc Bộ & Biển Đông
  // and outdated static provincial borders that clash with our time-versioned Supabase `dia-gioi` layer).
  const hiddenBasemapLayers = [
    "boundary-water",
    "boundary-land-level-2",
    "boundary-land-level-4",
    "boundary-land-disputed",
    "ferry",
  ];
  if (!fallbackBasemap) {
    for (const id of hiddenBasemapLayers) {
      if (map.getLayer(id)) map.setLayoutProperty(id, "visibility", "none");
    }
  }

  type SymbolPaintSnapshot = {
    textColor: unknown;
    textHaloColor: unknown;
    textHaloWidth: unknown;
    textHaloBlur: unknown;
    hasText: boolean;
  };

  const hiddenBasemapSet = new Set(hiddenBasemapLayers);
  const basemapNonSymbolLayers: { id: string; visibility: "visible" | "none" }[] = [];
  const basemapSymbolLayers: {
    id: string;
    visibility: "visible" | "none";
    paint: SymbolPaintSnapshot;
  }[] = [];

  for (const layer of map.getStyle()?.layers ?? []) {
    if (!fallbackBasemap && hiddenBasemapSet.has(layer.id)) continue;
    const rawVisibility = map.getLayoutProperty(layer.id, "visibility");
    const originalVisibility: "visible" | "none" = rawVisibility === "none" ? "none" : "visible";
    if (layer.type === "symbol") {
      const textField = map.getLayoutProperty(layer.id, "text-field");
      basemapSymbolLayers.push({
        id: layer.id,
        visibility: originalVisibility,
        paint: {
          textColor: map.getPaintProperty(layer.id, "text-color"),
          textHaloColor: map.getPaintProperty(layer.id, "text-halo-color"),
          textHaloWidth: map.getPaintProperty(layer.id, "text-halo-width"),
          textHaloBlur: map.getPaintProperty(layer.id, "text-halo-blur"),
          hasText: textField !== undefined && textField !== null && textField !== "",
        },
      });
    } else {
      basemapNonSymbolLayers.push({ id: layer.id, visibility: originalVisibility });
    }
  }

  let currentOrder: string[] = [];
  let hoveredKey: string | null = null;
  let currentBasemapMode: MapBasemapMode = "vector";
  let basemapFailed = false;
  const basemapErrorListeners = new Set<(failed: boolean) => void>();

  function emitBasemapError(nextFailed: boolean) {
    if (basemapFailed === nextFailed) return;
    basemapFailed = nextFailed;
    for (const listener of basemapErrorListeners) {
      listener(nextFailed);
    }
  }

  function safeSetPaint(layerIdToStyle: string, prop: string, value: unknown) {
    try {
      map.setPaintProperty(layerIdToStyle, prop as never, value as never);
    } catch {
      // Ignore layers that do not accept a specific text paint override.
    }
  }

  function getSatelliteBeforeId(): string | undefined {
    const styleLayers = map.getStyle()?.layers ?? [];
    const firstWebgisLayer = styleLayers.find(
      ({ id }) => id.startsWith("webgis-overlay-") || id === HOVER_FILL_ID,
    );
    return firstWebgisLayer?.id ?? labelLayer;
  }

  function ensureEsriSatelliteLayer() {
    if (!map.getSource(ESRI_SATELLITE_SOURCE_ID)) {
      map.addSource(ESRI_SATELLITE_SOURCE_ID, {
        type: "raster",
        tiles: ESRI_SATELLITE_TILES,
        tileSize: 256,
        minzoom: 0,
        maxzoom: 18,
        attribution: ESRI_SATELLITE_ATTRIBUTION,
      });
    }
    if (!map.getLayer(ESRI_SATELLITE_LAYER_ID)) {
      map.addLayer(
        {
          id: ESRI_SATELLITE_LAYER_ID,
          type: "raster",
          source: ESRI_SATELLITE_SOURCE_ID,
          layout: { visibility: "none" },
          paint: {
            "raster-opacity": 1,
            "raster-fade-duration": 180,
          },
        },
        getSatelliteBeforeId(),
      );
    }
  }

  function handleMapError(event: unknown) {
    if (currentBasemapMode === "vector") return;
    const sourceIdFromEvent =
      typeof event === "object" && event !== null && "sourceId" in event
        ? (event as { sourceId?: unknown }).sourceId
        : undefined;
    if (sourceIdFromEvent === ESRI_SATELLITE_SOURCE_ID) {
      emitBasemapError(true);
    }
  }

  function handleSourceData(event: unknown) {
    if (!basemapFailed) return;
    if (typeof event !== "object" || event === null) return;
    const sourceEvent = event as {
      sourceId?: unknown;
      sourceDataType?: unknown;
      isSourceLoaded?: unknown;
      tile?: unknown;
    };
    if (
      sourceEvent.sourceId === ESRI_SATELLITE_SOURCE_ID &&
      sourceEvent.sourceDataType !== "error" &&
      (sourceEvent.isSourceLoaded === true || sourceEvent.tile !== undefined)
    ) {
      emitBasemapError(false);
    }
  }

  map.on("error", handleMapError);
  map.on("sourcedata", handleSourceData);

  // Hover highlight layers (subtle live feedback as cursor crosses provinces/communes).
  map.addSource(HOVER_SOURCE_ID, { type: "geojson", data: EMPTY_COLLECTION });
  map.addLayer(
    {
      id: HOVER_FILL_ID,
      source: HOVER_SOURCE_ID,
      type: "fill",
      filter: ["==", "$type", "Polygon"],
      paint: {
        "fill-color": "#1d4ed8",
        "fill-opacity": 0.16,
        "fill-opacity-transition": NO_TRANSITION,
      },
    },
    labelLayer,
  );
  map.addLayer(
    {
      id: HOVER_LINE_ID,
      source: HOVER_SOURCE_ID,
      type: "line",
      filter: ["in", "$type", "Polygon", "LineString"],
      paint: {
        "line-color": "#1e3a8a",
        "line-width": 2.4,
        "line-opacity": 0.9,
        "line-opacity-transition": NO_TRANSITION,
      },
    },
    labelLayer,
  );

  // Selected admin unit / feature persistent highlight layers (double-stroked for crisp contrast).
  map.addSource(HIGHLIGHT_SOURCE_ID, { type: "geojson", data: EMPTY_COLLECTION });
  map.addLayer(
    {
      id: HIGHLIGHT_FILL_ID,
      source: HIGHLIGHT_SOURCE_ID,
      type: "fill",
      filter: ["==", "$type", "Polygon"],
      paint: {
        "fill-color": "#087b61",
        "fill-opacity": [
          "case",
          ["==", ["get", "_outlineOnly"], true],
          0,
          0.22,
        ] as unknown as ExpressionSpecification,
        "fill-opacity-transition": NO_TRANSITION,
      },
    },
    labelLayer,
  );
  map.addLayer(
    {
      id: HIGHLIGHT_CASING_ID,
      source: HIGHLIGHT_SOURCE_ID,
      type: "line",
      filter: ["in", "$type", "Polygon", "LineString"],
      paint: {
        "line-color": "#ffffff",
        "line-width": 5.2,
        "line-opacity": 0.9,
        "line-opacity-transition": NO_TRANSITION,
      },
    },
    labelLayer,
  );
  map.addLayer(
    {
      id: HIGHLIGHT_LINE_ID,
      source: HIGHLIGHT_SOURCE_ID,
      type: "line",
      filter: ["in", "$type", "Polygon", "LineString"],
      paint: {
        "line-color": "#047857",
        "line-width": 3.0,
        "line-opacity": 1,
        "line-opacity-transition": NO_TRANSITION,
      },
    },
    labelLayer,
  );

  // AI buffer analysis circle layers (dashed teal boundary + subtle fill + center dot).
  map.addSource(BUFFER_SOURCE_ID, { type: "geojson", data: EMPTY_COLLECTION });
  map.addLayer(
    {
      id: BUFFER_FILL_ID,
      source: BUFFER_SOURCE_ID,
      type: "fill",
      filter: ["==", "$type", "Polygon"],
      paint: {
        "fill-color": "#08876a",
        "fill-opacity": 0.13,
        "fill-opacity-transition": NO_TRANSITION,
      },
    },
    labelLayer,
  );
  map.addLayer(
    {
      id: BUFFER_LINE_ID,
      source: BUFFER_SOURCE_ID,
      type: "line",
      filter: ["==", "$type", "Polygon"],
      paint: {
        "line-color": "#066d56",
        "line-width": 2.4,
        "line-dasharray": [3, 2],
        "line-opacity": 0.95,
        "line-opacity-transition": NO_TRANSITION,
      },
    },
    labelLayer,
  );
  map.addLayer(
    {
      id: BUFFER_CENTER_ID,
      source: BUFFER_SOURCE_ID,
      type: "circle",
      filter: ["==", "$type", "Point"],
      paint: {
        "circle-radius": 5.5,
        "circle-color": "#08876a",
        "circle-stroke-width": 2,
        "circle-stroke-color": "#ffffff",
      },
    },
    labelLayer,
  );

  function removeOverlay(id: string) {
    for (const shape of SHAPE_NAMES) {
      const layer = layerId(id, shape);
      if (map.getLayer(layer)) map.removeLayer(layer);
      layerOwners.delete(layer);
    }
    const source = sourceId(id);
    if (map.getSource(source)) map.removeSource(source);
    overlays.delete(id);
    featureIndex.delete(id);
    featurePropIndex.delete(id);
  }

  function prepareSourceData(overlay: MapOverlay): FeatureCollection {
    const byNumericId = new Map<number, Feature>();
    const byPropId = new Map<string, Feature>();
    // Mapbox/WeMap MVT tile encoding only preserves safe integer feature IDs; assign 1-based integer IDs
    // for tile indexing while keeping lookup maps to the original unclipped GeoJSON features (with UUID IDs).
    const features: Feature[] = overlay.data.features.map((feature, index) => {
      const numericId = index + 1;
      byNumericId.set(numericId, feature);
      const propId =
        typeof feature.id === "string"
          ? feature.id
          : typeof feature.properties?.id === "string"
            ? feature.properties.id
            : typeof feature.properties?.adminUnitId === "string"
              ? feature.properties.adminUnitId
              : null;
      if (propId) byPropId.set(propId, feature);
      return {
        ...feature,
        id: numericId,
      };
    });
    featureIndex.set(overlay.id, byNumericId);
    featurePropIndex.set(overlay.id, byPropId);
    return { type: "FeatureCollection", features };
  }

  function resolveHitFeature(ownerId: string, hit: GeoJSONFeature): Feature {
    if (typeof hit.id === "number") {
      const matched = featureIndex.get(ownerId)?.get(hit.id);
      if (matched) return matched;
    }
    const propId =
      typeof hit.properties?.id === "string"
        ? hit.properties.id
        : typeof hit.properties?.adminUnitId === "string"
          ? hit.properties.adminUnitId
          : null;
    if (propId) {
      const matched = featurePropIndex.get(ownerId)?.get(propId);
      if (matched) return matched;
    }
    return hit.toJSON();
  }

  function overlayFillOpacity(overlay: MapOverlay, isSatellite: boolean): number | ExpressionSpecification {
    const { kind, opacity, choropleth } = overlay;
    if (kind === "admin") {
      if (isSatellite && !choropleth) {
        // Keep polygon hit-testing active without washing satellite imagery in a tinted fill.
        return opacity > 0 ? 0.001 : 0;
      }
      return adminFillOpacity(opacity);
    }
    if (kind === "h3") return 0.72 * opacity;
    if (choropleth) return 0.28 * opacity;
    return (isSatellite ? 0.04 : 0.28) * opacity;
  }

  function updateInteractivePaint(isSatellite: boolean) {
    map.setPaintProperty(HOVER_FILL_ID, "fill-opacity", isSatellite ? 0 : 0.16);
    map.setPaintProperty(HOVER_LINE_ID, "line-color", isSatellite ? "#38bdf8" : "#1e3a8a");
    map.setPaintProperty(
      HIGHLIGHT_FILL_ID,
      "fill-opacity",
      isSatellite
        ? 0
        : ([
            "case",
            ["==", ["get", "_outlineOnly"], true],
            0,
            0.22,
          ] as unknown as ExpressionSpecification),
    );
    map.setPaintProperty(
      HIGHLIGHT_CASING_ID,
      "line-color",
      isSatellite ? "rgba(15, 23, 42, 0.85)" : "#ffffff",
    );
    map.setPaintProperty(HIGHLIGHT_LINE_ID, "line-color", isSatellite ? "#34d399" : "#047857");
    map.setPaintProperty(BUFFER_FILL_ID, "fill-opacity", isSatellite ? 0.04 : 0.13);
    map.setPaintProperty(BUFFER_LINE_ID, "line-color", isSatellite ? "#34d399" : "#066d56");
  }

  function updateOverlayPaint(overlay: MapOverlay) {
    const { id, kind, opacity, color } = overlay;
    const isSatellite = currentBasemapMode !== "vector";
    if (kind === "admin") {
      map.setPaintProperty(layerId(id, "fill"), "fill-color", buildFillColor(overlay));
      map.setPaintProperty(layerId(id, "fill"), "fill-opacity", overlayFillOpacity(overlay, isSatellite));
      map.setPaintProperty(
        layerId(id, "casing"),
        "line-color",
        isSatellite ? "rgba(15, 23, 42, 0.72)" : "#ffffff",
      );
      map.setPaintProperty(layerId(id, "casing"), "line-opacity", (isSatellite ? 0.88 : 0.85) * opacity);
      map.setPaintProperty(
        layerId(id, "edge"),
        "line-color",
        isSatellite ? "#f8fafc" : ADMIN_EDGE_COLOR,
      );
      map.setPaintProperty(layerId(id, "edge"), "line-opacity", 0.92 * opacity);
    } else {
      map.setPaintProperty(layerId(id, "fill"), "fill-color", buildFillColor(overlay));
      map.setPaintProperty(layerId(id, "fill"), "fill-opacity", overlayFillOpacity(overlay, isSatellite));
      map.setPaintProperty(layerId(id, "casing"), "line-opacity", 0);
      map.setPaintProperty(layerId(id, "edge"), "line-color", color);
      map.setPaintProperty(layerId(id, "edge"), "line-opacity", 0.78 * opacity);
    }
    map.setPaintProperty(layerId(id, "line"), "line-opacity", opacity);
    map.setPaintProperty(layerId(id, "point"), "circle-opacity", opacity);
    map.setPaintProperty(layerId(id, "point"), "circle-stroke-width", isSatellite ? 1.6 : 1);
    map.setPaintProperty(layerId(id, "point"), "circle-stroke-color", isSatellite ? "#ffffff" : "#1a2233");
    map.setPaintProperty(layerId(id, "point"), "circle-stroke-opacity", opacity);
  }

  function applyBasemapMode(mode: MapBasemapMode) {
    currentBasemapMode = mode;
    const useSatellite = mode !== "vector";
    if (!useSatellite) {
      emitBasemapError(false);
    } else {
      ensureEsriSatelliteLayer();
    }

    if (map.getLayer(ESRI_SATELLITE_LAYER_ID)) {
      map.setLayoutProperty(ESRI_SATELLITE_LAYER_ID, "visibility", useSatellite ? "visible" : "none");
    }

    for (const { id, visibility } of basemapNonSymbolLayers) {
      if (!map.getLayer(id)) continue;
      map.setLayoutProperty(id, "visibility", useSatellite ? "none" : visibility);
    }

    for (const { id, visibility, paint } of basemapSymbolLayers) {
      if (!map.getLayer(id)) continue;
      const nextVisibility = mode === "satellite" ? "none" : visibility;
      map.setLayoutProperty(id, "visibility", nextVisibility);
      if (!paint.hasText) continue;
      if (mode === "hybrid") {
        safeSetPaint(id, "text-color", "#ffffff");
        safeSetPaint(id, "text-halo-color", "rgba(15, 23, 42, 0.9)");
        safeSetPaint(id, "text-halo-width", 1.5);
        safeSetPaint(id, "text-halo-blur", 0.4);
      } else {
        safeSetPaint(id, "text-color", paint.textColor);
        safeSetPaint(id, "text-halo-color", paint.textHaloColor);
        safeSetPaint(id, "text-halo-width", paint.textHaloWidth);
        safeSetPaint(id, "text-halo-blur", paint.textHaloBlur);
      }
    }

    updateInteractivePaint(useSatellite);
    for (const overlay of overlays.values()) {
      updateOverlayPaint(overlay);
    }
  }

  function raiseInteractiveLayers() {
    for (const id of [
      HOVER_FILL_ID,
      HOVER_LINE_ID,
      HIGHLIGHT_FILL_ID,
      HIGHLIGHT_CASING_ID,
      HIGHLIGHT_LINE_ID,
      BUFFER_FILL_ID,
      BUFFER_LINE_ID,
      BUFFER_CENTER_ID,
    ]) {
      if (map.getLayer(id)) map.moveLayer(id, labelLayer);
    }
  }

  const pickable = () =>
    [...layerOwners.keys()].filter((layer) => (overlays.get(layerOwners.get(layer) ?? "")?.opacity ?? 0) > 0);

  function clearHover() {
    if (hoveredKey === null) return;
    hoveredKey = null;
    map.getCanvas().style.cursor = "";
    hoverPopup.remove();
    map.getSource<GeoJSONSource>(HOVER_SOURCE_ID)?.setData(EMPTY_COLLECTION);
  }

  function pickTopHit(event: MapMouseEvent, radius: number) {
    const layers = pickable();
    if (!layers.length) return null;
    const { x, y } = event.point;
    const boxHits = map.queryRenderedFeatures(
      [
        [x - radius, y - radius],
        [x + radius, y + radius],
      ],
      { layers },
    );
    const firstBoxHit = boxHits[0];
    if (!firstBoxHit) return null;
    // Keep generous hit tolerance for point markers and standalone LineString features.
    if (firstBoxHit.layer?.type === "circle" || firstBoxHit.layer?.id.endsWith("-line")) {
      return firstBoxHit;
    }
    // For polygon borders/fills (provinces, communes, H3), prefer the exact fill containing the pointer.
    const exactHits = map.queryRenderedFeatures([x, y], { layers });
    const exactFill = exactHits.find((candidate) => candidate.layer?.type === "fill");
    return exactFill ?? exactHits[0] ?? firstBoxHit;
  }

  function formatHoverSubtitle(ownerId: string, feature: Feature): string {
    const props = feature.properties ?? {};
    const overlay = overlays.get(ownerId);
    const kind = overlay?.kind;

    if (kind === "poi") {
      const category = typeof props.category === "string" ? props.category : "";
      const adminName = typeof props.adminUnitName === "string" ? props.adminUnitName : "";
      return [category, adminName].filter(Boolean).join(" · ");
    }

    if (kind === "h3") {
      const metricValue =
        typeof props.metricValue === "number" && Number.isFinite(props.metricValue) ? props.metricValue : null;
      const unit = overlay?.choropleth?.unit ?? defaultH3Metrics[0].unit;
      const metricText =
        metricValue !== null ? `${hoverNumberFormat.format(metricValue)} ${unit}` : "Chưa có dữ liệu";
      const resolution = typeof props.resolution === "number" ? `Cấp ${props.resolution}` : "";
      return [metricText, resolution].filter(Boolean).join(" · ");
    }

    if (kind === "demographics") {
      const population =
        typeof props.population === "number" && Number.isFinite(props.population) ? props.population : null;
      const code = typeof props.code === "string" ? `Mã ${props.code}` : "";
      const popText = population !== null ? `Dân số ${hoverNumberFormat.format(population)}` : "";
      return [popText, code].filter(Boolean).join(" · ");
    }

    const code = typeof props.code === "string" ? props.code : "";
    const parent = typeof props.parentName === "string" ? props.parentName : "";
    return [code ? `Mã ${code}` : "", parent].filter(Boolean).join(" · ");
  }

  function handleMouseMove(event: MapMouseEvent) {
    const hit = pickTopHit(event, 3);
    const ownerId = hit?.layer && layerOwners.get(hit.layer.id);
    if (!hit || !ownerId) {
      clearHover();
      return;
    }

    map.getCanvas().style.cursor = "pointer";
    const resolved = resolveHitFeature(ownerId, hit);
    const key = `${ownerId}:${String(resolved.id ?? featureName(resolved))}`;

    if (key !== hoveredKey) {
      hoveredKey = key;
      const label = document.createElement("div");
      label.className = "gis-hover-label";
      const strong = document.createElement("strong");
      strong.textContent = featureName(resolved);
      label.appendChild(strong);
      const subtitle = formatHoverSubtitle(ownerId, resolved);
      if (subtitle) {
        const sub = document.createElement("span");
        sub.textContent = subtitle;
        label.appendChild(sub);
      }
      hoverPopup.setLngLat(event.lngLat).setDOMContent(label).addTo(map);

      const source = map.getSource<GeoJSONSource>(HOVER_SOURCE_ID);
      if (source && resolved.geometry && resolved.geometry.type !== "Point") {
        source.setData({ type: "FeatureCollection", features: [resolved] });
      } else {
        source?.setData(EMPTY_COLLECTION);
      }
    } else {
      hoverPopup.setLngLat(event.lngLat);
    }
  }

  map.on("mousemove", handleMouseMove);
  map.on("mouseout", clearHover);
  map.on("dragstart", clearHover);
  map.on("zoomstart", clearHover);

  return {
    getViewport() {
      const bounds = map.getBounds();
      const center = map.getCenter();
      return {
        west: Math.max(bounds?.getWest() ?? -180, -180),
        south: Math.max(bounds?.getSouth() ?? -90, -90),
        east: Math.min(bounds?.getEast() ?? 180, 180),
        north: Math.min(bounds?.getNorth() ?? 90, 90),
        zoom: map.getZoom(),
        center: [center.lng, center.lat],
      };
    },
    onViewportChange(listener) {
      map.on("moveend", listener);
      return () => {
        map.off("moveend", listener);
      };
    },
    onZoom(listener) {
      let lastZoom = map.getZoom();
      function handleZoom(event: unknown) {
        const nextZoom = map.getZoom();
        const programmatic =
          typeof event === "object" &&
          event !== null &&
          "_webgisProgrammatic" in event &&
          (event as { _webgisProgrammatic?: boolean })._webgisProgrammatic === true;
        const previousZoom = lastZoom;
        lastZoom = nextZoom;
        if (nextZoom === previousZoom) return;
        listener({ zoom: nextZoom, previousZoom, userInitiated: !programmatic });
      }
      map.on("zoom", handleZoom);
      map.on("zoomend", handleZoom);
      return () => {
        map.off("zoom", handleZoom);
        map.off("zoomend", handleZoom);
      };
    },
    onSelect(listener) {
      function clicked(event: MapMouseEvent) {
        const hit = pickTopHit(event, 5);
        const id = hit?.layer && layerOwners.get(hit.layer.id);
        if (!hit || !id) {
          listener(null);
          return;
        }
        const feature = resolveHitFeature(id, hit);
        listener({ layerId: id, feature, at: [event.lngLat.lng, event.lngLat.lat] });
      }
      map.on("click", clicked);
      return () => {
        map.off("click", clicked);
      };
    },
    onBasemapError(listener) {
      basemapErrorListeners.add(listener);
      listener(basemapFailed);
      return () => {
        basemapErrorListeners.delete(listener);
      };
    },
    setBasemapMode(mode) {
      if (mode === currentBasemapMode) return;
      applyBasemapMode(mode);
    },
    setOverlays(nextOverlays) {
      const nextOrder = nextOverlays.map(({ id }) => id);
      const nextIds = new Set(nextOrder);
      for (const id of overlays.keys()) {
        if (!nextIds.has(id)) removeOverlay(id);
      }

      for (const overlay of nextOverlays) {
        const { id, data, kind, color, opacity } = overlay;
        const previous = overlays.get(id);
        const source = sourceId(id);
        if (previous && previous.color === color && previous.kind === kind) {
          if (previous.data !== data) {
            map.getSource<GeoJSONSource>(source)?.setData(prepareSourceData(overlay));
          }
          if (!sameChoropleth(previous.choropleth, overlay.choropleth) || previous.opacity !== opacity) {
            updateOverlayPaint(overlay);
          }
        } else {
          if (previous) removeOverlay(id);
          const sourceData = prepareSourceData(overlay);
          map.addSource(source, { type: "geojson", data: sourceData, tolerance: 0.35 });

          const isSatellite = currentBasemapMode !== "vector";
          // Set exact initial opacity AND zero transition on addLayer to completely eliminate blue-flash flicker!
          map.addLayer(
            {
              id: layerId(id, "fill"),
              source,
              type: "fill",
              filter: ["==", "$type", "Polygon"],
              paint: {
                "fill-color": buildFillColor(overlay),
                "fill-opacity": overlayFillOpacity(overlay, isSatellite),
                "fill-opacity-transition": NO_TRANSITION,
              },
            },
            labelLayer,
          );
          map.addLayer(
            {
              id: layerId(id, "casing"),
              source,
              type: "line",
              filter: ["==", "$type", "Polygon"],
              paint: {
                "line-color": isSatellite ? "rgba(15, 23, 42, 0.72)" : "#ffffff",
                "line-width": kind === "admin" ? adminCasingWidth() : 0,
                "line-opacity": kind === "admin" ? (isSatellite ? 0.88 : 0.85) * opacity : 0,
                "line-opacity-transition": NO_TRANSITION,
              },
            },
            labelLayer,
          );
          map.addLayer(
            {
              id: layerId(id, "edge"),
              source,
              type: "line",
              filter: ["==", "$type", "Polygon"],
              paint: {
                "line-color": kind === "admin" ? (isSatellite ? "#f8fafc" : ADMIN_EDGE_COLOR) : color,
                "line-width": kind === "admin" ? adminEdgeWidth() : kind === "h3" ? 0.8 : 1.3,
                "line-opacity": (kind === "admin" ? 0.92 : 0.78) * opacity,
                "line-opacity-transition": NO_TRANSITION,
              },
            },
            labelLayer,
          );
          map.addLayer(
            {
              id: layerId(id, "line"),
              source,
              type: "line",
              filter: ["==", "$type", "LineString"],
              paint: {
                "line-color": color,
                "line-width": 2.2,
                "line-opacity": opacity,
                "line-opacity-transition": NO_TRANSITION,
              },
            },
            labelLayer,
          );
          map.addLayer(
            {
              id: layerId(id, "point"),
              source,
              type: "circle",
              filter: ["==", "$type", "Point"],
              paint: {
                "circle-color": color,
                "circle-radius": ["interpolate", ["linear"], ["zoom"], 4, 3, 8, 4.5, 13, 7],
                "circle-opacity": opacity,
                "circle-opacity-transition": NO_TRANSITION,
                "circle-stroke-width": currentBasemapMode !== "vector" ? 1.6 : 1,
                "circle-stroke-color": currentBasemapMode !== "vector" ? "#ffffff" : "#1a2233",
                "circle-stroke-opacity": opacity,
                "circle-stroke-opacity-transition": NO_TRANSITION,
              },
            },
            labelLayer,
          );
          for (const shape of SHAPE_NAMES) layerOwners.set(layerId(id, shape), id);
        }
        overlays.set(id, overlay);
      }

      if (nextOrder.some((id, index) => id !== currentOrder[index]) || nextOrder.length !== currentOrder.length) {
        for (const overlay of nextOverlays) {
          for (const shape of SHAPE_NAMES) map.moveLayer(layerId(overlay.id, shape), labelLayer);
        }
      }
      raiseInteractiveLayers();
      currentOrder = nextOrder;
    },
    setHighlight(feature) {
      const source = map.getSource<GeoJSONSource>(HIGHLIGHT_SOURCE_ID);
      if (!source) return;
      source.setData(feature ? { type: "FeatureCollection", features: [feature] } : EMPTY_COLLECTION);
      raiseInteractiveLayers();
    },
    setBufferZone(zone) {
      const source = map.getSource<GeoJSONSource>(BUFFER_SOURCE_ID);
      if (!source) return;
      source.setData(
        zone ? createBufferFeatures(zone.lng, zone.lat, zone.radiusMeters) : EMPTY_COLLECTION,
      );
      raiseInteractiveLayers();
    },
    showSelection(selection) {
      popup.remove();
      pin.remove();
      if (!selection) return;
      const title = document.createElement("strong");
      title.textContent = featureName(selection.feature);
      popup.setLngLat(selection.at).setDOMContent(title).addTo(map);
      pin.setLngLat(selection.at).addTo(map);
    },
    focus(selection) {
      map.easeTo({ center: selection.at, duration: 400 }, PROGRAMMATIC_CAMERA_EVENT);
    },
    flyTo(center, zoom) {
      const targetZoom = zoom ?? Math.max(map.getZoom(), 11);
      clearHover();
      map.easeTo(
        {
          center,
          zoom: targetZoom,
          duration: 450,
        },
        PROGRAMMATIC_CAMERA_EVENT,
      );
      return targetZoom;
    },
    fitBounds(bounds: LngLatBoundsTuple, options) {
      const [west, south, east, north] = bounds;
      if (![west, south, east, north].every(Number.isFinite)) return null;
      clearHover();
      if (west === east && south === north) {
        const targetZoom = options?.maxZoom ?? 12;
        map.easeTo(
          {
            center: [west, south],
            zoom: targetZoom,
            padding: typeof options?.padding === "object" ? options.padding : undefined,
            duration: 450,
          },
          PROGRAMMATIC_CAMERA_EVENT,
        );
        return targetZoom;
      }
      const fitOptions = {
        padding: options?.padding ?? 48,
        maxZoom: options?.maxZoom ?? 13,
        duration: 500,
      };
      const targetCamera = map.cameraForBounds(
        [
          [west, south],
          [east, north],
        ],
        fitOptions,
      );
      map.fitBounds(
        [
          [west, south],
          [east, north],
        ],
        fitOptions,
        PROGRAMMATIC_CAMERA_EVENT,
      );
      return typeof targetCamera?.zoom === "number" ? targetCamera.zoom : null;
    },
    resize() {
      map.resize();
    },
    zoomIn: () => {
      map.zoomIn();
    },
    zoomOut: () => {
      map.zoomOut();
    },
    resetView: (options) => {
      clearHover();
      map.fitBounds(
        VIETNAM_BOUNDS,
        { padding: options?.padding ?? VIEW_PADDING, duration: options?.duration ?? 400 },
        PROGRAMMATIC_CAMERA_EVENT,
      );
    },
    destroy: () => {
      map.off("mousemove", handleMouseMove);
      map.off("mouseout", clearHover);
      map.off("dragstart", clearHover);
      map.off("zoomstart", clearHover);
      map.off("error", handleMapError);
      map.off("sourcedata", handleSourceData);
      basemapErrorListeners.clear();
      hoverPopup.remove();
      popup.remove();
      pin.remove();
      map.remove();
    },
  };
}

export const wemapProvider: MapProvider = {
  async mount(container, signal, fallbackBasemap) {
    const styleRequest = fallbackBasemap
      ? regionalStyle()
      : (async () => {
          const response = await fetch("/api/wemap/v2/styles/osm-bright/style.json", { signal });
          if (!response.ok) throw new Error("WeMap style request failed.");
          const document: Awaited<ReturnType<WeMap["getStyle"]>> = await response.json();
          if (document?.version !== 8) throw new Error("Invalid WeMap style.");
          return document;
        })();

    const [{ Map: WeMap, Popup, Marker, ScaleControl }, style] = await Promise.all([
      import("wemap-gl-js/esm"),
      styleRequest,
    ]);
    signal.throwIfAborted();

    const map = new WeMap({
      container,
      style,
      bounds: VIETNAM_BOUNDS,
      fitBoundsOptions: { padding: VIEW_PADDING },
      minZoom: 3,
      maxZoom: fallbackBasemap ? 14 : 20,
      renderWorldCopies: false,
      maxBounds: VIETNAM_MAX_BOUNDS,
      dragRotate: false,
      touchPitch: false,
      pitchWithRotate: false,
      attributionControl: true,
      customAttribution: fallbackBasemap
        ? '<a href="https://www.naturalearthdata.com/about/terms-of-use/">Natural Earth</a>'
        : [
            '<a href="https://wemap.asia/">© WeMap</a>',
            '<a href="https://www.openstreetmap.org/copyright">© OpenStreetMap</a>',
          ],
    });
    map.touchZoomRotate.disableRotation();
    map
      .getCanvas()
      .setAttribute(
        "aria-label",
        "Bản đồ tương tác Việt Nam. Dùng phím mũi tên để di chuyển và phím cộng hoặc trừ để thu phóng.",
      );
    try {
      await waitForMap(map, signal);
    } catch (error) {
      map.remove();
      throw error;
    }

    if (fallbackBasemap) {
      for (const { text, at, type } of vietnamLabels) {
        const element = document.createElement("span");
        element.className = `gis-map-label ${type ?? ""}`;
        element.textContent = text;
        element.setAttribute("aria-hidden", "true");
        new Marker({ element, anchor: "center" }).setLngLat(at).addTo(map);
      }
    }
    map.addControl(new ScaleControl({ maxWidth: 82, unit: "metric" }), "bottom-right");
    const popup = new Popup({
      closeButton: false,
      closeOnClick: false,
      focusAfterOpen: false,
      offset: 16,
      className: "gis-popup",
    });
    const hoverPopup = new Popup({
      closeButton: false,
      closeOnClick: false,
      focusAfterOpen: false,
      offset: 12,
      className: "gis-popup gis-hover-popup",
    });
    const selectionPin = document.createElement("span");
    selectionPin.className = "gis-selection-pin";
    selectionPin.setAttribute("aria-hidden", "true");
    return makeController(
      map,
      popup,
      hoverPopup,
      new Marker({ element: selectionPin, anchor: "center" }),
      fallbackBasemap,
    );
  },
};
