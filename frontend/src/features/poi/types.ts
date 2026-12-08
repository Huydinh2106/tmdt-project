/** Maximum number of POI features fetched per map viewport request. */
export const POI_MAP_LIMIT = 2000;

export const POI_DEFAULT_COLOR = "#c2410c";

/**
 * High-contrast categorical palette for F&B / POI groups.
 * Purposely avoids teal/emerald hues so POI markers stand out crisply over the H3 market grid
 * as well as on vector roads and satellite imagery.
 */
export type PoiDisplayMode = "points" | "heatmap";

export const POI_CATEGORY_COLORS: Record<string, string> = {
  "Quán ăn bình dân": "#ea580c",
  "Nhà hàng": "#dc2626",
  "Quán cà phê": "#b45309",
  "Trà sữa & đồ uống": "#db2777",
  "Tiệm bánh": "#7c3aed",
  "Đồ ăn nhanh": "#d97706",
  "Kem & tráng miệng": "#0284c7",
  "Bar/Pub": "#4f46e5",
};

export type PoiLegendCategory = {
  category: string;
  label: string;
  color: string;
};

export const POI_LEGEND_CATEGORIES: PoiLegendCategory[] = [
  { category: "Quán ăn bình dân", label: "Quán ăn bình dân", color: "#ea580c" },
  { category: "Nhà hàng", label: "Nhà hàng", color: "#dc2626" },
  { category: "Quán cà phê", label: "Quán cà phê", color: "#b45309" },
  { category: "Trà sữa & đồ uống", label: "Trà sữa · Đồ uống", color: "#db2777" },
  { category: "Tiệm bánh", label: "Tiệm bánh", color: "#7c3aed" },
  { category: "Đồ ăn nhanh", label: "Đồ ăn nhanh", color: "#d97706" },
  { category: "Kem & tráng miệng", label: "Kem · Tráng miệng", color: "#0284c7" },
  { category: "Bar/Pub", label: "Bar / Pub", color: "#4f46e5" },
];

export function poiCategoryColor(category: string | null | undefined): string {
  if (!category) return POI_DEFAULT_COLOR;
  return POI_CATEGORY_COLORS[category] ?? POI_DEFAULT_COLOR;
}

export type PoiItem = {
  id: string;
  name: string;
  category: string;
  sector: string | null;
  address: string | null;
  adminUnitId: string | null;
  adminUnitName: string | null;
  coordinates: [number, number];
};

export type PoiSearchPage = {
  total: number;
  limit: number;
  offset: number;
  items: PoiItem[];
};

export type PoiCategoryCount = {
  category: string;
  count: number;
};

export type PoiWardCount = {
  adminUnitId: string;
  name: string;
  count: number;
  areaKm2: number | null;
  densityPerKm2: number | null;
};

export type PoiStats = {
  total: number;
  scopeName: string | null;
  scopeAreaKm2: number | null;
  densityPerKm2: number | null;
  byCategory: PoiCategoryCount[];
  byWard: PoiWardCount[];
};

export type PoiDetailData = {
  id: string;
  name: string;
  category: string;
  address: string | null;
  housenumber: string | null;
  street: string | null;
  label: string | null;
  adminUnitName: string | null;
  parentName: string | null;
  coordinates: [number, number];
  updatedAt: string | null;
  radiusM: number;
  nearbyTotal: number;
  nearbySameCategory: number;
};

/** Filters shared by the search list and the statistics: either an administrative unit or the map bounds. */
export type PoiScopeArgs = {
  query: string;
  category: string;
  adminUnitId: string | null;
  bounds: { west: number; south: number; east: number; north: number } | null;
};
