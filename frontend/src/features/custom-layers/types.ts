import type { LngLatBoundsTuple } from "@/features/map/types/map-provider";

export type CustomLayerItem = {
  id: string;
  slug: string;
  name: string;
  description: string;
  createdAt: string;
  updatedAt: string;
};

export type ImportedCustomLayerResult = {
  id: string;
  slug: string;
  name: string;
  features: number;
  bbox: LngLatBoundsTuple | null;
};
