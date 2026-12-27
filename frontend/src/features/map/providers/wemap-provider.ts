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
import { hanoiBounds } from "@/features/admin-units/hanoi";
import { defaultH3Metrics, H3_NO_DATA_COLOR } from "@/features/h3/types";
import { featureName, formatFeatureSubtitle } from "@/features/layers/geojson";
import {
  POI_CATEGORY_COLORS,
  POI_DEFAULT_COLOR,
  POI_LEGEND_CATEGORIES,
  poiCategoryColor,
} from "@/features/poi/types";
import type {
  LngLatBoundsTuple,
  MapBasemapMode,
  MapBufferOverlay,
  MapChoroplethScale,
  MapController,
  MapOverlay,
  MapProvider,
} from "../types/map-provider";
import { regionalStyle, regionalLabels } from "./regional-style";
import { showHanoiRoads } from "./hanoi-roads";

const HANOI_BOUNDS: LngLatBoundsLike = [
  [hanoiBounds.west, hanoiBounds.south],
  [hanoiBounds.east, hanoiBounds.north],
];
// Leave enough space for the side panels and tall mobile viewports.
const HANOI_MAX_BOUNDS: LngLatBoundsLike = [[104.35, 19.7], [107.0, 22.25]];
const VIEW_PADDING = 32;
const SHAPE_NAMES = [
  "fill",
  "casing",
  "edge",
  "line",
  "heatmap",
  "cluster",
  "cluster-count",
  "point",
  "pin",
  "poi-symbol",
] as const;
const clusterNumberFormat = new Intl.NumberFormat("vi-VN");

const HOVER_SOURCE_ID = "webgis-hover-feature";
const HOVER_FILL_ID = "webgis-hover-feature-fill";
const HOVER_LINE_ID = "webgis-hover-feature-line";
const HOVER_POINT_ID = "webgis-hover-feature-point";

const HIGHLIGHT_SOURCE_ID = "webgis-selected-highlight";
const HIGHLIGHT_FILL_ID = "webgis-selected-highlight-fill";
const HIGHLIGHT_CASING_ID = "webgis-selected-highlight-casing";
const HIGHLIGHT_LINE_ID = "webgis-selected-highlight-line";

const RESEARCH_SOURCE = "research-overlay";
const RESEARCH_LAYERS = ["research-casing", "research-line", "research-point"] as const;
const BUFFER_SOURCE_ID = "webgis-ai-buffer";
const BUFFER_FILL_ID = "webgis-ai-buffer-fill";
const BUFFER_CASING_ID = "webgis-ai-buffer-casing";
const BUFFER_LINE_ID = "webgis-ai-buffer-line";
const BUFFER_CENTER_ID = "webgis-ai-buffer-center";
const BUFFER_LABEL_ID = "webgis-ai-buffer-label";

const BUFFER_RING_VECTOR_COLORS = ["#066d56", "#0284c7", "#d97706", "#7c3aed"] as const;
const BUFFER_RING_SATELLITE_COLORS = ["#34d399", "#38bdf8", "#fbbf24", "#c084fc"] as const;
const BUFFER_FILL_PALETTE = ["#08876a", "#0284c7", "#d97706", "#7c3aed"] as const;

const ESRI_SATELLITE_SOURCE_ID = "webgis-esri-satellite";
const ESRI_SATELLITE_LAYER_ID = "webgis-esri-satellite-layer";
const ESRI_SATELLITE_TILES = [
  "https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}",
];
const ESRI_SATELLITE_ATTRIBUTION =
  '<a href="https://www.esri.com/" target="_blank" rel="noopener noreferrer">&copy; Esri, Maxar, Earthstar Geographics</a>';

function formatBufferRingTag(meters: number): string {
  if (meters >= 1000) {
    const km = meters / 1000;
    return `${Number.isInteger(km) ? km : km.toFixed(1).replace(".", ",")} km`;
  }
  return `${Math.round(meters)} m`;
}

function buildGeodesicRing(lng: number, lat: number, radiusMeters: number, steps = 72): [number, number][] {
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
  return ring;
}

function buildBufferLineColor(isSatellite: boolean): ExpressionSpecification {
  const palette = isSatellite ? BUFFER_RING_SATELLITE_COLORS : BUFFER_RING_VECTOR_COLORS;
  return [
    "match",
    ["get", "ringIndex"],
    0,
    palette[0],
    1,
    palette[1],
    2,
    palette[2],
    palette[3],
  ] as unknown as ExpressionSpecification;
}

function buildBufferFillColor(): ExpressionSpecification {
  return [
    "match",
    ["get", "ringIndex"],
    0,
    BUFFER_FILL_PALETTE[0],
    1,
    BUFFER_FILL_PALETTE[1],
    2,
    BUFFER_FILL_PALETTE[2],
    BUFFER_FILL_PALETTE[3],
  ] as unknown as ExpressionSpecification;
}

function buildBufferFillOpacity(isSatellite: boolean): number | ExpressionSpecification {
  if (isSatellite) return 0;
  return [
    "match",
    ["get", "ringIndex"],
    0,
    0.13,
    1,
    0.09,
    2,
    0.068,
    0.052,
  ] as unknown as ExpressionSpecification;
}

function createBufferFeatures(zone: MapBufferOverlay): FeatureCollection {
  const rawRadii =
    zone.radiiMeters && zone.radiiMeters.length >= 2
      ? Array.from(new Set(zone.radiiMeters.filter((r) => Number.isFinite(r) && r > 0))).sort((a, b) => a - b)
      : [zone.radiusMeters];
  const radii = rawRadii.length > 0 ? rawRadii : [zone.radiusMeters];
  const rings = radii.map((r) => buildGeodesicRing(zone.lng, zone.lat, r));
  const features: Feature[] = [];

  for (let idx = 0; idx < radii.length; idx += 1) {
    const r = radii[idx]!;
    const outerRing = rings[idx]!;
    const innerHole = idx > 0 ? [...rings[idx - 1]!].reverse() : null;

    features.push({
      type: "Feature",
      geometry: {
        type: "Polygon",
        coordinates: innerHole ? [outerRing, innerHole] : [outerRing],
      },
      properties: {
        radiusMeters: r,
        ringIndex: Math.min(idx, 3),
      },
    });

    features.push({
      type: "Feature",
      geometry: {
        type: "LineString",
        coordinates: outerRing,
      },
      properties: {
        radiusMeters: r,
        ringIndex: Math.min(idx, 3),
      },
    });

    features.push({
      type: "Feature",
      geometry: {
        type: "Point",
        coordinates: outerRing[0]!,
      },
      properties: {
        kind: "ring-label",
        radiusMeters: r,
        ringIndex: Math.min(idx, 3),
        labelText: formatBufferRingTag(r),
      },
    });
  }

  features.push({
    type: "Feature",
    geometry: { type: "Point", coordinates: [zone.lng, zone.lat] },
    properties: {
      kind: "center",
      radiusMeters: radii[radii.length - 1]!,
    },
  });

  return {
    type: "FeatureCollection",
    features,
  };
}

const EMPTY_COLLECTION: FeatureCollection = { type: "FeatureCollection", features: [] };
const NO_TRANSITION = { duration: 0, delay: 0 };
const PROGRAMMATIC_CAMERA_EVENT = { _webgisProgrammatic: true };

const DEFAULT_H3_STOPS: [number, string][] = defaultH3Metrics[0].stops;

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
  if (overlay.choropleth?.quantiles) {
    const { stops, property, fallbackColor = H3_NO_DATA_COLOR } = overlay.choropleth;
    if (!stops.length) return fallbackColor;
    const value = ["get", property];
    const color = stops.length === 1
      ? stops[0][1]
      : ["step", ["number", value], stops[0][1], ...stops.slice(1).flat()];
    return ["case", ["==", ["typeof", value], "number"], color, fallbackColor] as unknown as ExpressionSpecification;
  }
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

/** Lớp cá nhân: điểm to, viền trắng và vùng/đường đậm để nổi bật khi chồng nhiều lớp. */
// Điểm của lớp cá nhân vẽ bằng ghim bản đồ; chấm nhỏ bên dưới đánh dấu đúng toạ độ.
const CUSTOM_POINT_RADIUS = 2.5;
const CUSTOM_POINT_STROKE_WIDTH = 1;
const CUSTOM_PIN_SIZE = ["interpolate", ["linear"], ["zoom"], 4, 0.78, 8, 0.92, 13, 1.15] as unknown as ExpressionSpecification;
const CUSTOM_FILL_OPACITY = 0.14;
const CUSTOM_EDGE_WIDTH = 2;
const CUSTOM_LINE_WIDTH = 3.4;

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

function h3EdgeWidth(): ExpressionSpecification {
  return [
    "interpolate",
    ["linear"],
    ["zoom"],
    8, 0.45,
    11, 0.78,
    14, 1.15,
  ] as unknown as ExpressionSpecification;
}

