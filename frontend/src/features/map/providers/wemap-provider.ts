import type { Feature, FeatureCollection } from "geojson";
import type {
  ExpressionSpecification,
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
const SHAPE_NAMES = ["fill", "edge", "line", "point"] as const;
const HIGHLIGHT_SOURCE_ID = "webgis-selected-highlight";
const HIGHLIGHT_FILL_ID = "webgis-selected-highlight-fill";
const HIGHLIGHT_LINE_ID = "webgis-selected-highlight-line";
const EMPTY_COLLECTION: FeatureCollection = { type: "FeatureCollection", features: [] };

const DEFAULT_H3_STOPS: [number, string][] = [
  [0, "#204d4c"],
  [25, "#28766c"],
  [60, "#35a38a"],
  [100, "#77f2c7"],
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

function makeController(map: WeMap, popup: Popup, pin: Marker, fallbackBasemap: boolean): MapController {
  const overlays = new Map<string, MapOverlay>();
  const featureIndex = new Map<string, Map<NonNullable<Feature["id"]>, Feature>>();
  const layerOwners = new Map<string, string>();
  const sourceId = (id: string) => `webgis-overlay-${id}`;
  const layerId = (id: string, shape: (typeof SHAPE_NAMES)[number]) => `${sourceId(id)}-${shape}`;
  const labelLayer = fallbackBasemap ? undefined : map.getStyle().layers.find(({ type }) => type === "symbol")?.id;
  const remotePaint = !fallbackBasemap
    ? map.getStyle().layers.filter(
        (layer) =>
          layer.type === "background" ||
          layer.type === "fill" ||
          layer.type === "symbol" ||
          (layer.type === "line" && /water|road|street|highway|motorway|transport|boundar/i.test(layer.id)),
      )
    : [];
  let currentOrder: string[] = [];

  map.addSource(HIGHLIGHT_SOURCE_ID, { type: "geojson", data: EMPTY_COLLECTION });
  map.addLayer(
    {
      id: HIGHLIGHT_FILL_ID,
      source: HIGHLIGHT_SOURCE_ID,
      type: "fill",
      filter: ["==", "$type", "Polygon"],
      paint: { "fill-color": "#65e5c1", "fill-opacity": 0.16 },
    },
    labelLayer,
  );
  map.addLayer(
    {
      id: HIGHLIGHT_LINE_ID,
      source: HIGHLIGHT_SOURCE_ID,
      type: "line",
      filter: ["in", "$type", "Polygon", "LineString"],
      paint: { "line-color": "#65e5c1", "line-width": 2.6, "line-opacity": 0.95 },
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
  }

  function indexOverlay(overlay: MapOverlay) {
    featureIndex.set(
      overlay.id,
      new Map(overlay.data.features.flatMap((feature) => (feature.id === undefined ? [] : [[feature.id, feature]]))),
    );
  }

  function updateOpacity(overlay: MapOverlay) {
    const { id, kind, opacity } = overlay;
    map.setPaintProperty(
      layerId(id, "fill"),
      "fill-opacity",
      (kind === "admin" ? 0.08 : kind === "h3" ? 0.76 : 0.28) * opacity,
    );
    map.setPaintProperty(layerId(id, "edge"), "line-opacity", (kind === "admin" ? 0.72 : 0.7) * opacity);
    map.setPaintProperty(layerId(id, "line"), "line-opacity", opacity);
    map.setPaintProperty(layerId(id, "point"), "circle-opacity", opacity);
    map.setPaintProperty(layerId(id, "point"), "circle-stroke-opacity", opacity);
  }

  function raiseHighlightLayers() {
    if (map.getLayer(HIGHLIGHT_FILL_ID)) map.moveLayer(HIGHLIGHT_FILL_ID, labelLayer);
    if (map.getLayer(HIGHLIGHT_LINE_ID)) map.moveLayer(HIGHLIGHT_LINE_ID, labelLayer);
  }

  const pickable = () =>
    [...layerOwners.keys()].filter((layer) => (overlays.get(layerOwners.get(layer) ?? "")?.opacity ?? 0) > 0);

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
        const layers = pickable();
        const { x, y } = event.point;
        const hits = layers.length ? map.queryRenderedFeatures([[x - 5, y - 5], [x + 5, y + 5]], { layers }) : [];
        const hit = hits[0];
        const id = hit?.layer && layerOwners.get(hit.layer.id);
        if (!hit || !id) {
          listener(null);
          return;
        }
        const feature = (hit.id === undefined ? undefined : featureIndex.get(id)?.get(hit.id)) ?? hit.toJSON();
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
        const { id, data, kind, color } = overlay;
        const previous = overlays.get(id);
        const source = sourceId(id);
        if (previous && previous.color === color && previous.kind === kind) {
          if (previous.data !== data) {
            map.getSource<GeoJSONSource>(source)?.setData(data);
            indexOverlay(overlay);
          }
          if (!sameChoropleth(previous.choropleth, overlay.choropleth)) {
            map.setPaintProperty(layerId(id, "fill"), "fill-color", buildFillColor(overlay));
          }
          if (previous.opacity !== overlay.opacity) updateOpacity(overlay);
        } else {
          if (previous) removeOverlay(id);
          map.addSource(source, { type: "geojson", data, tolerance: 0.45 });
          map.addLayer(
            {
              id: layerId(id, "fill"),
              source,
              type: "fill",
              filter: ["==", "$type", "Polygon"],
              paint: { "fill-color": buildFillColor(overlay) },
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
                "line-color": color,
                "line-width": kind === "h3" ? 0.7 : 1.25,
                "line-dasharray": kind === "admin" ? [3, 2] : [1, 0],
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
              paint: { "line-color": color, "line-width": 2 },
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
                "circle-stroke-width": 0.9,
                "circle-stroke-color": "#1a2233",
              },
            },
            labelLayer,
          );
          for (const shape of SHAPE_NAMES) layerOwners.set(layerId(id, shape), id);
          updateOpacity(overlay);
          indexOverlay(overlay);
        }
        overlays.set(id, overlay);
      }

      if (nextOrder.some((id, index) => id !== currentOrder[index]) || nextOrder.length !== currentOrder.length) {
        for (const overlay of nextOverlays) {
          for (const shape of SHAPE_NAMES) map.moveLayer(layerId(overlay.id, shape), labelLayer);
        }
      }
      raiseHighlightLayers();
      currentOrder = nextOrder;
    },
    setHighlight(feature) {
      const source = map.getSource<GeoJSONSource>(HIGHLIGHT_SOURCE_ID);
      if (!source) return;
      source.setData(feature ? { type: "FeatureCollection", features: [feature] } : EMPTY_COLLECTION);
      raiseHighlightLayers();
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
      map.easeTo({
        center,
        zoom: zoom ?? Math.max(map.getZoom(), 11),
        duration: 450,
      });
    },
    fitBounds(bounds: LngLatBoundsTuple, options) {
      const [west, south, east, north] = bounds;
      if (![west, south, east, north].every(Number.isFinite)) return;
      if (west === east && south === north) {
        map.easeTo({ center: [west, south], zoom: options?.maxZoom ?? 12, duration: 450 });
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
    setDark(dark) {
      if (fallbackBasemap) {
        for (const layer of regionalStyle(dark).layers) {
          if (layer.type === "background") {
            map.setPaintProperty(layer.id, "background-color", layer.paint?.["background-color"]);
          }
          if (layer.type === "fill") {
            map.setPaintProperty(layer.id, "fill-color", layer.paint?.["fill-color"]);
          }
          if (layer.type === "line") {
            map.setPaintProperty(layer.id, "line-color", layer.paint?.["line-color"]);
          }
        }
        return;
      }
      for (const layer of remotePaint) {
        const isWater = /water|ocean|river/i.test(layer.id);
        if (layer.type === "background") {
          map.setPaintProperty(layer.id, "background-color", dark ? "#16242c" : layer.paint?.["background-color"]);
        }
        if (layer.type === "fill" && layer.paint?.["fill-color"] !== undefined) {
          map.setPaintProperty(
            layer.id,
            "fill-color",
            dark ? (isWater ? "#0e222e" : "#213239") : layer.paint["fill-color"],
          );
        }
        if (layer.type === "line" && layer.paint?.["line-color"] !== undefined) {
          map.setPaintProperty(
            layer.id,
            "line-color",
            dark ? (isWater ? "#3c5f6f" : "#4b5c60") : layer.paint["line-color"],
          );
        }
        if (layer.type === "symbol") {
          if (layer.paint?.["text-color"] !== undefined) {
            map.setPaintProperty(layer.id, "text-color", dark ? "#dce8ee" : layer.paint["text-color"]);
          }
          if (layer.paint?.["text-halo-color"] !== undefined) {
            map.setPaintProperty(layer.id, "text-halo-color", dark ? "#101c24" : layer.paint["text-halo-color"]);
          }
        }
      }
    },
    zoomIn: () => {
      map.zoomIn();
    },
    zoomOut: () => {
      map.zoomOut();
    },
    resetView: () => {
      map.fitBounds(VIETNAM_BOUNDS, { padding: VIEW_PADDING, duration: 400 });
    },
    destroy: () => {
      map.remove();
    },
  };
}

export const wemapProvider: MapProvider = {
  async mount(container, signal, fallbackBasemap, dark) {
    const styleRequest = fallbackBasemap
      ? regionalStyle(dark)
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
      .setAttribute("aria-label", "Bản đồ tương tác Việt Nam. Dùng phím mũi tên để di chuyển và phím cộng hoặc trừ để thu phóng.");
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
    const selectionPin = document.createElement("span");
    selectionPin.className = "gis-selection-pin";
    selectionPin.setAttribute("aria-hidden", "true");
    const controller = makeController(map, popup, new Marker({ element: selectionPin, anchor: "center" }), fallbackBasemap);
    controller.setDark(dark);
    return controller;
  },
};
