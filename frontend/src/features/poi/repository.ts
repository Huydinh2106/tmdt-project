import { hanoiId } from "@/features/admin-units/hanoi";
import { getSupabaseBrowser } from "@/lib/supabase/browser";
import type {
  PoiCategoryCount,
  PoiDetailData,
  PoiItem,
  PoiScopeArgs,
  PoiSearchPage,
  PoiSectorCount,
  PoiStats,
  PoiWardCount,
} from "./types";

export const POI_PAGE_SIZE = 20;

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value && typeof value === "object" && !Array.isArray(value));
}

function asString(value: unknown): string | null {
  return typeof value === "string" && value.trim() ? value : null;
}

function asNumber(value: unknown): number | null {
  if (typeof value === "number" && Number.isFinite(value)) return value;
  if (typeof value === "string" && value.trim() && Number.isFinite(Number(value))) return Number(value);
  return null;
}

function asCoordinates(lng: unknown, lat: unknown): [number, number] | null {
  const x = asNumber(lng);
  const y = asNumber(lat);
  return x === null || y === null ? null : [x, y];
}

function scopeParams(scope: PoiScopeArgs) {
  return {
    p_query: scope.query.trim() || undefined,
    p_sector: scope.sector?.trim() || undefined,
    p_category: scope.category || undefined,
    p_admin_unit_id: scope.adminUnitId ?? (scope.bounds ? undefined : hanoiId),
    p_west: scope.adminUnitId ? undefined : scope.bounds?.west,
    p_south: scope.adminUnitId ? undefined : scope.bounds?.south,
    p_east: scope.adminUnitId ? undefined : scope.bounds?.east,
    p_north: scope.adminUnitId ? undefined : scope.bounds?.north,
  };
}

function parseItem(raw: unknown): PoiItem | null {
  if (!isRecord(raw)) return null;
  const id = asString(raw.id);
  const name = asString(raw.name);
  const category = asString(raw.category);
  const coordinates = asCoordinates(raw.lng, raw.lat);
  if (!id || !name || !category || !coordinates) return null;
  return {
    id,
    name,
    category,
    sector: asString(raw.sector),
    address: asString(raw.address),
    adminUnitId: asString(raw.adminUnitId),
    adminUnitName: asString(raw.adminUnitName),
    coordinates,
  };
}

function parseCategory(raw: unknown): PoiCategoryCount | null {
  if (!isRecord(raw)) return null;
  const category = asString(raw.category);
  const count = asNumber(raw.count);
  return category && count !== null ? { category, count } : null;
}

function parseSector(raw: unknown): PoiSectorCount | null {
  if (!isRecord(raw)) return null;
  const sector = asString(raw.sector);
  const count = asNumber(raw.count);
  return sector && count !== null ? { sector, count } : null;
}

function parseWard(raw: unknown): PoiWardCount | null {
  if (!isRecord(raw)) return null;
  const adminUnitId = asString(raw.adminUnitId);
  const name = asString(raw.name);
  const count = asNumber(raw.count);
  if (!adminUnitId || !name || count === null) return null;
  return { adminUnitId, name, count, areaKm2: asNumber(raw.areaKm2), densityPerKm2: asNumber(raw.densityPerKm2) };
}

function parseList<T>(value: unknown, parse: (raw: unknown) => T | null): T[] {
  if (!Array.isArray(value)) return [];
  return value.map(parse).filter((item): item is T => item !== null);
}

export async function searchPois(scope: PoiScopeArgs, offset: number, signal: AbortSignal): Promise<PoiSearchPage> {
  const { data, error } = await getSupabaseBrowser()
    .rpc("search_pois", { ...scopeParams(scope), p_limit: POI_PAGE_SIZE, p_offset: offset })
    .abortSignal(signal);
  if (error) throw error;
  if (!isRecord(data)) throw new Error("Phản hồi tìm kiếm không hợp lệ");
  return {
    total: asNumber(data.total) ?? 0,
    limit: asNumber(data.limit) ?? POI_PAGE_SIZE,
    offset: asNumber(data.offset) ?? offset,
    items: parseList(data.items, parseItem),
  };
}

export async function getPoiStats(scope: PoiScopeArgs, signal: AbortSignal): Promise<PoiStats> {
  const { data, error } = await getSupabaseBrowser()
    .rpc("get_poi_stats", { ...scopeParams(scope), p_ward_limit: 10 })
    .abortSignal(signal);
  if (error) throw error;
  if (!isRecord(data)) throw new Error("Phản hồi thống kê không hợp lệ");
  return {
    total: asNumber(data.total) ?? 0,
    scopeName: asString(data.scopeName),
    scopeAreaKm2: asNumber(data.scopeAreaKm2),
    densityPerKm2: asNumber(data.densityPerKm2),
    byCategory: parseList(data.byCategory, parseCategory),
    bySector: parseList(data.bySector, parseSector),
    byWard: parseList(data.byWard, parseWard),
  };
}

/** Category & sector counts over every venue, independent of the current scope (used for pickers). */
export async function listPoiCatalog(
  signal: AbortSignal,
  sector?: string,
): Promise<{ byCategory: PoiCategoryCount[]; bySector: PoiSectorCount[] }> {
  const [scopedStats, allStats] = await Promise.all([
    getPoiStats({ query: "", sector: sector || "", category: "", adminUnitId: null, bounds: null }, signal),
    sector
      ? getPoiStats({ query: "", sector: "", category: "", adminUnitId: null, bounds: null }, signal)
      : Promise.resolve(null),
  ]);
  return {
    byCategory: scopedStats.byCategory,
    bySector: allStats ? allStats.bySector : scopedStats.bySector,
  };
}

export async function listPoiCategories(signal: AbortSignal): Promise<PoiCategoryCount[]> {
  const stats = await getPoiStats({ query: "", sector: "", category: "", adminUnitId: null, bounds: null }, signal);
  return stats.byCategory;
}

export async function getPoiDetail(
  id: string,
  signal: AbortSignal,
  radiusM = 500,
): Promise<PoiDetailData | null> {
  const { data, error } = await getSupabaseBrowser()
    .rpc("get_poi_detail", { p_id: id, p_radius_m: radiusM })
    .abortSignal(signal);
  if (error) throw error;
  if (data === null) return null;
  if (!isRecord(data)) throw new Error("Phản hồi chi tiết không hợp lệ");
  const name = asString(data.name);
  const category = asString(data.category);
  const coordinates = asCoordinates(data.lng, data.lat);
  if (!name || !category || !coordinates) throw new Error("Phản hồi chi tiết không hợp lệ");
  const attributes = isRecord(data.attributes) ? data.attributes : {};
  return {
    id,
    name,
    category,
    brand: asString(attributes.brand),
    openingHours: asString(attributes.opening_hours),
    address: asString(attributes.address),
    housenumber: asString(attributes.housenumber),
    street: asString(attributes.street),
    label: asString(attributes.label),
    adminUnitName: asString(data.adminUnitName),
    parentName: asString(data.parentName),
    coordinates,
    updatedAt: asString(data.updatedAt),
    radiusM: asNumber(data.radiusM) ?? 500,
    nearbyTotal: asNumber(data.nearbyTotal) ?? 0,
    nearbySameCategory: asNumber(data.nearbySameCategory) ?? 0,
  };
}
