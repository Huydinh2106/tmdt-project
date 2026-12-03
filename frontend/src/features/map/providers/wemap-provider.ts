import type { Feature } from "geojson";
import type { GeoJSONSource, LngLatBoundsLike, Map as WeMap, MapMouseEvent, Popup, Marker } from "wemap-gl-js/esm";
import { featureName } from "@/features/layers/geojson";
import type { MapController, MapOverlay, MapProvider } from "../types/map-provider";
import { regionalLabels, regionalStyle } from "./regional-style";

const vietnamBounds: LngLatBoundsLike = [[101.7, 7], [118.4, 24]];
const regionalBounds: LngLatBoundsLike = [[104.85, 9.27], [108.31, 12.37]];
const viewPadding = 32;
const shapeNames = ["fill", "edge", "line", "point"] as const;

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

function makeController(map: WeMap, popup: Popup, pin: Marker, regional: boolean): MapController {
  const overlays = new Map<string, MapOverlay>();
  const featureIndex = new Map<string, Map<NonNullable<Feature["id"]>, Feature>>();
  const layerOwners = new Map<string, string>();
  const sourceId = (id: string) => `webgis-overlay-${id}`;
  const layerId = (id: string, shape: typeof shapeNames[number]) => `${sourceId(id)}-${shape}`;
  const labelLayer = regional ? undefined : map.getStyle().layers.find(({ type }) => type === "symbol")?.id;
  const remotePaint = !regional ? map.getStyle().layers.filter((layer) => layer.type === "background" || layer.type === "fill"
    || (layer.type === "line" && /water|road|street|highway|motorway|transport|boundar/i.test(layer.id))) : [];
  let currentOrder: string[] = [];

  function removeOverlay(id: string) {
    for (const shape of shapeNames) {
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
    featureIndex.set(overlay.id, new Map(overlay.data.features.flatMap((feature) =>
      feature.id === undefined ? [] : [[feature.id, feature]])));
  }

  function updateOpacity(overlay: MapOverlay) {
    const { id, kind, opacity } = overlay;
    map.setPaintProperty(layerId(id, "fill"), "fill-opacity", (kind === "admin" ? 0.035 : kind === "h3" ? 0.76 : 0.28) * opacity);
    map.setPaintProperty(layerId(id, "edge"), "line-opacity", (kind === "admin" ? 0.52 : 0.7) * opacity);
    map.setPaintProperty(layerId(id, "line"), "line-opacity", opacity);
    map.setPaintProperty(layerId(id, "point"), "circle-opacity", opacity);
    map.setPaintProperty(layerId(id, "point"), "circle-stroke-opacity", opacity);
  }

  const pickable = () => [...layerOwners.keys()].filter((layer) =>
    (overlays.get(layerOwners.get(layer) ?? "")?.opacity ?? 0) > 0);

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
      return () => { map.off("moveend", listener); };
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
      return () => { map.off("click", clicked); };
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
          if (previous.opacity !== overlay.opacity) updateOpacity(overlay);
        } else {
          if (previous) removeOverlay(id);
          map.addSource(source, { type: "geojson", data, tolerance: 0.45 });
          map.addLayer({
            id: layerId(id, "fill"), source, type: "fill", filter: ["==", "$type", "Polygon"],
            paint: { "fill-color": kind === "h3" ? ["interpolate", ["linear"], ["number", ["get", "score"], 48],
              0, "#204d4c", 38, "#28766c", 65, "#35a38a", 100, "#77f2c7"] : color },
          }, labelLayer);
          map.addLayer({
            id: layerId(id, "edge"), source, type: "line", filter: ["==", "$type", "Polygon"],
            paint: { "line-color": color, "line-width": kind === "h3" ? 0.7 : 1.15,
              "line-dasharray": kind === "admin" ? [3, 2] : [1, 0] },
          }, labelLayer);
          map.addLayer({
            id: layerId(id, "line"), source, type: "line", filter: ["==", "$type", "LineString"],
            paint: { "line-color": color, "line-width": 2 },
          }, labelLayer);
          map.addLayer({
            id: layerId(id, "point"), source, type: "circle", filter: ["==", "$type", "Point"],
            paint: { "circle-color": color, "circle-radius": ["interpolate", ["linear"], ["zoom"], 4, 2.5, 8, 4, 13, 7],
              "circle-stroke-width": 0.85, "circle-stroke-color": "#242942" },
          }, labelLayer);
          for (const shape of shapeNames) layerOwners.set(layerId(id, shape), id);
          updateOpacity(overlay);
          indexOverlay(overlay);
        }
        overlays.set(id, overlay);
      }

      if (nextOrder.some((id, index) => id !== currentOrder[index]) || nextOrder.length !== currentOrder.length) {
        for (const overlay of nextOverlays) {
          for (const shape of shapeNames) map.moveLayer(layerId(overlay.id, shape), labelLayer);
        }
      }
      currentOrder = nextOrder;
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
    focus(selection) { map.easeTo({ center: selection.at, duration: 400 }); },
    setDark(dark) {
      if (regional) {
        for (const layer of regionalStyle(dark).layers) {
          if (layer.type === "background") map.setPaintProperty(layer.id, "background-color", layer.paint?.["background-color"]);
          if (layer.type === "fill") map.setPaintProperty(layer.id, "fill-color", layer.paint?.["fill-color"]);
          if (layer.type === "line") map.setPaintProperty(layer.id, "line-color", layer.paint?.["line-color"]);
        }
        return;
      }
      for (const layer of remotePaint) {
        const isWater = /water|ocean|river/i.test(layer.id);
        if (layer.type === "background") {
          map.setPaintProperty(layer.id, "background-color", dark ? "#1c2b32" : layer.paint?.["background-color"]);
        }
        if (layer.type === "fill" && layer.paint?.["fill-color"] !== undefined) {
          map.setPaintProperty(layer.id, "fill-color", dark ? (isWater ? "#102531" : "#24373d") : layer.paint["fill-color"]);
        }
        if (layer.type === "line" && layer.paint?.["line-color"] !== undefined) {
          map.setPaintProperty(layer.id, "line-color", dark ? (isWater ? "#406271" : "#58615a") : layer.paint["line-color"]);
        }
      }
    },
    zoomIn: () => { map.zoomIn(); },
    zoomOut: () => { map.zoomOut(); },
    resetView: () => { map.fitBounds(regional ? regionalBounds : vietnamBounds, { padding: viewPadding, duration: 400 }); },
    destroy: () => { map.remove(); },
  };
}