function buildPoiCircleColor(fallbackColor: string): ExpressionSpecification {
  const matchExpr: unknown[] = ["match", ["get", "category"]];
  for (const [category, hex] of Object.entries(POI_CATEGORY_COLORS)) {
    matchExpr.push(category, hex);
  }
  matchExpr.push(fallbackColor || POI_DEFAULT_COLOR);
  return matchExpr as unknown as ExpressionSpecification;
}

const POI_ICON_DEFAULT_ID = "webgis-poi-cat-default";
const poiIconId = (index: number) => `webgis-poi-cat-${index}`;

function buildPoiIconImageExpr(): ExpressionSpecification {
  const matchExpr: unknown[] = ["match", ["get", "category"]];
  POI_LEGEND_CATEGORIES.forEach((entry, index) => {
    matchExpr.push(entry.category, poiIconId(index));
  });
  matchExpr.push(POI_ICON_DEFAULT_ID);
  return matchExpr as unknown as ExpressionSpecification;
}

function buildPoiClusterProperties(): Record<string, unknown> {
  const props: Record<string, unknown> = {};
  POI_LEGEND_CATEGORIES.forEach((entry, index) => {
    props[`c${index}`] = ["+", ["case", ["==", ["get", "category"], entry.category], 1, 0]];
  });
  return props;
}

function buildPoiClusterColor(fallbackColor: string): ExpressionSpecification {
  const countGetters = POI_LEGEND_CATEGORIES.map((_, index) => ["coalesce", ["get", `c${index}`], 0]);
  const maxExpr = ["max", ...countGetters];
  const caseExpr: unknown[] = ["case", ["<=", maxExpr, 0], fallbackColor || POI_DEFAULT_COLOR];
  POI_LEGEND_CATEGORIES.forEach((entry, index) => {
    caseExpr.push(["==", ["coalesce", ["get", `c${index}`], 0], maxExpr], entry.color);
  });
  caseExpr.push(fallbackColor || POI_DEFAULT_COLOR);
  return caseExpr as unknown as ExpressionSpecification;
}

function buildPoiHeatmapColor(isSatellite: boolean): ExpressionSpecification {
  return (
    isSatellite
      ? [
          "interpolate",
          ["linear"],
          ["heatmap-density"],
          0,
          "rgba(0, 0, 0, 0)",
          0.14,
          "rgba(253, 224, 71, 0.36)",
          0.36,
          "rgba(251, 146, 60, 0.68)",
          0.62,
          "rgba(239, 68, 68, 0.86)",
          0.84,
          "rgba(225, 29, 72, 0.95)",
          1,
          "#fffbeb",
        ]
      : [
          "interpolate",
          ["linear"],
          ["heatmap-density"],
          0,
          "rgba(0, 0, 0, 0)",
          0.14,
          "rgba(251, 191, 36, 0.3)",
          0.36,
          "rgba(249, 115, 22, 0.62)",
          0.62,
          "rgba(220, 38, 38, 0.82)",
          0.85,
          "rgba(159, 18, 57, 0.92)",
          1,
          "#7f1d1d",
        ]
  ) as unknown as ExpressionSpecification;
}

