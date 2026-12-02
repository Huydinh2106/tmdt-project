import type { Feature, FeatureCollection, Geometry } from "geojson";

export const maxImportBytes = 10 * 1024 * 1024;
export const maxImportFeatures = 5000;

const geometryTypes = new Set([
  "Point", "MultiPoint", "LineString", "MultiLineString", "Polygon", "MultiPolygon", "GeometryCollection",
]);

export class GeoJsonImportError extends Error {}

function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isGeometry(value: unknown): value is Geometry {
  if (!isObject(value) || typeof value.type !== "string" || !geometryTypes.has(value.type)) return false;
  if (value.type === "GeometryCollection") return Array.isArray(value.geometries) && value.geometries.every(isGeometry);
  return Array.isArray(value.coordinates);
}

function checkPosition(position: unknown) {
  if (!Array.isArray(position) || position.length < 2) {
    throw new GeoJsonImportError("Toạ độ trong tệp không đúng định dạng GeoJSON.");
  }
  const [lng, lat] = position;
  if (typeof lng !== "number" || typeof lat !== "number" || !Number.isFinite(lng) || !Number.isFinite(lat)) {
    throw new GeoJsonImportError("Toạ độ trong tệp phải là số.");
  }
  if (lng < -180 || lng > 180 || lat < -90 || lat > 90) {
    throw new GeoJsonImportError("Toạ độ phải là kinh độ/vĩ độ WGS84 (EPSG:4326). Hãy chuyển hệ toạ độ trước khi nhập.");
  }
}

function checkCoordinates(value: unknown, depth: number) {
  if (!Array.isArray(value)) throw new GeoJsonImportError("Toạ độ trong tệp không đúng định dạng GeoJSON.");
  if (depth === 0) return checkPosition(value);
  value.forEach((child) => checkCoordinates(child, depth - 1));
}

const coordinateDepth: Record<string, number> = {
  Point: 0, MultiPoint: 1, LineString: 1, MultiLineString: 2, Polygon: 2, MultiPolygon: 3,
};

function checkGeometry(geometry: Geometry) {
  if (geometry.type === "GeometryCollection") geometry.geometries.forEach(checkGeometry);
  else checkCoordinates(geometry.coordinates, coordinateDepth[geometry.type]);
}

function toFeature(value: unknown): Feature {
  if (isObject(value) && value.type === "Feature" && isGeometry(value.geometry)) {
    return { type: "Feature", geometry: value.geometry, properties: isObject(value.properties) ? value.properties : {} };
  }
  throw new GeoJsonImportError("Mỗi đối tượng trong tệp phải là Feature có hình học hợp lệ.");
}

/** Accepts a FeatureCollection, a single Feature or a bare geometry and returns a FeatureCollection. */
export function parseGeoJson(text: string): FeatureCollection {
  let data: unknown;
  try {
    data = JSON.parse(text);
  } catch {
    throw new GeoJsonImportError("Tệp không phải JSON hợp lệ.");
  }

  let features: Feature[];
  if (isObject(data) && data.type === "FeatureCollection" && Array.isArray(data.features)) {
    features = data.features.map(toFeature);
  } else if (isObject(data) && data.type === "Feature") {
    features = [toFeature(data)];
  } else if (isGeometry(data)) {
    features = [{ type: "Feature", geometry: data, properties: {} }];
  } else {
    throw new GeoJsonImportError("Tệp phải là GeoJSON (FeatureCollection, Feature hoặc Geometry).");
  }

  if (features.length === 0) throw new GeoJsonImportError("Tệp không có đối tượng nào.");
  if (features.length > maxImportFeatures) {
    throw new GeoJsonImportError(`Tệp có ${features.length} đối tượng, vượt giới hạn ${maxImportFeatures}.`);
  }
  if (isObject(data) && isObject(data.crs)) {
    const name = isObject(data.crs.properties) ? String(data.crs.properties.name ?? "") : "";
    if (name && !/(4326|CRS84)$/i.test(name)) {
      throw new GeoJsonImportError("Tệp dùng hệ toạ độ khác WGS84. Hãy chuyển sang EPSG:4326 trước khi nhập.");
    }
  }
  features.forEach((feature) => { if (feature.geometry) checkGeometry(feature.geometry); });
  return { type: "FeatureCollection", features };
}

export function layerNameFromFile(fileName: string) {
  const name = fileName.replace(/\.(geo)?json$/i, "").replace(/[_-]+/g, " ").trim();
  return (name || "Lớp mới").slice(0, 80);
}