export const wemapProvider: MapProvider = {
  async mount(container, signal, regional, dark) {
    const styleRequest = regional ? regionalStyle(dark) : (async () => {
      const response = await fetch("/api/wemap/v2/styles/osm-bright/style.json", { signal });
      if (!response.ok) throw new Error("WeMap style request failed.");
      const document: Awaited<ReturnType<WeMap["getStyle"]>> = await response.json();
      if (document?.version !== 8) throw new Error("Invalid WeMap style.");
      return document;
    })();

    const [{ Map: WeMap, Popup, Marker, ScaleControl }, style] = await Promise.all([import("wemap-gl-js/esm"), styleRequest]);
    signal.throwIfAborted();
    const map = new WeMap({
      container, style, bounds: regional ? regionalBounds : vietnamBounds,
      fitBoundsOptions: { padding: viewPadding },
      minZoom: regional ? 4.6 : 3, maxZoom: regional ? 14 : 20, renderWorldCopies: false,
      maxBounds: regional ? [[99, 6], [112, 17]] : [[88, -5], [130, 35]],
      dragRotate: false, touchPitch: false, pitchWithRotate: false,
      attributionControl: true,
      customAttribution: regional ? '<a href="https://www.naturalearthdata.com/about/terms-of-use/">Natural Earth</a>' : [
        '<a href="https://wemap.asia/">© WeMap</a>',
        '<a href="https://www.openstreetmap.org/copyright">© OpenStreetMap</a>',
      ],
    });
    map.touchZoomRotate.disableRotation();
    map.getCanvas().setAttribute("aria-label", "Bản đồ tương tác. Dùng phím mũi tên để di chuyển và phím cộng hoặc trừ để thu phóng.");
    try {
      await waitForMap(map, signal);
    } catch (error) {
      map.remove();
      throw error;
    }

    if (regional) {
      for (const { text, at, type } of regionalLabels) {
        const element = document.createElement("span");
        element.className = `gis-map-label ${type ?? ""}`;
        element.textContent = text;
        element.setAttribute("aria-hidden", "true");
        new Marker({ element, anchor: "center" }).setLngLat(at).addTo(map);
      }
    }
    map.addControl(new ScaleControl({ maxWidth: 82, unit: "metric" }), "bottom-right");
    const popup = new Popup({ closeButton: false, closeOnClick: false, focusAfterOpen: false, offset: 16, className: "gis-popup" });
    const selectionPin = document.createElement("span");
    selectionPin.className = "gis-selection-pin";
    selectionPin.setAttribute("aria-hidden", "true");
    const controller = makeController(map, popup, new Marker({ element: selectionPin, anchor: "center" }), regional);
    controller.setDark(dark);
    return controller;
  },
};
