export const layerColors = {
  admin: "#62b5f4",
  demographics: "#f3b961",
  poi: "#ac90fa",
  h3: "#57e1ba",
  custom: "#f092b2",
};

export type LayerDefinition = {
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

export const defaultLayerOrder = ["poi", "dan-so", "h3", "dia-gioi"];
