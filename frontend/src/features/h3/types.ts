import type { MapChoroplethScale } from "@/features/map/types/map-provider";

export type H3DatasetOption = {
  periodStart: string;
  resolution: number;
  source: string;
  cellCount?: number;
  zeroCellCount?: number;
  maxPoiCount?: number | null;
  maxPopulationEst?: number | null;
  availableMetrics?: string[];
};

export type H3MetricDefinition = {
  key: string;
  label: string;
  shortLabel: string;
  unit: string;
  scopeDescription: string;
  zeroLabel: string;
  missingLabel: string;
  stops: [number, string][];
};

export const H3_MIN_ZOOM = 8;
export const H3_FOCUS_ZOOM = 9.8;
export const H3_DEFAULT_RESOLUTION = 8;
export const H3_NO_DATA_COLOR = "#cbd5e1";
const H3_RESOLUTION_HYSTERESIS = 0.18;

const H3_POI_COLORS = ["#dff5ee", "#76d7be", "#1fa383", "#0c745c", "#054234"] as const;
const H3_FNB_COLORS = ["#fef3c7", "#fdba74", "#f97316", "#c2410c", "#7c2d12"] as const;
const H3_RETAIL_COLORS = ["#e0f2fe", "#7dd3fc", "#0284c7", "#0369a1", "#0c4a6e"] as const;
const H3_HEALTH_COLORS = ["#ffe4e6", "#fda4af", "#f43f5e", "#be123c", "#881337"] as const;
const H3_FINANCE_COLORS = ["#e0e7ff", "#a5b4fc", "#6366f1", "#4338ca", "#312e81"] as const;
const H3_EDU_COLORS = ["#f3e8ff", "#d8b4fe", "#a855f7", "#7e22ce", "#581c87"] as const;
const H3_ANCHOR_COLORS = ["#ecfeff", "#67e8f9", "#06b6d4", "#0e7490", "#164e63"] as const;
const H3_POP_COLORS = ["#fef9c3", "#fde047", "#f59e0b", "#d97706", "#92400e"] as const;
const H3_INCOME_COLORS = ["#dcfce7", "#86efac", "#22c55e", "#15803d", "#14532d"] as const;

function poiThresholdsForResolution(resolution: number): [number, number, number, number, number] {
  if (resolution <= 4) return [0, 1500, 8000, 25000, 60000];
  if (resolution === 5) return [0, 300, 1500, 5000, 15000];
  if (resolution === 6) return [0, 60, 250, 900, 2500];
  if (resolution === 7) return [0, 15, 75, 250, 700];
  if (resolution === 8) return [0, 5, 25, 80, 220];
  if (resolution === 9) return [0, 2, 10, 30, 80];
  if (resolution === 10) return [0, 1, 4, 12, 30];
  return [0, 1, 3, 7, 16];
}

function sectorThresholdsForResolution(resolution: number, isDenseSector: boolean): [number, number, number, number, number] {
  const base = poiThresholdsForResolution(resolution);
  const scale = isDenseSector ? 0.65 : 0.28;
  const s1 = Math.max(1, Math.round(base[1] * scale));
  const s2 = Math.max(s1 + 1, Math.round(base[2] * scale));
  const s3 = Math.max(s2 + 2, Math.round(base[3] * scale));
  const s4 = Math.max(s3 + 4, Math.round(base[4] * scale));
  return [0, s1, s2, s3, s4];
}

function populationThresholdsForResolution(resolution: number): [number, number, number, number, number] {
  if (resolution <= 6) return [0, 15_000, 80_000, 220_000, 450_000];
  if (resolution === 7) return [0, 3_000, 18_000, 60_000, 140_000];
  if (resolution === 8) return [0, 500, 3_500, 12_000, 28_000];
  if (resolution === 9) return [0, 100, 700, 2_200, 5_500];
  return [0, 20, 120, 400, 1_000];
}

const INCOME_THRESHOLDS: [number, number, number, number, number] = [
  3_500_000, 5_000_000, 6_800_000, 8_500_000, 10_000_000,
];

function zipStops(
  thresholds: readonly [number, number, number, number, number],
  palette: readonly [string, string, string, string, string],
): [number, string][] {
  return thresholds.map((value, index) => [value, palette[index] ?? palette[0]]);
}

export function buildH3StopsForResolution(resolution: number): [number, string][] {
  return zipStops(poiThresholdsForResolution(resolution), H3_POI_COLORS);
}

