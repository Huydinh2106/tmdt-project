import type { LngLatBoundsTuple } from "@/features/map/types/map-provider";

export type CustomLayerItem = {
  id: string;
  slug: string;
  name: string;
  description: string;
  /** Màu riêng (#rrggbb); null dùng màu mặc định của lớp cá nhân. */
  color: string | null;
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
