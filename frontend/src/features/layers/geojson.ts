import type { Feature, FeatureCollection, Geometry, Position } from "geojson";
import type { GeographicFilters } from "@/stores/filter-store";
import type { MapViewport } from "@/features/map/types/map-provider";
import type { LayerDefinition } from "./catalog";

export function searchText(value: string) {
  return value.toLocaleLowerCase("vi").normalize("NFD").replace(/\p{Diacritic}/gu, "").replaceAll("đ", "d");
}

export function property(feature: Feature, key: string) {
  const value: unknown = feature.properties?.[key];
  return typeof value === "string" ? value : "";
}

export function featureName(feature: Feature) {
  return property(feature, "name") || property(feature, "h3Index") || "Đối tượng địa lý";
}

export function filterFeatures(data: FeatureCollection, kind: LayerDefinition["kind"], filters: GeographicFilters) {
  if (!filters.place && !filters.region && !filters.category) return data;

  const place = searchText(filters.place);
  return {
    ...data,
    features: data.features.filter((feature) => {
      const region = property(feature, "region");
      if (filters.region && region !== filters.region) return false;
      if (kind === "poi" && filters.category && property(feature, "category") !== filters.category) return false;
      if (!place) return true;
      return [featureName(feature), region, property(feature, "code")].some((value) => searchText(value).includes(place));
    }),
  };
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
  visitPositions(feature.geometry, ([longitude, latitude]) => {
    bounds[0] = Math.min(bounds[0], longitude);
    bounds[1] = Math.min(bounds[1], latitude);
    bounds[2] = Math.max(bounds[2], longitude);
    bounds[3] = Math.max(bounds[3], latitude);
  });
  boundsCache.set(feature, bounds);
  return bounds;
}

export function featureCenter(feature: Feature): [number, number] | null {
  const [west, south, east, north] = featureBounds(feature);
  return Number.isFinite(west) ? [(west + east) / 2, (south + north) / 2] : null;
}

export function inViewport(feature: Feature, viewport: MapViewport) {
  const [west, south, east, north] = featureBounds(feature);
  return east >= viewport.west && west <= viewport.east && north >= viewport.south && south <= viewport.north;
}

const geometryDepth: Partial<Record<string, number>> = {
  Point: 0, MultiPoint: 1, LineString: 1, MultiLineString: 2, Polygon: 2, MultiPolygon: 3,
};

function hasCoordinates(value: unknown, depth: number): boolean {
  if (!Array.isArray(value)) return false;
  if (depth > 0) return value.every((part) => hasCoordinates(part, depth - 1));
  return value.length >= 2 && value.every((number) => typeof number === "number" && Number.isFinite(number));
}

function isGeometry(value: unknown): value is Geometry {
  if (!value || typeof value !== "object" || !("type" in value) || typeof value.type !== "string") return false;
  if (value.type === "GeometryCollection") {
    return "geometries" in value && Array.isArray(value.geometries) && value.geometries.every(isGeometry);
  }
  const depth = Object.hasOwn(geometryDepth, value.type) ? geometryDepth[value.type] : undefined;
  return depth !== undefined && "coordinates" in value && hasCoordinates(value.coordinates, depth);
}

function isFeature(value: unknown): value is Feature {
  return Boolean(value && typeof value === "object" && "type" in value && value.type === "Feature"
    && "geometry" in value && isGeometry(value.geometry)
    && "properties" in value && (value.properties === null || (typeof value.properties === "object" && !Array.isArray(value.properties)))
    && (!("id" in value) || typeof value.id === "string" || typeof value.id === "number"));
}

export function isFeatureCollection(value: unknown): value is FeatureCollection {
  return Boolean(value && typeof value === "object" && "type" in value && value.type === "FeatureCollection"
    && "features" in value && Array.isArray(value.features) && value.features.every(isFeature));
}