export function recommendedH3ResolutionForZoom(zoom: number | null | undefined): number {
  if (zoom === null || zoom === undefined || !Number.isFinite(zoom)) return H3_DEFAULT_RESOLUTION;
  if (zoom < 9.5) return 7;
  if (zoom < 11.5) return 8;
  if (zoom < 13.5) return 9;
  return 10;
}

export function stabilizeH3ResolutionForZoom(
  zoom: number | null | undefined,
  previousResolution: number | null | undefined,
): number {
  if (zoom === null || zoom === undefined || !Number.isFinite(zoom)) {
    return previousResolution ?? H3_DEFAULT_RESOLUTION;
  }
  if (previousResolution === 7 && zoom < 9.5 + H3_RESOLUTION_HYSTERESIS) return 7;
  if (
    previousResolution === 8 &&
    zoom >= 9.5 - H3_RESOLUTION_HYSTERESIS &&
    zoom < 11.5 + H3_RESOLUTION_HYSTERESIS
  ) {
    return 8;
  }
  if (
    previousResolution === 9 &&
    zoom >= 11.5 - H3_RESOLUTION_HYSTERESIS &&
    zoom < 13.5 + H3_RESOLUTION_HYSTERESIS
  ) {
    return 9;
  }
  if (previousResolution === 10 && zoom >= 13.5 - H3_RESOLUTION_HYSTERESIS) return 10;
  return recommendedH3ResolutionForZoom(zoom);
}

export function pickClosestH3Resolution(
  resolutions: readonly number[],
  target: number = H3_DEFAULT_RESOLUTION,
): number | undefined {
  if (!resolutions.length) return undefined;
  return resolutions.reduce((best, current) => {
    const bestDiff = Math.abs(best - target);
    const curDiff = Math.abs(current - target);
    if (curDiff < bestDiff) return current;
    if (curDiff === bestDiff && current > best) return current;
    return best;
  });
}

export function h3ResolutionScaleHint(resolution: number): string {
  if (resolution <= 3) return "Quy mô đại lục (rất lớn)";
  if (resolution === 4) return "Liên vùng (~1.770 km²/ô)";
  if (resolution === 5) return "Vùng tỉnh (~253 km²/ô)";
  if (resolution === 6) return "Liên quận/huyện (~36 km²/ô)";
  if (resolution === 7) return "Liên phường (~5,2 km²/ô)";
  if (resolution === 8) return "Khu phố (~0,74 km²/ô)";
  if (resolution === 9) return "Cụm phố (~0,11 km²/ô)";
  if (resolution === 10) return "Tuyến phố (~15.000 m²/ô)";
  if (resolution === 11) return "Cụm tòa nhà (~2.150 m²/ô)";
  if (resolution === 12) return "Mặt bằng (~307 m²/ô)";
  return "Vi mô (< 45 m²/ô)";
}

export function formatH3ResolutionLabel(resolution: number): string {
  return `Cấp ${resolution} · ${h3ResolutionScaleHint(resolution)}`;
}

export function formatH3SourceLabel(source: string): string {
  const normalized = source.trim().toLowerCase();
  if (!normalized) return "Bộ dữ liệu mặc định";
  if (normalized === "webgis_h3_v2") {
    return "Lưới thị trường đa chỉ số (Cấp 6–10)";
  }
  if (normalized === "wemap" || normalized === "osm" || normalized === "openstreetmap" || normalized === "osm_geofabrik") {
    return "Tổng hợp điểm quan tâm công bố";
  }
  return source;
}

export const h3Sectors = [
  { key: "fnb", label: "Ẩm thực & Đồ uống" },
  { key: "retail", label: "Bán lẻ & Tiêu dùng" },
  { key: "health", label: "Y tế & Sức khỏe" },
  { key: "finance", label: "Ngân hàng & Tài chính" },
  { key: "education", label: "Giáo dục & Đào tạo" },
  { key: "anchor", label: "Dân cư · Dịch vụ · Tiện ích" },
];

