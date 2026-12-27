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
  anchor: "Dân cư · Dịch vụ · Tiện ích",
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
  ...Object.fromEntries([
    "Billiards", "Bowling", "Bóng bàn",
    "Câu cá", "Công viên",
    "Công đoàn", "Cơ quan ngoại giao", "Cơ quan nhà nước",
    "Cơ sở công nghiệp", "Cơ sở trợ giúp xã hội", "Cơ sở tín ngưỡng & Tôn giáo",
    "Cưỡi ngựa", "Cổng thành", "Cứu hộ động vật",
    "Di chỉ khảo cổ", "Di tích", "Dã ngoại",
    "Dịch vụ nước", "Dịch vụ tang lễ", "Dịch vụ điện",
    "Giao nhận & Kho vận", "Hội & Tổ chức xã hội", "Khu bảo tồn",
    "Khu dân cư & Đô thị", "Khu nướng ngoài trời", "Khu sản xuất & Công nghiệp",
    "Khu thương mại", "Khu vui chơi", "Khách sạn",
    "Không gian làm việc chung", "Kiến trúc lịch sử", "Ký túc xá",
    "Lăng mộ", "Lưu trữ", "Môi giới bất động sản",
    "Nghĩa trang", "Nhà khách & Nhà nghỉ", "Nhà máy & Xưởng",
    "Nhà máy nước", "Nhà trọ du lịch", "Phòng cháy & Cứu nạn",
    "Phòng thu & Trường quay", "Phòng tập thể hình", "Quản lý bất động sản",
    "Quảng cáo", "Quảng trường", "Rạp phim",
    "Sân bóng chuyền", "Sân bóng rổ", "Sân bóng đá",
    "Sân chơi", "Sân cầu lông", "Sân pickleball",
    "Sân quần vợt", "Sân vận động", "Thành cổ",
    "Thông tin du lịch", "Thủy cung", "Trung tâm thể thao",
    "Trạm bơm", "Trắc địa", "Trụ sở chính quyền",
    "Trụ sở công an", "Trụ sở tổ chức chính trị", "Tác phẩm nghệ thuật",
    "Tòa chung cư", "Tòa nhà thương mại", "Tòa án",
    "Tư vấn", "Tượng đài", "Văn phòng",
    "Văn phòng bảo hiểm", "Văn phòng công nghệ", "Văn phòng viễn thông",
    "Vườn hoa & Vườn cảnh", "Xử lý nước thải", "Yoga",
    "Điểm ngắm cảnh", "Điểm tái chế", "Điểm tập thể dục",
    "Đài phun nước", "Đài tưởng niệm",
  ].map((label) => [label, POI_SECTOR_COLORS.anchor])),
  ...Object.fromEntries([
    "Bánh kẹo", "Cơ khí", "Cửa hàng gas",
    "Cửa hàng khác", "Cửa hàng rượu bia", "Cửa hàng trò chơi điện tử",
    "Dịch vụ khóa", "Dịch vụ sửa chữa", "Dịch vụ viễn thông",
    "Dụng cụ làm tóc", "Giày dép", "Khu bán lẻ",
    "Khung tranh", "Kim khí", "Kinh doanh xe tải",
    "Kiốt", "Kính mắt", "Máy bán hàng tự động",
    "Máy nông nghiệp", "Máy tính", "Mặt bằng bán lẻ",
    "Nhạc cụ", "Nước uống", "Nến & Đồ trang trí",
    "Nội thất", "Quần áo", "Sơn xe",
    "Sửa giày", "Sửa điện tử", "Sửa đồng hồ",
    "Thiết bị an toàn", "Thiết bị nhiếp ảnh", "Thiết bị âm thanh",
    "Thiết bị điện", "Thiết bị điện tử", "Thực phẩm bổ sung",
    "Trang sức", "Tóc giả", "Vườn ươm",
    "Vải & Phụ liệu", "Vật tư chuyên dụng", "Vật tư nông nghiệp",
    "Xăm nghệ thuật", "Điện thoại", "Đại lý xổ số",
    "Đồ cũ", "Đồ cổ", "Đồ thờ",
    "Đồng hồ", "Ốp lát",
  ].map((label) => [label, POI_SECTOR_COLORS.retail])),
  ...Object.fromEntries([
    "Dược liệu", "Massage", "Mỹ phẩm",
    "Thiết bị y tế", "Trạm cấp cứu", "Xông hơi",
  ].map((label) => [label, POI_SECTOR_COLORS.health])),
  ...Object.fromEntries([
    "Mầm non", "Trường dạy lái xe", "Trường ngoại ngữ",
    "Trường âm nhạc", "Văn phòng đại học",
  ].map((label) => [label, POI_SECTOR_COLORS.education])),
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
  "Công viên & Giải trí": "#15803d",
  "Báo chí & Xuất bản": "#0f766e",
  "Bưu điện & Chuyển phát": "#0e7490",
  "Bảo tàng & Phòng trưng bày": "#166534",
  "Bể bơi": "#115e59",
  "Cho thuê ô tô & Xe máy": "#047857",
  "Dịch vụ lữ hành": "#0e7490",
  "Dịch vụ việc làm": "#166534",
  "Hội nghị & Sự kiện": "#115e59",
  "Karaoke": "#0f766e",
  "Khu cắm trại": "#047857",
  "Kiến trúc & Xây dựng": "#0e7490",
  "Luật & Công chứng": "#166534",
  "Nhà hát & Nghệ thuật": "#115e59",
  "Nhà thi đấu": "#0f766e",
  "Nhà văn hóa & Sinh hoạt cộng đồng": "#047857",
  "Sân golf": "#0e7490",
  "Sân thể thao": "#166534",
  "Trò chơi điện tử": "#115e59",
  "Điểm tham quan": "#047857",
  "Đại lý vé": "#166534",
  "Cơ sở giáo dục": "#7c3aed",
  "Thư viện": "#6b21a8",
  "Viện & Trung tâm nghiên cứu": "#9333ea",
  "Cầm đồ": "#4f46e5",
  "Đổi ngoại tệ": "#4338ca",
  "Thú y": "#e11d48",
  "Tiêm chủng": "#be123c",
  "Y học bổ sung": "#9f1239",
  "Cắt tóc & Làm tóc": "#2563eb",
  "Cửa hàng tổng hợp": "#0e7490",
  "Cửa hàng xe máy": "#1d4ed8",
  "Cửa hàng xe đạp": "#0369a1",
  "Giặt là": "#075985",
  "Hoa & Cây cảnh": "#2563eb",
  "In ấn & Photocopy": "#0e7490",
  "Kinh doanh ô tô": "#1d4ed8",
  "Lốp & Phụ tùng xe": "#0369a1",
  "May đo": "#075985",
  "Nhiếp ảnh": "#2563eb",
  "Nội thất & Vật liệu hoàn thiện": "#0e7490",
  "Quà tặng & Mỹ nghệ": "#1d4ed8",
  "Rửa xe": "#0369a1",
  "Sách & Văn phòng phẩm": "#075985",
  "Sửa chữa xe máy": "#2563eb",
  "Sửa chữa ô tô": "#0e7490",
  "Thực phẩm & Nông sản": "#1d4ed8",
  "Đồ chơi & Đồ trẻ em": "#0369a1",
  "Đồ dùng thú cưng": "#075985",
  "Đồ thể thao & Dã ngoại": "#2563eb",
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
  brand: string | null;
  openingHours: string | null;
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