function drawPoiGlyph(ctx: CanvasRenderingContext2D, kindIndex: number) {
  ctx.save();
  ctx.strokeStyle = "#ffffff";
  ctx.fillStyle = "#ffffff";
  ctx.lineWidth = 2.35;
  ctx.lineCap = "round";
  ctx.lineJoin = "round";

  switch (kindIndex) {
    case 0: {
      // Quán ăn bình dân: steaming noodle bowl
      ctx.beginPath();
      ctx.moveTo(13.5, 22.5);
      ctx.lineTo(30.5, 22.5);
      ctx.arc(22, 22.5, 8.5, 0, Math.PI, false);
      ctx.closePath();
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(18, 32.2);
      ctx.lineTo(26, 32.2);
      ctx.moveTo(18.5, 18.2);
      ctx.quadraticCurveTo(19.6, 15.2, 18.5, 13.4);
      ctx.moveTo(25, 18.2);
      ctx.quadraticCurveTo(26.1, 15.2, 25, 13.4);
      ctx.stroke();
      break;
    }
    case 1: {
      // Nhà hàng: fork & spoon
      ctx.beginPath();
      ctx.moveTo(17, 13.5);
      ctx.lineTo(17, 30.5);
      ctx.moveTo(14.5, 13.5);
      ctx.lineTo(14.5, 19);
      ctx.quadraticCurveTo(17, 21.2, 19.5, 19);
      ctx.lineTo(19.5, 13.5);
      ctx.stroke();
      ctx.beginPath();
      ctx.ellipse(26.8, 17.2, 2.7, 3.8, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(26.8, 21.2);
      ctx.lineTo(26.8, 30.5);
      ctx.stroke();
      break;
    }
    case 2: {
      // Quán cà phê: coffee cup with handle
      ctx.beginPath();
      ctx.moveTo(14.2, 17.5);
      ctx.lineTo(26.8, 17.5);
      ctx.lineTo(25.6, 26.5);
      ctx.quadraticCurveTo(20.5, 29.2, 15.4, 26.5);
      ctx.closePath();
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(26.8, 21.6, 2.8, -Math.PI * 0.45, Math.PI * 0.45);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(13.5, 30.5);
      ctx.lineTo(27.8, 30.5);
      ctx.stroke();
      break;
    }
    case 3: {
      // Trà sữa & đồ uống: cup with dome lid & straw
      ctx.beginPath();
      ctx.moveTo(15.5, 19.5);
      ctx.lineTo(28.5, 19.5);
      ctx.lineTo(26.6, 30.5);
      ctx.lineTo(17.4, 30.5);
      ctx.closePath();
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(22, 19.5, 5.8, Math.PI, 0, false);
      ctx.moveTo(23.2, 19.2);
      ctx.lineTo(26.2, 12.2);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(20, 26.8, 1.35, 0, Math.PI * 2);
      ctx.arc(24, 26.8, 1.35, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    case 4: {
      // Tiệm bánh: cupcake / pastry dome
      ctx.beginPath();
      ctx.moveTo(15.2, 23);
      ctx.quadraticCurveTo(15, 15.5, 22, 15.5);
      ctx.quadraticCurveTo(29, 15.5, 28.8, 23);
      ctx.closePath();
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(16.2, 23.2);
      ctx.lineTo(17.8, 30.2);
      ctx.lineTo(26.2, 30.2);
      ctx.lineTo(27.8, 23.2);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(22, 13.4, 1.4, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    case 5: {
      // Đồ ăn nhanh: burger layers
      ctx.beginPath();
      ctx.arc(22, 19.5, 7.2, Math.PI, 0, false);
      ctx.closePath();
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(14, 23.8);
      ctx.lineTo(30, 23.8);
      ctx.moveTo(15.2, 28.2);
      ctx.lineTo(28.8, 28.2);
      ctx.stroke();
      break;
    }
    case 6: {
      // Kem & tráng miệng: ice cream cone
      ctx.beginPath();
      ctx.arc(22, 18.5, 5.4, Math.PI * 0.92, Math.PI * 0.08, false);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(17, 20.5);
      ctx.lineTo(22, 31);
      ctx.lineTo(27, 20.5);
      ctx.closePath();
      ctx.stroke();
      break;
    }
    case 7: {
      // Bar/Pub: cocktail glass
      ctx.beginPath();
      ctx.moveTo(14.5, 15);
      ctx.lineTo(29.5, 15);
      ctx.lineTo(22, 23.2);
      ctx.closePath();
      ctx.moveTo(22, 23.2);
      ctx.lineTo(22, 30.2);
      ctx.moveTo(17.5, 30.2);
      ctx.lineTo(26.5, 30.2);
      ctx.stroke();
      break;
    }
    default: {
      ctx.beginPath();
      ctx.arc(22, 22, 4.2, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
  }
  ctx.restore();
}

const customPinId = (color: string) => `webgis-custom-pin-${color}`;

/** Ghim hình giọt nước theo màu lớp; icon-offset kéo đầu nhọn xuống đúng toạ độ. */
function ensureCustomPinIcon(map: WeMap, color: string) {
  if (typeof document === "undefined") return;
  const id = customPinId(color);
  if (map.hasImage(id)) return;
  const width = 60;
  const height = 80;
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) return;

  const cx = width / 2;
  const cy = 27;
  const r = 20;
  const tipY = 76;
  const pinPath = () => {
    ctx.beginPath();
    ctx.moveTo(cx, tipY);
    ctx.bezierCurveTo(cx - 5, tipY - 14, cx - r, cy + 14, cx - r, cy);
    ctx.arc(cx, cy, r, Math.PI, 0);
    ctx.bezierCurveTo(cx + r, cy + 14, cx + 5, tipY - 14, cx, tipY);
    ctx.closePath();
  };

  ctx.save();
  ctx.shadowColor = "rgba(15, 23, 42, 0.35)";
  ctx.shadowBlur = 4;
  ctx.shadowOffsetY = 1.5;
  pinPath();
  ctx.fillStyle = color;
  ctx.fill();
  ctx.restore();

  pinPath();
  ctx.lineWidth = 3;
  ctx.lineJoin = "round";
  ctx.strokeStyle = "#ffffff";
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(cx, cy, 7.5, 0, Math.PI * 2);
  ctx.fillStyle = "#ffffff";
  ctx.fill();

  map.addImage(id, ctx.getImageData(0, 0, width, height), { pixelRatio: 2 });
}

function ensurePoiCategoryIcons(map: WeMap) {
  if (typeof document === "undefined") return;
  const specs: { id: string; color: string; glyphIndex: number }[] = [
    ...POI_LEGEND_CATEGORIES.map((entry, index) => ({
      id: poiIconId(index),
      color: entry.color,
      glyphIndex: index,
    })),
    { id: POI_ICON_DEFAULT_ID, color: POI_DEFAULT_COLOR, glyphIndex: -1 },
  ];

  const size = 44;
  for (const spec of specs) {
    if (map.hasImage(spec.id)) continue;
    const canvas = document.createElement("canvas");
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext("2d");
    if (!ctx) continue;

    ctx.save();
    ctx.shadowColor = "rgba(15, 23, 42, 0.28)";
    ctx.shadowBlur = 3.5;
    ctx.shadowOffsetY = 1.2;
    ctx.beginPath();
    ctx.arc(22, 22, 16.8, 0, Math.PI * 2);
    ctx.fillStyle = spec.color;
    ctx.fill();
    ctx.restore();

    ctx.beginPath();
    ctx.arc(22, 22, 16.8, 0, Math.PI * 2);
    ctx.lineWidth = 3.1;
    ctx.strokeStyle = "#ffffff";
    ctx.stroke();

    drawPoiGlyph(ctx, spec.glyphIndex);
    map.addImage(spec.id, ctx.getImageData(0, 0, size, size), { pixelRatio: 2 });
  }
}

function makeController(
  map: WeMap,
  popup: Popup,
  hoverPopup: Popup,
  coincidentPopup: Popup,
  pin: Marker,
  MapMarker: typeof Marker,
  fallbackBasemap: boolean,
): MapController {
  const overlays = new Map<string, MapOverlay>();
  const featureIndex = new Map<string, Map<number, Feature>>();
  const featurePropIndex = new Map<string, Map<string, Feature>>();
  const layerOwners = new Map<string, string>();
  const sourceId = (id: string) => `webgis-overlay-${id}`;
  const layerId = (id: string, shape: (typeof SHAPE_NAMES)[number]) => `${sourceId(id)}-${shape}`;
  const styleDoc = map.getStyle();
  const labelLayer = fallbackBasemap ? undefined : styleDoc?.layers.find(({ type }) => type === "symbol")?.id;
  let clusterTextFont: string[] | undefined;
  if (!fallbackBasemap && styleDoc?.glyphs) {
    for (const layer of styleDoc.layers ?? []) {
      if (layer.type === "symbol") {
        const font: unknown = map.getLayoutProperty(layer.id, "text-font");
        if (
          Array.isArray(font) &&
          font.length > 0 &&
          font.every((item): item is string => typeof item === "string")
        ) {
          clusterTextFont = font;
          break;
        }
      }
    }
  }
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
    isBasemapPoi: boolean;
    paint: SymbolPaintSnapshot;
  }[] = [];

  for (const layer of map.getStyle()?.layers ?? []) {
    if (!fallbackBasemap && hiddenBasemapSet.has(layer.id)) continue;
    const rawVisibility = map.getLayoutProperty(layer.id, "visibility");
    const originalVisibility: "visible" | "none" = rawVisibility === "none" ? "none" : "visible";
    if (layer.type === "symbol") {
      const textField = map.getLayoutProperty(layer.id, "text-field");
      const sourceLayer = (layer as { "source-layer"?: unknown })["source-layer"];
      basemapSymbolLayers.push({
        id: layer.id,
        visibility: originalVisibility,
        isBasemapPoi: sourceLayer === "poi",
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

  ensurePoiCategoryIcons(map);

  let currentOrder: string[] = [];
  let hoveredKey: string | null = null;
  let externalHoverFeature: Feature | null = null;
  let pointPickMode = false;
  let currentBasemapMode: MapBasemapMode = "vector";
  let removeRoads: (() => void) | undefined;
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

  function firstOverlayId(): string | undefined {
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
        firstOverlayId(),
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

  const hoverFillOpacity: ExpressionSpecification = ["case", ["==", ["get", "_outlineOnly"], true], 0, 0.16];
  // Hover highlight layers (subtle live feedback as cursor crosses provinces/communes or POI markers).
  map.addSource(HOVER_SOURCE_ID, { type: "geojson", data: EMPTY_COLLECTION, maxzoom: 18 });
  map.addLayer(
    {
      id: HOVER_FILL_ID,
      source: HOVER_SOURCE_ID,
      type: "fill",
      filter: ["==", "$type", "Polygon"],
      paint: {
        "fill-color": "#1d4ed8",
        "fill-opacity": hoverFillOpacity,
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
  map.addLayer(
    {
      id: HOVER_POINT_ID,
      source: HOVER_SOURCE_ID,
      type: "circle",
      filter: ["==", "$type", "Point"],
      paint: {
        "circle-radius": 12.5,
        "circle-color": "rgba(255, 255, 255, 0.28)",
        "circle-stroke-width": 2.6,
        "circle-stroke-color": buildPoiCircleColor("#08876a"),
        "circle-opacity-transition": NO_TRANSITION,
        "circle-stroke-opacity-transition": NO_TRANSITION,
      },
    },
    labelLayer,
  );

  // Selected admin unit / feature persistent highlight layers (double-stroked for crisp contrast).
  map.addSource(HIGHLIGHT_SOURCE_ID, { type: "geojson", data: EMPTY_COLLECTION, maxzoom: 14 });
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

  // Interactive & AI buffer analysis ring layers (disjoint annulus fills + cased dashed lines + ring labels + center pin).
  map.addSource(BUFFER_SOURCE_ID, { type: "geojson", data: EMPTY_COLLECTION, maxzoom: 15 });
  map.addLayer(
    {
      id: BUFFER_FILL_ID,
      source: BUFFER_SOURCE_ID,
      type: "fill",
      filter: ["==", "$type", "Polygon"],
      paint: {
        "fill-color": buildBufferFillColor(),
        "fill-opacity": buildBufferFillOpacity(false),
        "fill-opacity-transition": NO_TRANSITION,
      },
    },
    labelLayer,
  );
  map.addLayer(
    {
      id: BUFFER_CASING_ID,
      source: BUFFER_SOURCE_ID,
      type: "line",
      filter: ["==", "$type", "LineString"],
      paint: {
        "line-color": "rgba(255, 255, 255, 0.88)",
        "line-width": 4.2,
        "line-opacity": 0.9,
        "line-opacity-transition": NO_TRANSITION,
      },
    },
    labelLayer,
  );
  map.addLayer(
    {
      id: BUFFER_LINE_ID,
      source: BUFFER_SOURCE_ID,
      type: "line",
      filter: ["==", "$type", "LineString"],
      paint: {
        "line-color": buildBufferLineColor(false),
        "line-width": 2.35,
        "line-dasharray": [3, 2],
        "line-opacity": 0.96,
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
      filter: ["all", ["==", "$type", "Point"], ["==", ["get", "kind"], "center"]],
      paint: {
        "circle-radius": 6,
        "circle-color": "#08876a",
        "circle-stroke-width": 2.5,
        "circle-stroke-color": "#ffffff",
      },
    },
    labelLayer,
  );
  if (clusterTextFont) {
    map.addLayer(
      {
        id: BUFFER_LABEL_ID,
        source: BUFFER_SOURCE_ID,
        type: "symbol",
        filter: ["all", ["==", "$type", "Point"], ["==", ["get", "kind"], "ring-label"]],
        layout: {
          "text-field": ["get", "labelText"],
          "text-font": clusterTextFont,
          "text-size": 11,
          "text-allow-overlap": true,
          "text-ignore-placement": true,
          "text-offset": [0, -0.45],
        },
        paint: {
          "text-color": buildBufferLineColor(false),
          "text-halo-color": "rgba(255, 255, 255, 0.96)",
          "text-halo-width": 1.8,
          "text-halo-blur": 0.25,
        },
      },
      labelLayer,
    );
  }

  const ranks: { marker: Marker; badge: HTMLElement; leader: HTMLElement }[] = [];
  // The marker remains at its geographic coordinate. Only move the numbered badge.
  function placeRanks() {
    const placed: { x: number; y: number }[] = [];
    const { clientWidth: width, clientHeight: height } = map.getCanvas();
    const margin = ranks[0]?.badge.dataset.focusLabel ? 23 : 16;
    for (const { marker, badge, leader } of ranks) {
      const { x, y } = map.project(marker.getLngLat());
      const visible = x >= 0 && x <= width && y >= 0 && y <= height;
      let dx = 0, dy = 0;
      if (visible) {
        // Keep the badge inside the canvas while the leader stays anchored to the site.
        const clamp = (v: number, size: number) => Math.max(margin, Math.min(size - margin, v));
        let best = -1;
        for (let step = -1; step < 40; step++) {
          const radius = step < 0 ? 0 : 32 * (1 + Math.floor(step / 8));
          const angle = step * Math.PI / 4;
          const px = clamp(x + radius * Math.cos(angle), width);
          const py = clamp(y + radius * Math.sin(angle), height);
          const distance = Math.min(...placed.map((p) => Math.hypot(px - p.x, py - p.y)));
          if (distance > best) {
            best = distance;
            dx = px - x;
            dy = py - y;
          }
          if (best >= margin * 2 - 2) break;
        }
        placed.push({ x: x + dx, y: y + dy });
      }
      badge.style.transform = `translate(${dx}px, ${dy}px)`;
      leader.style.width = `${Math.hypot(dx, dy)}px`;
      leader.style.transform = `rotate(${Math.atan2(dy, dx)}rad)`;
    }
  }
  map.on("move", placeRanks);
  map.addSource(RESEARCH_SOURCE, { type: "geojson", data: EMPTY_COLLECTION, maxzoom: 16 });
  for (const [i, id] of RESEARCH_LAYERS.slice(0, 2).entries()) {
    map.addLayer(
      {
        id,
        source: RESEARCH_SOURCE,
        type: "line",
        filter: ["==", "$type", "LineString"],
        paint: {
          "line-width": i === 0 ? 6 : 3,
          "line-color": i === 0 ? "#ffffff" : ["case", ["==", ["get", "kind"], "selected"], "#b44c24", "#08665e"],
        },
      },
      labelLayer,
    );
  }
  map.addLayer(
    {
      id: RESEARCH_LAYERS[2],
      source: RESEARCH_SOURCE,
      type: "circle",
      filter: ["==", "$type", "Point"],
      paint: {
        "circle-color": ["match", ["get", "kind"], "reference", "#c04a1c", "vertex", "#158575", "#075e54"],
        "circle-radius": ["match", ["get", "kind"], "rank", 3, "reference", 7, 5],
        "circle-stroke-color": "#ffffff",
        "circle-stroke-width": 2,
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
    const { kind, opacity, choropleth, outlineOnly } = overlay;
    if (kind === "admin") {
      if (isSatellite || (outlineOnly && !choropleth)) {
        // Keep polygon hit-testing active without washing satellite imagery or overlaid H3/demographics grids in a tinted fill.
        return opacity > 0 ? 0.001 : 0;
      }
      if (choropleth) {
        return [
          "interpolate",
          ["linear"],
          ["zoom"],
          7.9, 0.56 * opacity,
          8.0, 0.46 * opacity,
        ] as unknown as ExpressionSpecification;
      }
      return adminFillOpacity(opacity);
    }
    if (kind === "h3") return (isSatellite ? 0.36 : 0.46) * opacity;
    if (kind === "custom") return CUSTOM_FILL_OPACITY * opacity;
    if (kind === "demographics") return (isSatellite ? 0.001 : 0.74) * opacity;
    if (choropleth) return (isSatellite ? 0.001 : 0.46) * opacity;
    return (isSatellite ? 0.04 : 0.28) * opacity;
  }

  function updateInteractivePaint(isSatellite: boolean) {
    map.setPaintProperty(HOVER_FILL_ID, "fill-opacity", isSatellite ? 0 : hoverFillOpacity);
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
    map.setPaintProperty(BUFFER_FILL_ID, "fill-opacity", buildBufferFillOpacity(isSatellite));
    map.setPaintProperty(
      BUFFER_CASING_ID,
      "line-color",
      isSatellite ? "rgba(15, 23, 42, 0.86)" : "rgba(255, 255, 255, 0.88)",
    );
    map.setPaintProperty(BUFFER_LINE_ID, "line-color", buildBufferLineColor(isSatellite));
    if (map.getLayer(BUFFER_LABEL_ID)) {
      map.setPaintProperty(BUFFER_LABEL_ID, "text-color", buildBufferLineColor(isSatellite));
      map.setPaintProperty(
        BUFFER_LABEL_ID,
        "text-halo-color",
        isSatellite ? "rgba(15, 23, 42, 0.94)" : "rgba(255, 255, 255, 0.96)",
      );
    }
  }

  function syncBasemapPoiVisibility() {
    const webgisPoiActive = [...overlays.values()].some(
      (overlay) => overlay.kind === "poi" && overlay.opacity > 0,
    );
    for (const { id, visibility, isBasemapPoi } of basemapSymbolLayers) {
      if (!isBasemapPoi || !map.getLayer(id)) continue;
      const nextVisibility =
        currentBasemapMode === "satellite" || webgisPoiActive ? "none" : visibility;
      map.setLayoutProperty(id, "visibility", nextVisibility);
    }
  }

  function updateOverlayPaint(overlay: MapOverlay) {
    const { id, kind, opacity, color } = overlay;
    const isSatellite = currentBasemapMode !== "vector";
    const isPoiHeatmap = kind === "poi" && overlay.poiMode === "heatmap";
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
    } else if (kind === "h3") {
      map.setPaintProperty(layerId(id, "fill"), "fill-color", buildFillColor(overlay));
      map.setPaintProperty(layerId(id, "fill"), "fill-opacity", overlayFillOpacity(overlay, isSatellite));
      map.setPaintProperty(layerId(id, "casing"), "line-opacity", 0);
      map.setPaintProperty(
        layerId(id, "edge"),
        "line-color",
        isSatellite ? "rgba(255, 255, 255, 0.55)" : "#0d7a64",
      );
      map.setPaintProperty(layerId(id, "edge"), "line-opacity", (isSatellite ? 0.46 : 0.34) * opacity);
    } else {
      map.setPaintProperty(layerId(id, "fill"), "fill-color", buildFillColor(overlay));
      map.setPaintProperty(layerId(id, "fill"), "fill-opacity", overlayFillOpacity(overlay, isSatellite));
      map.setPaintProperty(layerId(id, "casing"), "line-opacity", 0);
      const wardOutline = kind === "demographics" && isSatellite;
      map.setPaintProperty(layerId(id, "edge"), "line-color", wardOutline ? buildFillColor(overlay) : color);
      if (kind === "demographics") {
        map.setPaintProperty(layerId(id, "edge"), "line-width", wardOutline ? 3 : 1);
        map.setPaintProperty(layerId(id, "edge"), "line-offset", wardOutline ? -2 : 0);
      }
      map.setPaintProperty(layerId(id, "edge"), "line-opacity", (kind === "custom" || wardOutline ? 1 : 0.78) * opacity);
    }
    map.setPaintProperty(layerId(id, "line"), "line-opacity", opacity);
    if (map.getLayer(layerId(id, "heatmap"))) {
      map.setPaintProperty(layerId(id, "heatmap"), "heatmap-color", buildPoiHeatmapColor(isSatellite));
      map.setPaintProperty(
        layerId(id, "heatmap"),
        "heatmap-opacity",
        [
          "interpolate",
          ["linear"],
          ["zoom"],
          14.4,
          0.88 * opacity,
          17,
          0.22 * opacity,
        ] as unknown as ExpressionSpecification,
      );
    }
    if (map.getLayer(layerId(id, "cluster"))) {
      map.setPaintProperty(layerId(id, "cluster"), "circle-opacity", 0.92 * opacity);
      map.setPaintProperty(layerId(id, "cluster"), "circle-stroke-opacity", opacity);
    }
    if (map.getLayer(layerId(id, "cluster-count"))) {
      map.setPaintProperty(layerId(id, "cluster-count"), "text-opacity", opacity);
    }
    if (map.getLayer(layerId(id, "pin"))) {
      map.setPaintProperty(layerId(id, "pin"), "icon-opacity", opacity);
    }
    map.setPaintProperty(
      layerId(id, "point"),
      "circle-opacity",
      isPoiHeatmap
        ? (["interpolate", ["linear"], ["zoom"], 13.8, 0, 15.2, opacity] as unknown as ExpressionSpecification)
        : opacity,
    );
    if (kind === "poi" || kind === "enterprise" || kind === "transport") {
      map.setPaintProperty(layerId(id, "point"), "circle-stroke-width", isSatellite ? 1.8 : 1.5);
      map.setPaintProperty(layerId(id, "point"), "circle-stroke-color", "#ffffff");
    } else if (kind === "custom") {
      map.setPaintProperty(layerId(id, "point"), "circle-stroke-width", CUSTOM_POINT_STROKE_WIDTH);
      map.setPaintProperty(layerId(id, "point"), "circle-stroke-color", "#ffffff");
    } else {
      map.setPaintProperty(layerId(id, "point"), "circle-stroke-width", isSatellite ? 1.6 : 1);
      map.setPaintProperty(layerId(id, "point"), "circle-stroke-color", isSatellite ? "#ffffff" : "#1a2233");
    }
    map.setPaintProperty(
      layerId(id, "point"),
      "circle-stroke-opacity",
      isPoiHeatmap
        ? (["interpolate", ["linear"], ["zoom"], 13.8, 0, 15.2, opacity] as unknown as ExpressionSpecification)
        : opacity,
    );
    if (map.getLayer(layerId(id, "poi-symbol"))) {
      map.setPaintProperty(layerId(id, "poi-symbol"), "icon-opacity", opacity);
      if (clusterTextFont) {
        map.setPaintProperty(layerId(id, "poi-symbol"), "text-opacity", opacity);
        map.setPaintProperty(
          layerId(id, "poi-symbol"),
          "text-color",
          isSatellite ? "#ffffff" : "#0f2536",
        );
        map.setPaintProperty(
          layerId(id, "poi-symbol"),
          "text-halo-color",
          isSatellite ? "rgba(15, 23, 42, 0.92)" : "rgba(255, 255, 255, 0.96)",
        );
        map.setPaintProperty(layerId(id, "poi-symbol"), "text-halo-width", isSatellite ? 1.75 : 1.55);
      }
    }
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

    syncBasemapPoiVisibility();
    updateInteractivePaint(useSatellite);
    for (const overlay of overlays.values()) {
      updateOverlayPaint(overlay);
    }
  }

  function raiseInteractiveLayers() {
    for (const id of [
      HOVER_FILL_ID,
      HOVER_LINE_ID,
      HOVER_POINT_ID,
      HIGHLIGHT_FILL_ID,
      HIGHLIGHT_CASING_ID,
      HIGHLIGHT_LINE_ID,
      BUFFER_FILL_ID,
      BUFFER_CASING_ID,
      BUFFER_LINE_ID,
      BUFFER_CENTER_ID,
      BUFFER_LABEL_ID,
      ...RESEARCH_LAYERS,
    ]) {
      if (map.getLayer(id)) map.moveLayer(id, labelLayer);
    }
  }

  const pickable = () =>
    [...layerOwners.keys()].filter((layer) => {
      if (layer.endsWith("-heatmap")) return false;
      return Boolean(map.getLayer(layer)) && (overlays.get(layerOwners.get(layer) ?? "")?.opacity ?? 0) > 0;
    });

  function renderExternalHover() {
    const source = map.getSource<GeoJSONSource>(HOVER_SOURCE_ID);
    if (!externalHoverFeature) {
      hoverPopup.remove();
      source?.setData(EMPTY_COLLECTION);
      return;
    }
    source?.setData({ type: "FeatureCollection", features: [externalHoverFeature] });
    if (
      externalHoverFeature.geometry?.type === "Point" &&
      typeof externalHoverFeature.geometry.coordinates[0] === "number" &&
      typeof externalHoverFeature.geometry.coordinates[1] === "number"
    ) {
      const coords: [number, number] = [
        externalHoverFeature.geometry.coordinates[0],
        externalHoverFeature.geometry.coordinates[1],
      ];
      const label = document.createElement("div");
      label.className = "gis-hover-label";
      const strong = document.createElement("strong");
      strong.textContent = featureName(externalHoverFeature);
      label.appendChild(strong);
      const subtitle = formatFeatureSubtitle("poi", externalHoverFeature);
      if (subtitle) {
        const sub = document.createElement("span");
        sub.textContent = subtitle;
        label.appendChild(sub);
      }
      hoverPopup.setLngLat(coords).setDOMContent(label).addTo(map);
    } else {
      hoverPopup.remove();
    }
  }

  function clearHover() {
    if (pointPickMode) {
      hoveredKey = null;
      hoverPopup.remove();
      map.getCanvas().style.cursor = "crosshair";
      return;
    }
    if (hoveredKey === null) return;
    hoveredKey = null;
    map.getCanvas().style.cursor = "";
    renderExternalHover();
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
    // Keep generous hit tolerance for point markers, cluster circles/labels, and standalone LineString features.
    if (
      firstBoxHit.layer?.type === "circle" ||
      firstBoxHit.layer?.type === "symbol" ||
      firstBoxHit.layer?.id.endsWith("-line")
    ) {
      return firstBoxHit;
    }
    // For polygon borders/fills (provinces, communes, H3), prefer the exact fill containing the pointer.
    const exactHits = map.queryRenderedFeatures([x, y], { layers });
    // A transparent administrative fill can sit above the visible metric after reordering.
    const exactFill = exactHits.find((candidate) =>
      candidate.layer?.type === "fill" && !overlays.get(layerOwners.get(candidate.layer.id) ?? "")?.outlineOnly,
    );
    return exactFill ?? exactHits[0] ?? firstBoxHit;
  }

  function formatHoverSubtitle(ownerId: string, feature: Feature): string {
    const overlay = overlays.get(ownerId);
    return formatFeatureSubtitle(overlay?.kind, feature, {
      h3Unit: overlay?.choropleth?.unit,
      choropleth: overlay?.choropleth,
    });
  }

  function handleMouseMove(event: MapMouseEvent) {
    if (pointPickMode) {
      map.getCanvas().style.cursor = "crosshair";
      map.getSource<GeoJSONSource>(HOVER_SOURCE_ID)?.setData(EMPTY_COLLECTION);
      const hit = pickTopHit(event, 4);
      const ownerId = hit?.layer && layerOwners.get(hit.layer.id);
      let hitContext: string | null = null;
      if (hit && ownerId && typeof hit.properties?.cluster_id !== "number") {
        const resolved = resolveHitFeature(ownerId, hit);
        const name = featureName(resolved).trim();
        if (name && name !== "Đối tượng bản đồ") {
          hitContext = name;
        }
      }
      const label = document.createElement("div");
      label.className = "gis-hover-label";
      const strong = document.createElement("strong");
      strong.textContent = hitContext ? `Chấm tâm · ${hitContext}` : "Bấm để chấm tâm khảo sát";
      label.appendChild(strong);
      const sub = document.createElement("span");
      sub.textContent = `${event.lngLat.lat.toFixed(5)}° N, ${event.lngLat.lng.toFixed(5)}° E`;
      label.appendChild(sub);
      hoverPopup.setLngLat(event.lngLat).setDOMContent(label).addTo(map);
      return;
    }

    const hit = pickTopHit(event, 3);
    const ownerId = hit?.layer && layerOwners.get(hit.layer.id);
    if (!hit || !ownerId) {
      clearHover();
      return;
    }

    map.getCanvas().style.cursor = "pointer";
    const clusterCount =
      typeof hit.properties?.point_count === "number" && Number.isFinite(hit.properties.point_count)
        ? hit.properties.point_count
        : null;

    if (clusterCount !== null) {
      const ownerOverlay = overlays.get(ownerId);
      const isSampleLimited = Boolean(ownerOverlay?.limited);
      const clusterKey = `${ownerId}:cluster:${String(hit.properties?.cluster_id ?? hit.id ?? clusterCount)}:${isSampleLimited ? "lim" : "all"}`;
      if (clusterKey !== hoveredKey) {
        hoveredKey = clusterKey;
        const label = document.createElement("div");
        label.className = "gis-hover-label";
        const strong = document.createElement("strong");
        strong.textContent = isSampleLimited
          ? `Cụm ${clusterNumberFormat.format(clusterCount)}+ địa điểm (mẫu hiển thị)`
          : `Cụm ${clusterNumberFormat.format(clusterCount)} địa điểm`;
        label.appendChild(strong);

        const categoryCounts = POI_LEGEND_CATEGORIES.map((entry, idx) => {
          const raw = hit.properties?.[`c${idx}`];
          const count = typeof raw === "number" && Number.isFinite(raw) ? raw : 0;
          return { label: entry.label, color: entry.color, count };
        })
          .filter((item) => item.count > 0)
          .sort((a, b) => b.count - a.count)
          .slice(0, 3);

        if (categoryCounts.length > 0) {
          const mixRow = document.createElement("div");
          mixRow.className = "gis-hover-breakdown";
          for (const item of categoryCounts) {
            const chip = document.createElement("span");
            chip.className = "gis-hover-breakdown-chip";
            const dot = document.createElement("i");
            dot.style.backgroundColor = item.color;
            chip.appendChild(dot);
            chip.appendChild(document.createTextNode(`${item.label} (${clusterNumberFormat.format(item.count)})`));
            mixRow.appendChild(chip);
          }
          label.appendChild(mixRow);
        }

        const sub = document.createElement("span");
        sub.textContent = isSampleLimited
          ? "Bấm để phóng gần và xem đầy đủ điểm"
          : "Bấm để phóng gần và tách điểm";
        label.appendChild(sub);
        hoverPopup.setLngLat(event.lngLat).setDOMContent(label).addTo(map);
        map.getSource<GeoJSONSource>(HOVER_SOURCE_ID)?.setData(EMPTY_COLLECTION);
      } else {
        hoverPopup.setLngLat(event.lngLat);
      }
      return;
    }

    const resolved = resolveHitFeature(ownerId, hit);
    const scale = overlays.get(ownerId)?.choropleth;
    const key = `${ownerId}:${String(resolved.id ?? featureName(resolved))}:${scale?.property}:${scale?.contextLabel}`;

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
        const ownerKind = overlays.get(ownerId)?.kind;
        if (ownerKind === "poi" && typeof resolved.properties?.category === "string") {
          const dot = document.createElement("i");
          dot.className = "gis-hover-inline-dot";
          dot.style.backgroundColor = poiCategoryColor(resolved.properties.category);
          sub.appendChild(dot);
        }
        sub.appendChild(document.createTextNode(subtitle));
        label.appendChild(sub);
      }
      hoverPopup.setLngLat(event.lngLat).setDOMContent(label).addTo(map);

      const source = map.getSource<GeoJSONSource>(HOVER_SOURCE_ID);
      if (source && resolved.geometry) {
        const hover = scale?.quantiles
          ? { ...resolved, properties: { ...resolved.properties, _outlineOnly: true } }
          : resolved;
        source.setData({ type: "FeatureCollection", features: [hover] });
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
        if (pointPickMode) return;
        coincidentPopup.remove();
        const hit = pickTopHit(event, 5);
        const id = hit?.layer && layerOwners.get(hit.layer.id);
        if (!hit || !id) {
          listener(null);
          return;
        }
        const clusterId =
          typeof hit.properties?.cluster_id === "number" && Number.isFinite(hit.properties.cluster_id)
            ? hit.properties.cluster_id
            : null;
        if (clusterId !== null) {
          const clusterCenter: [number, number] =
            hit.geometry?.type === "Point" &&
            Array.isArray(hit.geometry.coordinates) &&
            typeof hit.geometry.coordinates[0] === "number" &&
            typeof hit.geometry.coordinates[1] === "number"
              ? [hit.geometry.coordinates[0], hit.geometry.coordinates[1]]
              : [event.lngLat.lng, event.lngLat.lat];
          const geoSource = map.getSource<GeoJSONSource>(sourceId(id));
          if (geoSource && typeof geoSource.getClusterExpansionZoom === "function") {
            geoSource.getClusterExpansionZoom(clusterId, (_err, expansionZoom) => {
              const targetZoom =
                typeof expansionZoom === "number" && Number.isFinite(expansionZoom)
                  ? Math.min(expansionZoom, 17)
                  : Math.min(map.getZoom() + 2, 16);
              clearHover();
              map.easeTo({ center: clusterCenter, zoom: targetZoom, duration: 420 });
            });
          } else {
            clearHover();
            map.easeTo({ center: clusterCenter, zoom: Math.min(map.getZoom() + 2, 16), duration: 420 });
          }
          return;
        }
        const feature = resolveHitFeature(id, hit);
        const pointAt: [number, number] =
          feature.geometry?.type === "Point" &&
          typeof feature.geometry.coordinates[0] === "number" &&
          typeof feature.geometry.coordinates[1] === "number"
            ? [feature.geometry.coordinates[0], feature.geometry.coordinates[1]]
            : [event.lngLat.lng, event.lngLat.lat];

        const ownerOverlay = overlays.get(id);
        if ((ownerOverlay?.kind === "poi" || ownerOverlay?.kind === "enterprise" || ownerOverlay?.kind === "transport") && map.getZoom() >= 14.2) {
          const poiHitLayers = [layerId(id, "point"), layerId(id, "poi-symbol")].filter((lid) =>
            Boolean(map.getLayer(lid)),
          );
          if (poiHitLayers.length > 0) {
            const { x, y } = event.point;
            const anchorPx = map.project(pointAt);
            const rawCandidates = map.queryRenderedFeatures(
              [
                [x - 7, y - 7],
                [x + 7, y + 7],
              ],
              { layers: poiHitLayers },
            );
            const uniqueCoincident: { feature: Feature; at: [number, number] }[] = [];
            const seenKeys = new Set<string>();

            for (const candidate of rawCandidates) {
              if (typeof candidate.properties?.cluster_id === "number") continue;
              const resolvedCandidate = resolveHitFeature(id, candidate);
              if (
                resolvedCandidate.geometry?.type !== "Point" ||
                typeof resolvedCandidate.geometry.coordinates[0] !== "number" ||
                typeof resolvedCandidate.geometry.coordinates[1] !== "number"
              ) {
                continue;
              }
              const coords: [number, number] = [
                resolvedCandidate.geometry.coordinates[0],
                resolvedCandidate.geometry.coordinates[1],
              ];
              const candidatePx = map.project(coords);
              if (Math.hypot(candidatePx.x - anchorPx.x, candidatePx.y - anchorPx.y) > 10) continue;

              const dedupKey = String(
                resolvedCandidate.id ?? `${featureName(resolvedCandidate)}:${coords[0]}:${coords[1]}`,
              );
              if (seenKeys.has(dedupKey)) continue;
              seenKeys.add(dedupKey);
              uniqueCoincident.push({ feature: resolvedCandidate, at: coords });
            }

            if (uniqueCoincident.length > 1) {
              clearHover();
              const wrap = document.createElement("div");
              wrap.className = "gis-coincident-card";
              const header = document.createElement("div");
              header.className = "gis-coincident-header";
              header.textContent = `${clusterNumberFormat.format(uniqueCoincident.length)} địa điểm cùng vị trí`;
              wrap.appendChild(header);

              const list = document.createElement("div");
              list.className = "gis-coincident-list";
              for (const entry of uniqueCoincident.slice(0, 14)) {
                const btn = document.createElement("button");
                btn.type = "button";
                btn.className = "gis-coincident-item";
                const cat =
                  typeof entry.feature.properties?.category === "string"
                    ? entry.feature.properties.category
                    : null;
                const dot = document.createElement("i");
                dot.style.backgroundColor = ownerOverlay.kind === "poi" ? poiCategoryColor(cat) : ownerOverlay.color;
                btn.appendChild(dot);

                const meta = document.createElement("span");
                meta.className = "gis-coincident-meta";
                const nameEl = document.createElement("strong");
                nameEl.textContent = featureName(entry.feature);
                meta.appendChild(nameEl);
                if (cat) {
                  const catEl = document.createElement("small");
                  catEl.textContent = cat;
                  meta.appendChild(catEl);
                }
                btn.appendChild(meta);
                btn.addEventListener("click", () => {
                  coincidentPopup.remove();
                  listener({ layerId: id, feature: entry.feature, at: entry.at });
                });
                list.appendChild(btn);
              }
              wrap.appendChild(list);
              coincidentPopup.setLngLat(pointAt).setDOMContent(wrap).addTo(map);
              return;
            }
          }
        }

        listener({ layerId: id, feature, at: pointAt });
      }
      map.on("click", clicked);
      return () => {
        map.off("click", clicked);
      };
    },
    onPickPoint(listener) {
      function picked(event: MapMouseEvent) {
        if (!pointPickMode) return;
        coincidentPopup.remove();
        hoverPopup.remove();
        let suggestedLabel: string | null = null;
        const hit = pickTopHit(event, 5);
        const ownerId = hit?.layer && layerOwners.get(hit.layer.id);
        if (hit && ownerId && typeof hit.properties?.cluster_id !== "number") {
          const ownerKind = overlays.get(ownerId)?.kind;
          const resolved = resolveHitFeature(ownerId, hit);
          const rawName = featureName(resolved).trim();
          if (rawName && rawName !== "Đối tượng bản đồ") {
            if (ownerKind === "poi" || ownerKind === "custom") {
              suggestedLabel = rawName;
            } else if (ownerKind === "admin" || ownerKind === "demographics") {
              suggestedLabel = `Điểm tại ${rawName}`;
            }
          }
        }
        listener({
          at: [Number(event.lngLat.lng.toFixed(6)), Number(event.lngLat.lat.toFixed(6))],
          suggestedLabel,
        });
      }
      map.on("click", picked);
      return () => {
        map.off("click", picked);
      };
    },
    onBasemapError(listener) {
      basemapErrorListeners.add(listener);
      listener(basemapFailed);
      return () => {
        basemapErrorListeners.delete(listener);
      };
    },
    setPointPickMode(active) {
      pointPickMode = active;
      if (active) {
        coincidentPopup.remove();
        hoveredKey = null;
        map.getSource<GeoJSONSource>(HOVER_SOURCE_ID)?.setData(EMPTY_COLLECTION);
        map.getCanvas().style.cursor = "crosshair";
      } else {
        hoveredKey = null;
        hoverPopup.remove();
        map.getCanvas().style.cursor = "";
        renderExternalHover();
      }
    },
    setBasemapMode(mode) {
      if (mode === currentBasemapMode) return;
      applyBasemapMode(mode);
    },
    showRoads(onStatus) {
      removeRoads = showHanoiRoads(map, firstOverlayId(), fallbackBasemap, onStatus);
      return () => {
        removeRoads?.();
        removeRoads = undefined;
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
        if (
          previous &&
          (previous.color === color || kind === "demographics") &&
          previous.kind === kind &&
          previous.poiMode === overlay.poiMode
        ) {
          if (previous.data !== data) {
            map.getSource<GeoJSONSource>(source)?.setData(prepareSourceData(overlay));
          }
          if (
            !sameChoropleth(previous.choropleth, overlay.choropleth) ||
            previous.opacity !== opacity ||
            previous.outlineOnly !== overlay.outlineOnly
          ) {
            updateOverlayPaint(overlay);
          }
        } else {
          if (previous) removeOverlay(id);
          const sourceData = prepareSourceData(overlay);
          const isPoi = kind === "poi";
          const clusteredPoints = isPoi || kind === "enterprise" || kind === "transport";
          const isPoiHeatmap = isPoi && overlay.poiMode === "heatmap";
          const isPolygonGrid = kind === "admin" || kind === "demographics" || kind === "h3";
          map.addSource(
            source,
            clusteredPoints && !isPoiHeatmap
              ? {
                  type: "geojson",
                  data: sourceData,
                  maxzoom: 16,
                  tolerance: 0.35,
                  cluster: true,
                  clusterMaxZoom: !isPoi && fallbackBasemap ? 12 : 14,
                  clusterRadius: 44,
                  ...(isPoi ? { clusterProperties: buildPoiClusterProperties() } : fallbackBasemap ? {
                    attribution: '<a href="https://www.openstreetmap.org/copyright">© OpenStreetMap</a>',
                  } : {}),
                }
              : isPoi
                ? {
                    type: "geojson",
                    data: sourceData,
                    maxzoom: 16,
                    tolerance: 0.35,
                  }
                : {
                    type: "geojson",
                    data: sourceData,
                    maxzoom: isPolygonGrid ? 14 : 16,
                    tolerance: kind === "h3" ? 0.15 : 0.3,
                  },
          );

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
              layout: kind === "custom" ? { "line-join": "round", "line-cap": "round" } : {},
              paint: {
                "line-color":
                  kind === "admin"
                    ? isSatellite
                      ? "#f8fafc"
                      : ADMIN_EDGE_COLOR
                    : kind === "h3"
                      ? isSatellite
                        ? "rgba(255, 255, 255, 0.55)"
                        : "#0d7a64"
                      : kind === "demographics" && isSatellite ? buildFillColor(overlay) : color,
                "line-offset": kind === "demographics" && isSatellite ? -2 : 0,
                "line-width":
                  kind === "demographics" ? (isSatellite ? 3 : 1) :
                  kind === "admin" ? adminEdgeWidth() : kind === "h3" ? h3EdgeWidth() : kind === "custom" ? CUSTOM_EDGE_WIDTH : 1.3,
                "line-opacity":
                  (kind === "admin" ? 0.92 : kind === "h3" ? (isSatellite ? 0.46 : 0.34) : kind === "custom" || (kind === "demographics" && isSatellite) ? 1 : 0.78) * opacity,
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
              layout: kind === "custom" ? { "line-join": "round", "line-cap": "round" } : {},
              paint: {
                "line-color": color,
                "line-width": kind === "custom" ? CUSTOM_LINE_WIDTH : 2.2,
                "line-opacity": opacity,
                "line-opacity-transition": NO_TRANSITION,
              },
            },
            labelLayer,
          );

          if (isPoiHeatmap) {
            map.addLayer(
              {
                id: layerId(id, "heatmap"),
                source,
                type: "heatmap",
                maxzoom: 17.5,
                filter: ["==", "$type", "Point"],
                paint: {
                  "heatmap-weight": 1,
                  "heatmap-intensity": [
                    "interpolate",
                    ["linear"],
                    ["zoom"],
                    5,
                    0.55,
                    10,
                    1.0,
                    14,
                    1.55,
                    16.5,
                    2.0,
                  ] as unknown as ExpressionSpecification,
                  "heatmap-radius": [
                    "interpolate",
                    ["linear"],
                    ["zoom"],
                    5,
                    10,
                    9,
                    16,
                    12,
                    24,
                    15,
                    32,
                    17,
                    38,
                  ] as unknown as ExpressionSpecification,
                  "heatmap-color": buildPoiHeatmapColor(isSatellite),
                  "heatmap-opacity": [
                    "interpolate",
                    ["linear"],
                    ["zoom"],
                    14.4,
                    0.88 * opacity,
                    17,
                    0.22 * opacity,
                  ] as unknown as ExpressionSpecification,
                  "heatmap-opacity-transition": NO_TRANSITION,
                },
              },
              labelLayer,
            );
          } else if (clusteredPoints) {
            map.addLayer(
              {
                id: layerId(id, "cluster"),
                source,
                type: "circle",
                filter: ["has", "point_count"],
                paint: {
                  "circle-color": isPoi ? buildPoiClusterColor(color) : color,
                  "circle-radius": [
                    "step",
                    ["get", "point_count"],
                    13.5,
                    25,
                    17,
                    100,
                    20.5,
                    350,
                    24,
                  ] as unknown as ExpressionSpecification,
                  "circle-opacity": 0.92 * opacity,
                  "circle-opacity-transition": NO_TRANSITION,
                  "circle-stroke-width": 2.5,
                  "circle-stroke-color": "rgba(255, 255, 255, 0.95)",
                  "circle-stroke-opacity": opacity,
                  "circle-stroke-opacity-transition": NO_TRANSITION,
                },
              },
              labelLayer,
            );

            if (clusterTextFont) {
              map.addLayer(
                {
                  id: layerId(id, "cluster-count"),
                  source,
                  type: "symbol",
                  filter: ["has", "point_count"],
                  layout: {
                    "text-field": "{point_count_abbreviated}",
                    "text-font": clusterTextFont,
                    "text-size": 11,
                    "text-allow-overlap": true,
                  },
                  paint: {
                    "text-color": "#ffffff",
                    "text-halo-color": "rgba(15, 23, 42, 0.35)",
                    "text-halo-width": 0.9,
                    "text-opacity": opacity,
                    "text-opacity-transition": NO_TRANSITION,
                  },
                },
                labelLayer,
              );
            }
          }

          map.addLayer(
            {
              id: layerId(id, "point"),
              source,
              type: "circle",
              ...(isPoiHeatmap ? { minzoom: 13.8 } : {}),
              filter: clusteredPoints ? ["all", ["==", "$type", "Point"], ["!has", "point_count"]] : ["==", "$type", "Point"],
              paint: {
                "circle-color": isPoi ? buildPoiCircleColor(color) : color,
                "circle-radius": isPoi
                  ? (["interpolate", ["linear"], ["zoom"], 6, 3.8, 11, 4.9, 15, 5.8, 18, 6.4] as unknown as ExpressionSpecification)
                  : kind === "custom"
                    ? CUSTOM_POINT_RADIUS
                    : (["interpolate", ["linear"], ["zoom"], 4, 3, 8, 4.5, 13, 7] as unknown as ExpressionSpecification),
                "circle-opacity": isPoiHeatmap
                  ? (["interpolate", ["linear"], ["zoom"], 13.8, 0, 15.2, opacity] as unknown as ExpressionSpecification)
                  : opacity,
                "circle-opacity-transition": NO_TRANSITION,
                "circle-stroke-width": clusteredPoints
                  ? (isSatellite ? 1.8 : 1.5)
                  : kind === "custom"
                    ? CUSTOM_POINT_STROKE_WIDTH
                    : isSatellite ? 1.6 : 1,
                "circle-stroke-color": clusteredPoints || kind === "custom" ? "#ffffff" : isSatellite ? "#ffffff" : "#1a2233",
                "circle-stroke-opacity": isPoiHeatmap
                  ? (["interpolate", ["linear"], ["zoom"], 13.8, 0, 15.2, opacity] as unknown as ExpressionSpecification)
                  : opacity,
                "circle-stroke-opacity-transition": NO_TRANSITION,
              },
            },
            labelLayer,
          );

          if (kind === "custom") {
            ensureCustomPinIcon(map, color);
            map.addLayer(
              {
                id: layerId(id, "pin"),
                source,
                type: "symbol",
                filter: ["==", "$type", "Point"],
                layout: {
                  "icon-image": customPinId(color),
                  "icon-size": CUSTOM_PIN_SIZE,
                  "icon-anchor": "bottom",
                  "icon-offset": [0, 4.5],
                  "icon-allow-overlap": true,
                  "icon-ignore-placement": true,
                },
                paint: {
                  "icon-opacity": opacity,
                  "icon-opacity-transition": NO_TRANSITION,
                },
              },
              labelLayer,
            );
          }

          if (isPoi) {
            ensurePoiCategoryIcons(map);
            map.addLayer(
              {
                id: layerId(id, "poi-symbol"),
                source,
                type: "symbol",
                minzoom: 15,
                filter: ["all", ["==", "$type", "Point"], ["!has", "point_count"]],
                layout: {
                  "icon-image": buildPoiIconImageExpr(),
                  "icon-size": [
                    "interpolate",
                    ["linear"],
                    ["zoom"],
                    15,
                    0.78,
                    16.5,
                    0.92,
                    18,
                    1.04,
                  ] as unknown as ExpressionSpecification,
                  "icon-allow-overlap": [
                    "step",
                    ["zoom"],
                    false,
                    16.4,
                    true,
                  ] as unknown as ExpressionSpecification,
                  "icon-padding": 1,
                  ...(clusterTextFont
                    ? {
                        "text-field": [
                          "step",
                          ["zoom"],
                          "",
                          16.2,
                          ["coalesce", ["get", "name"], ""],
                        ] as unknown as ExpressionSpecification,
                        "text-font": clusterTextFont,
                        "text-size": [
                          "interpolate",
                          ["linear"],
                          ["zoom"],
                          16.2,
                          10.5,
                          18,
                          11.75,
                        ] as unknown as ExpressionSpecification,
                        "text-variable-anchor": ["left", "right", "top", "bottom"],
                        "text-radial-offset": 0.92,
                        "text-justify": "auto",
                        "text-max-width": 11,
                        "text-optional": true,
                        "text-allow-overlap": false,
                        "text-padding": 2,
                      }
                    : {}),
                },
                paint: {
                  "icon-opacity": opacity,
                  "icon-opacity-transition": NO_TRANSITION,
                  ...(clusterTextFont
                    ? {
                        "text-color": isSatellite ? "#ffffff" : "#0f2536",
                        "text-halo-color": isSatellite
                          ? "rgba(15, 23, 42, 0.92)"
                          : "rgba(255, 255, 255, 0.96)",
                        "text-halo-width": isSatellite ? 1.75 : 1.55,
                        "text-halo-blur": 0.35,
                        "text-opacity": opacity,
                        "text-opacity-transition": NO_TRANSITION,
                      }
                    : {}),
                },
              },
              labelLayer,
            );
          }

          for (const shape of SHAPE_NAMES) {
            const lid = layerId(id, shape);
            if (map.getLayer(lid)) layerOwners.set(lid, id);
          }
        }
        overlays.set(id, overlay);
      }

      if (nextOrder.some((id, index) => id !== currentOrder[index]) || nextOrder.length !== currentOrder.length) {
        for (const overlay of nextOverlays) {
          for (const shape of SHAPE_NAMES) {
            const lid = layerId(overlay.id, shape);
            if (map.getLayer(lid)) map.moveLayer(lid, labelLayer);
          }
        }
      }
      syncBasemapPoiVisibility();
      raiseInteractiveLayers();
      currentOrder = nextOrder;
    },
    setHighlight(feature) {
      const source = map.getSource<GeoJSONSource>(HIGHLIGHT_SOURCE_ID);
      if (!source) return;
      source.setData(feature ? { type: "FeatureCollection", features: [feature] } : EMPTY_COLLECTION);
      raiseInteractiveLayers();
    },
    setExternalHover(feature) {
      externalHoverFeature = feature;
      if (hoveredKey === null) {
        renderExternalHover();
      }
    },
    setResearch(data) {
      for (const { marker } of ranks.splice(0)) marker.remove();
      if (data) {
        for (const { geometry, properties } of data.features) {
          if (geometry.type !== "Point" || properties?.kind !== "rank") continue;
          const element = document.createElement("span");
          element.style.pointerEvents = "none";
          element.setAttribute("aria-hidden", "true");
          const badge = document.createElement("span");
          badge.className = "gis-research-rank";
          badge.dataset.rank = badge.textContent = String(properties.label);
          if (typeof properties.focusLabel === "string") {
            element.className = "gis-ai-site-marker";
            badge.dataset.focusLabel = properties.focusLabel;
          }
          const leader = document.createElement("span");
          leader.className = "gis-research-leader";
          element.append(leader, badge);
          const [lng, lat] = geometry.coordinates;
          const marker = new MapMarker({ element, anchor: "center" }).setLngLat([lng!, lat!]).addTo(map);
          ranks.push({ marker, badge, leader });
        }
        placeRanks();
      }
      map.getSource<GeoJSONSource>(RESEARCH_SOURCE)?.setData(data ?? EMPTY_COLLECTION);
      raiseInteractiveLayers();
    },
    setBufferZone(zone) {
      const source = map.getSource<GeoJSONSource>(BUFFER_SOURCE_ID);
      if (!source) return;
      source.setData(zone ? createBufferFeatures(zone) : EMPTY_COLLECTION);
      raiseInteractiveLayers();
    },
    showSelection(selection) {
      coincidentPopup.remove();
      popup.remove();
      pin.remove();
      if (!selection) return;
      const props = selection.feature.properties ?? {};
      const category = typeof props.category === "string" && props.category.trim() ? props.category.trim() : null;
      const pinColor = category ? poiCategoryColor(category) : "var(--gis-accent)";
      pin.getElement().style.setProperty("--gis-pin-color", pinColor);

      const card = document.createElement("div");
      card.className = "gis-selection-label";
      const title = document.createElement("strong");
      title.textContent = featureName(selection.feature);
      card.appendChild(title);

      const ownerOverlay = overlays.get(selection.layerId);
      const subtitle = formatFeatureSubtitle(ownerOverlay?.kind ?? (category ? "poi" : undefined), selection.feature, {
        h3Unit: ownerOverlay?.choropleth?.unit,
        choropleth: ownerOverlay?.choropleth,
      });
      if (subtitle) {
        const sub = document.createElement("span");
        sub.className = "gis-selection-sub";
        if (category) {
          const dot = document.createElement("i");
          dot.style.backgroundColor = pinColor;
          sub.appendChild(dot);
        }
        sub.appendChild(document.createTextNode(subtitle));
        card.appendChild(sub);
      }

      popup.setLngLat(selection.at).setDOMContent(card).addTo(map);
      pin.setLngLat(selection.at).addTo(map);
    },
    focus(selection) {
      map.easeTo({ center: selection.at, duration: 400 }, PROGRAMMATIC_CAMERA_EVENT);
    },
    flyTo(center, zoom, padding) {
      const targetZoom = zoom ?? Math.max(map.getZoom(), 11);
      clearHover();
      map.easeTo(
        {
          center,
          zoom: targetZoom,
          padding,
          retainPadding: false,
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
        HANOI_BOUNDS,
        { padding: options?.padding ?? VIEW_PADDING, duration: options?.duration ?? 400 },
        PROGRAMMATIC_CAMERA_EVENT,
      );
    },
    destroy: () => {
      removeRoads?.();
      removeRoads = undefined;
      map.off("mousemove", handleMouseMove);
      map.off("mouseout", clearHover);
      map.off("dragstart", clearHover);
      map.off("zoomstart", clearHover);
      map.off("error", handleMapError);
      map.off("sourcedata", handleSourceData);
      basemapErrorListeners.clear();
      coincidentPopup.remove();
      hoverPopup.remove();
      popup.remove();
      pin.remove();
      map.off("move", placeRanks);
      for (const { marker } of ranks) marker.remove();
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
      bounds: HANOI_BOUNDS,
      fitBoundsOptions: { padding: VIEW_PADDING },
      minZoom: 3,
      maxZoom: fallbackBasemap ? 14 : 20,
      renderWorldCopies: false,
      maxBounds: HANOI_MAX_BOUNDS,
      refreshExpiredTiles: false,
      minTileCacheSize: 120,
      maxTileCacheSize: 600,
      fadeDuration: 120,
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
        "Bản đồ tương tác Hà Nội. Dùng phím mũi tên để di chuyển và phím cộng hoặc trừ để thu phóng.",
      );
    try {
      await waitForMap(map, signal);
    } catch (error) {
      map.remove();
      throw error;
    }

    if (fallbackBasemap) {
      for (const { text, at, type } of regionalLabels) {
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
    const coincidentPopup = new Popup({
      closeButton: true,
      closeOnClick: true,
      focusAfterOpen: false,
      offset: 14,
      maxWidth: "268px",
      className: "gis-popup gis-coincident-popup",
    });
    const selectionPin = document.createElement("span");
    selectionPin.className = "gis-selection-pin";
    selectionPin.setAttribute("aria-hidden", "true");
    return makeController(
      map,
      popup,
      hoverPopup,
      coincidentPopup,
      new Marker({ element: selectionPin, anchor: "center" }),
      Marker,
      fallbackBasemap,
    );
  },
};