export const defaultH3Metrics: H3MetricDefinition[] = [
  {
    key: "poiCount",
    label: "Tổng số điểm quan tâm trong ô",
    shortLabel: "Mật độ điểm quan tâm",
    unit: "POI",
    scopeDescription:
      "Tổng số điểm kinh doanh và tiện ích trên toàn bộ diện tích ô lục giác theo kỳ dữ liệu đã chọn, kể cả khi khung nhìn chỉ chứa một phần ô.",
    zeroLabel: "0 POI — khu vực đã khảo sát, ghi nhận 0 điểm trong kỳ này",
    missingLabel: "Chưa có dữ liệu cho ô này trong kỳ đã chọn",
    stops: buildH3StopsForResolution(H3_DEFAULT_RESOLUTION),
  },
  {
    key: "sectors.fnb",
    label: "Ẩm thực & Đồ uống (F&B)",
    shortLabel: "Mật độ F&B",
    unit: "điểm",
    scopeDescription: "Số cơ sở ăn uống, cà phê, trà sữa, nhà hàng và tiệm bánh nằm trong ô lục giác.",
    zeroLabel: "0 điểm F&B — khu vực đã khảo sát, chưa ghi nhận cơ sở F&B",
    missingLabel: "Bộ dữ liệu này chưa có phân tách ngành F&B",
    stops: zipStops(sectorThresholdsForResolution(H3_DEFAULT_RESOLUTION, true), H3_FNB_COLORS),
  },
  {
    key: "sectors.retail",
    label: "Bán lẻ & Tiêu dùng",
    shortLabel: "Mật độ Bán lẻ",
    unit: "điểm",
    scopeDescription: "Số cửa hàng tiện lợi, siêu thị, trung tâm thương mại, chợ và cửa hàng bán lẻ trong ô.",
    zeroLabel: "0 điểm Bán lẻ — khu vực đã khảo sát, chưa ghi nhận điểm bán lẻ",
    missingLabel: "Bộ dữ liệu này chưa có phân tách ngành Bán lẻ",
    stops: zipStops(sectorThresholdsForResolution(H3_DEFAULT_RESOLUTION, false), H3_RETAIL_COLORS),
  },
  {
    key: "sectors.health",
    label: "Y tế & Chăm sóc sức khỏe",
    shortLabel: "Mật độ Y tế",
    unit: "điểm",
    scopeDescription: "Số nhà thuốc, phòng khám, bệnh viện, nha khoa và cơ sở spa/thẩm mỹ trong ô.",
    zeroLabel: "0 điểm Y tế — khu vực đã khảo sát, chưa ghi nhận cơ sở y tế",
    missingLabel: "Bộ dữ liệu này chưa có phân tách ngành Y tế",
    stops: zipStops(sectorThresholdsForResolution(H3_DEFAULT_RESOLUTION, false), H3_HEALTH_COLORS),
  },
  {
    key: "sectors.finance",
    label: "Ngân hàng & Tài chính",
    shortLabel: "Mật độ Ngân hàng",
    unit: "điểm",
    scopeDescription: "Số chi nhánh, phòng giao dịch ngân hàng và cây ATM trong ô lục giác.",
    zeroLabel: "0 điểm Tài chính — khu vực đã khảo sát",
    missingLabel: "Bộ dữ liệu này chưa có phân tách ngành Tài chính",
    stops: zipStops(sectorThresholdsForResolution(H3_DEFAULT_RESOLUTION, false), H3_FINANCE_COLORS),
  },
  {
    key: "sectors.education",
    label: "Giáo dục & Đào tạo",
    shortLabel: "Mật độ Giáo dục",
    unit: "điểm",
    scopeDescription: "Số trường học, đại học, cao đẳng và trung tâm đào tạo trong ô lục giác.",
    zeroLabel: "0 điểm Giáo dục — khu vực đã khảo sát",
    missingLabel: "Bộ dữ liệu này chưa có phân tách ngành Giáo dục",
    stops: zipStops(sectorThresholdsForResolution(H3_DEFAULT_RESOLUTION, false), H3_EDU_COLORS),
  },
  {
    key: "sectors.anchor",
    label: "Dân cư, Dịch vụ & Tiện ích",
    shortLabel: "Điểm hút khách",
    unit: "điểm",
    scopeDescription: "Số điểm dân cư, công nghiệp, văn phòng, lưu trú và tiện ích trong ô. Điểm giao thông được thống kê riêng.",
    zeroLabel: "0 điểm hút khách — khu vực đã khảo sát",
    missingLabel: "Bộ dữ liệu này chưa có phân tách nhóm Điểm hút khách",
    stops: zipStops(sectorThresholdsForResolution(H3_DEFAULT_RESOLUTION, false), H3_ANCHOR_COLORS),
  },
  {
    key: "populationEst",
    label: "Dân số ước tính theo ô",
    shortLabel: "Dân số ước tính",
    unit: "người",
    scopeDescription: "Quy mô dân cư ước tính trên toàn diện tích ô lục giác từ mô hình phân bố dân số không gian.",
    zeroLabel: "0 người — khu vực không có dân cư (sông hồ, mặt nước hoặc vùng trống)",
    missingLabel: "Chưa có ước tính dân số cho ô này",
    stops: zipStops(populationThresholdsForResolution(H3_DEFAULT_RESOLUTION), H3_POP_COLORS),
  },
  {
    key: "incomeEst",
    label: "Thu nhập bình quân ước tính",
    shortLabel: "Thu nhập bình quân",
    unit: "VND/tháng",
    scopeDescription: "Mức thu nhập bình quân đầu người mỗi tháng ước tính theo phường/xã tương ứng của ô lục giác.",
    zeroLabel: "0 VND/tháng",
    missingLabel: "Chưa có ước tính thu nhập cho ô này",
    stops: zipStops(INCOME_THRESHOLDS, H3_INCOME_COLORS),
  },
  ...h3Sectors.map(({ key, label }) => ({
    key: `potential.${key}`,
    label: `Tiềm năng · ${label}`,
    shortLabel: `Tiềm năng · ${label}`,
    unit: "người/điểm",
    scopeDescription:
      "Dân số ước tính chia cho số điểm cùng ngành trên toàn ô. Giá trị cao cho thấy nhiều cư dân trên mỗi điểm cạnh tranh. Ô có 0 điểm không tính được tỷ lệ.",
    zeroLabel: "0 người/điểm — dân số ước tính bằng 0",
    missingLabel: "Thiếu dữ liệu dân số hoặc số điểm cùng ngành",
    stops: zipStops([0, 100, 500, 1500, 5000], ["#fef3c7", "#fbbf24", "#f97316", "#db2777", "#701a75"]),
  })),
];

