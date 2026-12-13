/** Maximum number of POI features fetched per map viewport request. */
export const POI_MAP_LIMIT = 2000;

export const POI_DEFAULT_COLOR = "#c2410c";

/**
 * High-contrast categorical palette across the 6 business sectors.
 * Purposely avoids teal/emerald hues where possible so POI markers stand out crisply over the H3 market grid
 * as well as on vector roads and satellite imagery.
 */
export type PoiDisplayMode = "points" | "heatmap";

export const POI_SECTOR_LABELS: Record<string, string> = {
  fnb: "Ẩm thực & Đồ uống",
  retail: "Bán lẻ & Tiêu dùng",
  health: "Y tế & Sức khỏe",
  finance: "Ngân hàng & Tài chính",
  education: "Giáo dục & Đào tạo",
  anchor: "Văn phòng · Lưu trú · Giao thông",
};

export const POI_SECTOR_COLORS: Record<string, string> = {
  fnb: "#ea580c",
  retail: "#0284c7",
  health: "#e11d48",
  finance: "#4f46e5",
  education: "#7c3aed",
  anchor: "#0e7490",
};

export function poiSectorLabel(sector: string | null | undefined): string {
  if (!sector) return "Khác";
  return POI_SECTOR_LABELS[sector] ?? sector;
}

export const POI_CATEGORY_COLORS: Record<string, string> = {
  // F&B
  "Quán ăn bình dân": "#ea580c",
  "Nhà hàng": "#dc2626",
  "Quán cà phê": "#b45309",
  "Trà sữa & đồ uống": "#db2777",
  "Tiệm bánh": "#7c3aed",
  "Đồ ăn nhanh": "#d97706",
  "Kem & tráng miệng": "#0284c7",
  "Bar/Pub": "#4f46e5",
  // Retail
  "Cửa hàng tiện lợi": "#0284c7",
  "Siêu thị & Mini-mart": "#0369a1",
  "Trung tâm thương mại": "#1d4ed8",
  "Chợ truyền thống": "#ca8a04",
  "Thời trang & Mỹ phẩm": "#be185d",
  "Điện máy & Gia dụng": "#334155",
  // Health
  "Nhà thuốc": "#e11d48",
  "Phòng khám": "#be123c",
  "Bệnh viện": "#991b1b",
  "Nha khoa": "#f43f5e",
  "Spa & Thẩm mỹ": "#c026d3",
  // Finance
  "Ngân hàng": "#4338ca",
  "Cây ATM": "#6366f1",
  // Education
  "Trường học": "#7c3aed",
  "Đại học & Cao đẳng": "#5b21b6",
  "Trung tâm đào tạo": "#9333ea",
  // Anchor
  "Tòa nhà văn phòng": "#475569",
  "Khách sạn & Lưu trú": "#0f766e",
  "Ga & Bến xe": "#0e7490",
  "Trạm xăng": "#b91c1c",
  "Công viên & Giải trí": "#15803d",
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
  { category: "Cửa hàng tiện lợi", label: "Tiện lợi · Siêu thị", color: "#0284c7" },
  { category: "Nhà thuốc", label: "Nhà thuốc · Y tế", color: "#e11d48" },
  { category: "Ngân hàng", label: "Ngân hàng · ATM", color: "#4338ca" },
  { category: "Trường học", label: "Giáo dục · Văn phòng", color: "#7c3aed" },
];

export function poiCategoryColor(category: string | null | undefined, sector?: string | null): string {
  if (category && POI_CATEGORY_COLORS[category]) return POI_CATEGORY_COLORS[category];
  if (sector && POI_SECTOR_COLORS[sector]) return POI_SECTOR_COLORS[sector];
  return POI_DEFAULT_COLOR;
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

export type PoiSectorCount = {
  sector: string;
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
  bySector: PoiSectorCount[];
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
  sector?: string;
  category: string;
  adminUnitId: string | null;
  bounds: { west: number; south: number; east: number; north: number } | null;
};
