import type { GeoJSONSource, LngLatBoundsLike, Map as WeMap } from "wemap-gl-js/esm";
import type { MapController, MapOverlay, MapProvider } from "../types/map-provider";

const vietnamBounds: LngLatBoundsLike = [[101.7, 7], [118.4, 24]];
const viewPadding = 24;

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
    }, 25_000);
    if (signal.aborted) {
      abort();
      return;
    }
    signal.addEventListener("abort", abort, { once: true });
    map.on("load", loaded);
  });
}

function makeController(map: WeMap): MapController {
  const overlays = new Map<string, MapOverlay>();
  const sourceId = (id: string) => `webgis-overlay-${id}`;

  function removeOverlay(id: string) {
    const source = sourceId(id);
    for (const shape of ["point", "line", "fill"]) {
      const layer = `${source}-${shape}`;
      if (map.getLayer(layer)) map.removeLayer(layer);
    }
    if (map.getSource(source)) map.removeSource(source);
    overlays.delete(id);
  }

  return {
    getViewport() {
      const bounds = map.getBounds();
      return {
        west: Math.max(bounds?.getWest() ?? -180, -180),
        south: Math.max(bounds?.getSouth() ?? -90, -90),
        east: Math.min(bounds?.getEast() ?? 180, 180),
        north: Math.min(bounds?.getNorth() ?? 90, 90),
        zoom: map.getZoom(),
      };
    },
    onViewportChange(listener) {
      map.on("moveend", listener);
      return () => { map.off("moveend", listener); };
    },
    setOverlays(nextOverlays) {
      const nextIds = new Set(nextOverlays.map(({ id }) => id));
      for (const id of overlays.keys()) {
        if (!nextIds.has(id)) removeOverlay(id);
      }

      for (const overlay of nextOverlays) {
        const previous = overlays.get(overlay.id);
        const source = sourceId(overlay.id);
        if (previous && previous.color === overlay.color) {
          if (previous.data !== overlay.data) map.getSource<GeoJSONSource>(source)?.setData(overlay.data);
        } else {
          if (previous) removeOverlay(overlay.id);
          map.addSource(source, { type: "geojson", data: overlay.data });
          map.addLayer({
            id: `${source}-fill`, source, type: "fill",
            filter: ["==", "$type", "Polygon"],
            paint: { "fill-color": overlay.color, "fill-opacity": 0.19, "fill-outline-color": overlay.color },
          });
          map.addLayer({
            id: `${source}-line`, source, type: "line",
            filter: ["==", "$type", "LineString"],
            paint: { "line-color": overlay.color, "line-width": 2 },
          });
          map.addLayer({
            id: `${source}-point`, source, type: "circle",
            filter: ["==", "$type", "Point"],
            paint: { "circle-color": overlay.color, "circle-radius": 5, "circle-stroke-width": 1.5, "circle-stroke-color": "#fff" },
          });
        }
        overlays.set(overlay.id, overlay);
      }
    },
    zoomIn: () => { map.zoomIn(); },
    zoomOut: () => { map.zoomOut(); },
    resetView: () => { map.fitBounds(vietnamBounds, { padding: viewPadding, duration: 450 }); },
    destroy: () => { map.remove(); },
  };
}

export const wemapProvider: MapProvider = {
  async mount(container, signal) {
    const { Map: WeMap } = await import("wemap-gl-js/esm");
    signal.throwIfAborted();

    // Check the style response before creating WebGL and pass the parsed object to the SDK.
    const response = await fetch("/api/wemap/v2/styles/osm-bright/style.json", { signal });
    if (!response.ok) throw new Error("WeMap style request failed.");
    const styleDocument: Awaited<ReturnType<WeMap["getStyle"]>> = await response.json();
    if (!styleDocument || styleDocument.version !== 8) throw new Error("Invalid WeMap style.");

    signal.throwIfAborted();
    const map = new WeMap({
      container, style: styleDocument, bounds: vietnamBounds,
      fitBoundsOptions: { padding: viewPadding },
      minZoom: 3, maxZoom: 20, renderWorldCopies: false,
      maxBounds: [[88, -5], [130, 35]],
      attributionControl: true,
      customAttribution: [
        '<a href="https://wemap.asia/">© WeMap</a>',
        '<a href="https://www.openstreetmap.org/copyright">© OpenStreetMap</a>',
      ],
    });
    try {
      await waitForMap(map, signal);
    } catch (error) {
      map.remove();
      throw error;
    }
    return makeController(map);
  },
};