export function choroplethForH3Metric(
  metricKey: string,
  resolution?: number | null,
  meta?: { periodStart?: string | null },
): MapChoroplethScale {
  const activeMetric = defaultH3Metrics.find(({ key }) => key === metricKey) ?? defaultH3Metrics[0];
  const effectiveResolution =
    typeof resolution === "number" && Number.isFinite(resolution) ? resolution : H3_DEFAULT_RESOLUTION;

  let stops: [number, string][];
  switch (activeMetric.key) {
    case "poiCount":
      stops = buildH3StopsForResolution(effectiveResolution);
      break;
    case "sectors.fnb":
      stops = zipStops(sectorThresholdsForResolution(effectiveResolution, true), H3_FNB_COLORS);
      break;
    case "sectors.retail":
      stops = zipStops(sectorThresholdsForResolution(effectiveResolution, false), H3_RETAIL_COLORS);
      break;
    case "sectors.health":
      stops = zipStops(sectorThresholdsForResolution(effectiveResolution, false), H3_HEALTH_COLORS);
      break;
    case "sectors.finance":
      stops = zipStops(sectorThresholdsForResolution(effectiveResolution, false), H3_FINANCE_COLORS);
      break;
    case "sectors.education":
      stops = zipStops(sectorThresholdsForResolution(effectiveResolution, false), H3_EDU_COLORS);
      break;
    case "sectors.anchor":
      stops = zipStops(sectorThresholdsForResolution(effectiveResolution, false), H3_ANCHOR_COLORS);
      break;
    case "populationEst":
      stops = zipStops(populationThresholdsForResolution(effectiveResolution), H3_POP_COLORS);
      break;
    case "incomeEst":
      stops = zipStops(INCOME_THRESHOLDS, H3_INCOME_COLORS);
      break;
    default:
      stops = activeMetric.stops;
  }

  const contextParts = [`Cấp ${effectiveResolution}`];
  if (meta?.periodStart) contextParts.push(`Kỳ ${meta.periodStart}`);

  return {
    property: "metricValue",
    stops,
    fallbackColor: H3_NO_DATA_COLOR,
    label: activeMetric.shortLabel,
    unit: activeMetric.key.startsWith("sectors.") ? "điểm/ô" : activeMetric.unit,
    contextLabel: contextParts.join(" · "),
  };
}
