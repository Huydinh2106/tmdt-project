export const layerColors = {
  admin: "#087f73",
  demographics: "#9a6225",
  poi: "#3267a4",
  h3: "#7655a2",
  custom: "#9b4e64",
};

export type LayerDefinition = {
  id?: string;
  slug: string;
  name: string;
  description: string;
  kind: keyof typeof layerColors;
};

export const defaultCatalog: LayerDefinition[] = [
  { slug: "dia-gioi", name: "Địa giới hành chính", description: "Ranh giới tỉnh và xã theo thời kỳ.", kind: "admin" },
  { slug: "dan-so", name: "Dân số và thu nhập", description: "Dân số, số hộ và thu nhập theo địa giới.", kind: "demographics" },
  { slug: "poi", name: "Điểm quan tâm", description: "Cửa hàng, doanh nghiệp và địa điểm.", kind: "poi" },
  { slug: "h3", name: "Lưới thị trường H3", description: "Chỉ số thị trường theo ô lục giác.", kind: "h3" },
];
