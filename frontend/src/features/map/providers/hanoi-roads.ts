import type { Map as WeMap, MapSourceDataEvent } from "wemap-gl-js/esm";
import type { RoadLayerStatus } from "../types/map-provider";

const source = "webgis-overlay-hanoi-roads";
const casing = source + "-casing";
const line = source + "-line";

export function showHanoiRoads(
  map: WeMap,
  before: string | undefined,
  fallbackBasemap: boolean,
  onStatus: (status: RoadLayerStatus) => void,
) {
  let failed = false;
  let checkViewport = true;
  function moved() {
    checkViewport = true;
  }
  function loading(event: MapSourceDataEvent) {
    if (event.sourceId !== source) return;
    checkViewport = true;
    if (!failed) onStatus("loading");
  }
  function error(event: unknown) {
    if (event && typeof event === "object" && "sourceId" in event && event.sourceId === source) {
      failed = true;
      onStatus("error");
    }
  }
  function settled() {
    if (!checkViewport || failed || !map.getLayer(line)) return;
    checkViewport = false;
    onStatus(map.queryRenderedFeatures({ layers: [line] }).length ? "ready" : "empty");
  }
  function remove() {
    map.off("sourcedataloading", loading);
    map.off("error", error);
    map.off("idle", settled);
    map.off("moveend", moved);
    if (map.getLayer(line)) map.removeLayer(line);
    if (map.getLayer(casing)) map.removeLayer(casing);
    if (map.getSource(source)) map.removeSource(source);
  }

  onStatus("loading");
  map.on("sourcedataloading", loading);
  map.on("error", error);
  map.on("idle", settled);
  map.on("moveend", moved);
  try {
    map.addSource(source, {
      type: "vector",
      tiles: [window.location.origin + "/maps/hanoi-roads/{z}/{x}/{y}.pbf"],
      bounds: [105.28695, 20.564756, 106.018302, 21.384203],
      minzoom: 5,
      maxzoom: 12,
      // The vector basemap already credits OpenStreetMap.
      ...(fallbackBasemap && {
        attribution: '<a href="https://www.openstreetmap.org/copyright">© OpenStreetMap</a>',
      }),
    });
    const base = {
      type: "line", source, "source-layer": "roads",
      layout: { "line-cap": "round", "line-join": "round" },
    } as const;
    map.addLayer({
      ...base, id: casing, filter: ["==", ["get", "rank"], 1],
      paint: {
        "line-color": "#ffffff",
        "line-opacity": 0.9,
        "line-width": ["interpolate", ["linear"], ["zoom"], 6, 1.5, 10, 3.5, 15, 7, 19, 12],
      },
    }, before);
    map.addLayer({
      ...base, id: line,
      paint: {
        "line-color": ["match", ["get", "rank"], 1, "#d94814", 2, "#e79a13", "#3686a5"],
        "line-width": [
          "interpolate", ["linear"], ["zoom"],
          6, 0.7,
          10, ["match", ["get", "rank"], 1, 2, 1],
          12, ["match", ["get", "rank"], 1, 3, 2, 1.8, 0.65],
          15, ["match", ["get", "rank"], 1, 5, 2, 3.5, 1.8],
          19, ["match", ["get", "rank"], 1, 9, 2, 7, 4],
        ],
      },
    }, before);
  } catch {
    remove();
    onStatus("error");
  }
  return remove;
}
