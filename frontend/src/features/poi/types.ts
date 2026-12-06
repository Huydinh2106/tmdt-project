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
