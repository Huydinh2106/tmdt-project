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
import { featureName } from "@/features/layers/geojson";
import type {
  LngLatBoundsTuple,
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

const EMPTY_COLLECTION: FeatureCollection = { type: "FeatureCollection", features: [] };
const NO_TRANSITION = { duration: 0, delay: 0 };

const DEFAULT_H3_STOPS: [number, string][] = [
  [0, "#204d4c"],
  [25, "#28766c"],
  [60, "#35a38a"],
  [100, "#77f2c7"],
];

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
    const fallback = overlay.choropleth.fallbackColor ?? "#2c3d46";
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
      "#2c3d46",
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

  let currentOrder: string[] = [];
  let hoveredKey: string | null = null;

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

  function updateOverlayPaint(overlay: MapOverlay) {
    const { id, kind, opacity, color } = overlay;
    if (kind === "admin") {
      map.setPaintProperty(layerId(id, "fill"), "fill-color", buildFillColor(overlay));
      map.setPaintProperty(layerId(id, "fill"), "fill-opacity", adminFillOpacity(opacity));
      map.setPaintProperty(layerId(id, "casing"), "line-color", "#ffffff");
      map.setPaintProperty(layerId(id, "casing"), "line-opacity", 0.85 * opacity);
      map.setPaintProperty(layerId(id, "edge"), "line-color", ADMIN_EDGE_COLOR);
      map.setPaintProperty(layerId(id, "edge"), "line-opacity", 0.92 * opacity);
    } else {
      map.setPaintProperty(layerId(id, "fill"), "fill-color", buildFillColor(overlay));
      map.setPaintProperty(
        layerId(id, "fill"),
        "fill-opacity",
        (kind === "h3" ? 0.72 : 0.28) * opacity,
      );
      map.setPaintProperty(layerId(id, "casing"), "line-opacity", 0);
      map.setPaintProperty(layerId(id, "edge"), "line-color", color);
      map.setPaintProperty(layerId(id, "edge"), "line-opacity", 0.78 * opacity);
    }
    map.setPaintProperty(layerId(id, "line"), "line-opacity", opacity);
    map.setPaintProperty(layerId(id, "point"), "circle-opacity", opacity);
    map.setPaintProperty(layerId(id, "point"), "circle-stroke-opacity", opacity);
  }

  function raiseInteractiveLayers() {
    for (const id of [HOVER_FILL_ID, HOVER_LINE_ID, HIGHLIGHT_FILL_ID, HIGHLIGHT_CASING_ID, HIGHLIGHT_LINE_ID]) {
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

    const label = document.createElement("div");
    label.className = "gis-hover-label";
    const strong = document.createElement("strong");
    strong.textContent = featureName(resolved);
    label.appendChild(strong);
    const code = typeof resolved.properties?.code === "string" ? resolved.properties.code : "";
    const parent = typeof resolved.properties?.parentName === "string" ? resolved.properties.parentName : "";
    if (code || parent) {
      const sub = document.createElement("span");
      sub.textContent = [code ? `Mã ${code}` : "", parent].filter(Boolean).join(" · ");
      label.appendChild(sub);
    }
    hoverPopup.setLngLat(event.lngLat).setDOMContent(label).addTo(map);

    if (key !== hoveredKey) {
      hoveredKey = key;
      const source = map.getSource<GeoJSONSource>(HOVER_SOURCE_ID);
      if (source && resolved.geometry && resolved.geometry.type !== "Point") {
        source.setData({ type: "FeatureCollection", features: [resolved] });
      } else {
        source?.setData(EMPTY_COLLECTION);
      }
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

          // Set exact initial opacity AND zero transition on addLayer to completely eliminate blue-flash flicker!
          map.addLayer(
            {
              id: layerId(id, "fill"),
              source,
              type: "fill",
              filter: ["==", "$type", "Polygon"],
              paint: {
                "fill-color": buildFillColor(overlay),
                "fill-opacity":
                  kind === "admin"
                    ? adminFillOpacity(opacity)
                    : (kind === "h3" ? 0.72 : 0.28) * opacity,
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
                "line-color": "#ffffff",
                "line-width": kind === "admin" ? adminCasingWidth() : 0,
                "line-opacity": kind === "admin" ? 0.85 * opacity : 0,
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
                "line-color": kind === "admin" ? ADMIN_EDGE_COLOR : color,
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
                "circle-stroke-width": 1,
                "circle-stroke-color": "#1a2233",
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
      map.easeTo({ center: selection.at, duration: 400 });
    },
    flyTo(center, zoom) {
      clearHover();
      map.easeTo({
        center,
        zoom: zoom ?? Math.max(map.getZoom(), 11),
        duration: 450,
      });
    },
    fitBounds(bounds: LngLatBoundsTuple, options) {
      const [west, south, east, north] = bounds;
      if (![west, south, east, north].every(Number.isFinite)) return;
      clearHover();
      if (west === east && south === north) {
        map.easeTo({
          center: [west, south],
          zoom: options?.maxZoom ?? 12,
          padding: typeof options?.padding === "object" ? options.padding : undefined,
          duration: 450,
        });
        return;
      }
      map.fitBounds(
        [
          [west, south],
          [east, north],
        ],
        {
          padding: options?.padding ?? 48,
          maxZoom: options?.maxZoom ?? 13,
          duration: 500,
        },
      );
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
    resetView: () => {
      clearHover();
      map.fitBounds(VIETNAM_BOUNDS, { padding: VIEW_PADDING, duration: 400 });
    },
    destroy: () => {
      map.off("mousemove", handleMouseMove);
      map.off("mouseout", clearHover);
      map.off("dragstart", clearHover);
      map.off("zoomstart", clearHover);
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
