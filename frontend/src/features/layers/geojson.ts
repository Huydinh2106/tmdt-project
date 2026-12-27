import type { Feature, FeatureCollection, Geometry, Position } from "geojson";
import { defaultH3Metrics } from "@/features/h3/types";
import type { LngLatBoundsTuple, MapChoroplethScale } from "@/features/map/types/map-provider";
import { adminLevelLabel } from "@/features/map/types/workspace-contracts";
import type { LayerDefinition } from "./catalog";

const numberFormat = new Intl.NumberFormat("vi-VN");

export function searchText(value: string) {
  return value.toLocaleLowerCase("vi").normalize("NFD").replace(/\p{Diacritic}/gu, "").replaceAll("đ", "d");
}

export function property(feature: Feature, key: string) {
  const value: unknown = feature.properties?.[key];
  return typeof value === "string" ? value : "";
}

function formatH3FeatureTitle(feature: Feature): string {
  const props = feature.properties ?? {};
  const h3Index = property(feature, "h3Index");
  const res = typeof props.resolution === "number" && Number.isFinite(props.resolution) ? props.resolution : null;
  const metricVal =
    typeof props.metricValue === "number" && Number.isFinite(props.metricValue) ? props.metricValue : null;
  const metricKey = typeof props.metricKey === "string" && props.metricKey ? props.metricKey : "poiCount";
  const metricDef = defaultH3Metrics.find(({ key }) => key === metricKey) ?? defaultH3Metrics[0];
  const cellLabel = res !== null ? `Ô H3 cấp ${res}` : "Ô lưới H3";

  if (metricVal !== null) {
    return `${numberFormat.format(metricVal)} ${metricDef.unit} · ${cellLabel}`;
  }
  return h3Index ? `${cellLabel} (${h3Index.slice(0, 7)}…)` : cellLabel;
}

export function featureName(feature: Feature) {
  const explicitName = property(feature, "name");
  if (explicitName) return explicitName;
  if (property(feature, "h3Index")) return formatH3FeatureTitle(feature);
  return "Đối tượng địa lý";
}

export function formatFeatureSubtitle(
  kind: LayerDefinition["kind"] | undefined,
  feature: Feature,
  options?: { includeAdminLevel?: boolean; h3Unit?: string; choropleth?: MapChoroplethScale },
): string {
  const props = feature.properties ?? {};
  if (kind === "enterprise") {
    return [property(feature, "siteType"), property(feature, "adminUnitName")].filter(Boolean).join(" · ");
  }
  if (kind === "poi" || kind === "transport") {
    const category = typeof props.category === "string" ? props.category : "";
    const adminName = typeof props.adminUnitName === "string" ? props.adminUnitName : "";
    return [category, adminName].filter(Boolean).join(" · ");
  }
  if (kind === "h3") {
    const period = typeof props.periodStart === "string" && props.periodStart ? `Kỳ ${props.periodStart}` : "";
    const h3Index = typeof props.h3Index === "string" && props.h3Index ? `Mã ${props.h3Index}` : "";
    const metricVal =
      typeof props.metricValue === "number" && Number.isFinite(props.metricValue) ? props.metricValue : null;
    if (metricVal === null) {
      return ["Chưa có dữ liệu", period, h3Index].filter(Boolean).join(" · ");
    }
    if (options?.h3Unit && options.h3Unit !== defaultH3Metrics[0].unit) {
      return [`${numberFormat.format(metricVal)} ${options.h3Unit}`, period, h3Index].filter(Boolean).join(" · ");
    }
    return [period, h3Index].filter(Boolean).join(" · ");
  }
  if (kind === "demographics") {
    const scale = options?.choropleth;
    const value = props[scale?.property ?? "population"];
    const text = typeof value === "number" && Number.isFinite(value)
      ? `${scale?.label ?? "Dân số"} ${numberFormat.format(value)} ${scale?.unit ?? "người"}`
      : "Chưa có số liệu";
    return [text, property(feature, "periodStart").slice(0, 4)].filter(Boolean).join(" · ");
  }
  if (kind === "admin" || kind === undefined) {
    const choro = options?.choropleth;
    const rawMetric = choro ? props[choro.property] : undefined;
    const metricVal = typeof rawMetric === "number" && Number.isFinite(rawMetric) ? rawMetric : null;
    const choroText =
      choro && metricVal !== null
        ? `${choro.label ? `${choro.label} ` : ""}${numberFormat.format(metricVal)}${choro.unit ? ` ${choro.unit}` : ""}`
        : "";
    const level =
      options?.includeAdminLevel && typeof props.level === "string" ? adminLevelLabel(props.level) : "";
    const code = typeof props.code === "string" && props.code ? `Mã ${props.code}` : "";
    const parent = typeof props.parentName === "string" ? props.parentName : "";
    return [choroText, level, code, parent].filter(Boolean).join(" · ");
  }
  return "";
}

