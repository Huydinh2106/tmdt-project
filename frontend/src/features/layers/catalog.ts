export const roadLayerSlug = "duong-giao-thong";

export const layerColors = {
  enterprise: "#7138c5",
  transport: "#0369a1",
  admin: "#2563a8",
  demographics: "#07835b",
  poi: "#b44c3a",
  h3: "#0d7a64",
  custom: "#7c4d6f",
};

export type LayerDefinition = {
  slug: string;
  name: string;
  description: string;
  kind: keyof typeof layerColors;
  /** Màu riêng của lớp (lớp cá nhân); bỏ trống thì dùng màu mặc định theo `kind`. */
  color?: string | null;
};

/** Màu hiển thị của một lớp: ưu tiên màu riêng, nếu không có thì theo loại lớp. */
export function layerColorOf(layer: Pick<LayerDefinition, "kind" | "color">): string {
  return layer.color ?? layerColors[layer.kind];
}

export const defaultCatalog: LayerDefinition[] = [
  { slug: "dia-gioi", name: "Địa giới hành chính", description: "Ranh giới Hà Nội và các phường, xã theo thời kỳ.", kind: "admin" },
  { slug: "dan-so", name: "Dân số và thu nhập", description: "Dân số, số hộ và thu nhập theo địa giới.", kind: "demographics" },
  { slug: "poi", name: "Điểm quan tâm", description: "Cửa hàng, doanh nghiệp và địa điểm.", kind: "poi" },
  { slug: "h3", name: "Lưới thị trường H3", description: "Chỉ số thị trường theo ô lục giác.", kind: "h3" },
];

export const enterpriseLayer: LayerDefinition = {
  slug: "doanh-nghiep",
  name: "Doanh nghiệp Hà Nội",
  description: "Văn phòng, cơ sở sản xuất và địa điểm kinh doanh đã ghi nhận. Một doanh nghiệp có thể có nhiều địa điểm.",
  kind: "enterprise",
};

export const transportLayer: LayerDefinition = {
  slug: "diem-giao-thong",
  name: "Điểm giao thông",
  description: "Điểm dừng xe buýt, ga, bến xe, bãi đỗ, trạm xăng, trạm sạc và tủ đổi pin.",
  kind: "transport",
};

export const defaultLayerOrder = [transportLayer.slug, enterpriseLayer.slug, "poi", "dan-so", "h3", "dia-gioi"];
