export type PoiItem = {
  id: string;
  name: string;
  category: string;
  source: string;
  externalId: string;
  adminUnitId: string | null;
  coordinates?: [number, number];
};

export type PoiCategoryCount = {
  category: string;
  count: number;
};