type Bounds = [west: number, south: number, east: number, north: number];
const boundsCache = new WeakMap<Feature, Bounds>();

function visitPositions(geometry: Geometry, visit: (position: Position) => void) {
  switch (geometry.type) {
    case "Point":
      visit(geometry.coordinates);
      break;
    case "MultiPoint":
    case "LineString":
      geometry.coordinates.forEach(visit);
      break;
    case "Polygon":
    case "MultiLineString":
      geometry.coordinates.forEach((line) => line.forEach(visit));
      break;
    case "MultiPolygon":
      geometry.coordinates.forEach((polygon) => polygon.forEach((line) => line.forEach(visit)));
      break;
    case "GeometryCollection":
      geometry.geometries.forEach((part) => visitPositions(part, visit));
  }
}

function featureBounds(feature: Feature): Bounds {
  const cached = boundsCache.get(feature);
  if (cached) return cached;
  const bounds: Bounds = [Infinity, Infinity, -Infinity, -Infinity];
  if (feature.geometry) {
    visitPositions(feature.geometry, ([longitude, latitude]) => {
      bounds[0] = Math.min(bounds[0], longitude);
      bounds[1] = Math.min(bounds[1], latitude);
      bounds[2] = Math.max(bounds[2], longitude);
      bounds[3] = Math.max(bounds[3], latitude);
    });
  }
  boundsCache.set(feature, bounds);
  return bounds;
}

export function featureBoundsTuple(feature: Feature): LngLatBoundsTuple | null {
  const [west, south, east, north] = featureBounds(feature);
  return Number.isFinite(west) && Number.isFinite(south) && Number.isFinite(east) && Number.isFinite(north)
    ? [west, south, east, north]
    : null;
}

export function featureCenter(feature: Feature): [number, number] | null {
  const bounds = featureBoundsTuple(feature);
  return bounds ? [(bounds[0] + bounds[2]) / 2, (bounds[1] + bounds[3]) / 2] : null;
}

const geometryDepth: Partial<Record<string, number>> = {
  Point: 0,
  MultiPoint: 1,
  LineString: 1,
  MultiLineString: 2,
  Polygon: 2,
  MultiPolygon: 3,
};

function hasCoordinates(value: unknown, depth: number): boolean {
  if (!Array.isArray(value)) return false;
  if (depth > 0) return value.every((part) => hasCoordinates(part, depth - 1));
  return value.length >= 2 && value.every((number) => typeof number === "number" && Number.isFinite(number));
}

export function isGeometry(value: unknown): value is Geometry {
  if (!value || typeof value !== "object" || !("type" in value) || typeof value.type !== "string") return false;
  if (value.type === "GeometryCollection") {
    return "geometries" in value && Array.isArray(value.geometries) && value.geometries.every(isGeometry);
  }
  const depth = Object.hasOwn(geometryDepth, value.type) ? geometryDepth[value.type] : undefined;
  return depth !== undefined && "coordinates" in value && hasCoordinates(value.coordinates, depth);
}

function isFeature(value: unknown): value is Feature {
  return Boolean(
    value &&
      typeof value === "object" &&
      "type" in value &&
      value.type === "Feature" &&
      "geometry" in value &&
      isGeometry(value.geometry) &&
      "properties" in value &&
      (value.properties === null || (typeof value.properties === "object" && !Array.isArray(value.properties))) &&
      (!("id" in value) || typeof value.id === "string" || typeof value.id === "number"),
  );
}

export function isFeatureCollection(value: unknown): value is FeatureCollection {
  return Boolean(
    value &&
      typeof value === "object" &&
      "type" in value &&
      value.type === "FeatureCollection" &&
      "features" in value &&
      Array.isArray(value.features) &&
      value.features.every(isFeature),
  );
}
