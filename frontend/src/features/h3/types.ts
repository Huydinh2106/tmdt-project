import type { MapChoroplethScale } from "@/features/map/types/map-provider";

export type H3DatasetOption = {
  periodStart: string;
  resolution: number;
  source: string;
  cellCount?: number;
  maxPoiCount?: number | null;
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

export function buildH3StopsForResolution(resolution: number): [number, string][] {
  const thresholds = poiThresholdsForResolution(resolution);
  return thresholds.map((value, index) => [value, H3_POI_COLORS[index] ?? H3_POI_COLORS[0]]);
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
  if (normalized === "wemap" || normalized === "osm" || normalized === "openstreetmap") {
    return "Tổng hợp điểm quan tâm công bố";
  }
  return source;
}

export const defaultH3Metrics: H3MetricDefinition[] = [
  {
    key: "poiCount",
    label: "Số điểm quan tâm trong mỗi ô",
    shortLabel: "Mật độ điểm quan tâm",
    unit: "POI",
    scopeDescription:
      "Số POI được tính trên toàn bộ diện tích ô lục giác theo kỳ dữ liệu đã chọn, kể cả khi khung nhìn chỉ hiển thị một phần ô.",
    zeroLabel: "0 POI — khu vực được ghi nhận 0 điểm trong kỳ này",
    missingLabel: "Chưa có dữ liệu cho ô này trong kỳ đã chọn",
    stops: buildH3StopsForResolution(H3_DEFAULT_RESOLUTION),
  },
];

export function choroplethForH3Metric(
  metricKey: string,
  resolution?: number | null,
  meta?: { periodStart?: string | null },
): MapChoroplethScale {
  const activeMetric = defaultH3Metrics.find(({ key }) => key === metricKey) ?? defaultH3Metrics[0];
  const effectiveResolution =
    typeof resolution === "number" && Number.isFinite(resolution) ? resolution : H3_DEFAULT_RESOLUTION;
  const stops =
    activeMetric.key === "poiCount" ? buildH3StopsForResolution(effectiveResolution) : activeMetric.stops;
  const contextParts = [`Cấp ${effectiveResolution}`];
  if (meta?.periodStart) contextParts.push(`Kỳ ${meta.periodStart}`);

  return {
    property: "metricValue",
    stops,
    fallbackColor: H3_NO_DATA_COLOR,
    label: activeMetric.shortLabel,
    unit: activeMetric.unit,
    contextLabel: contextParts.join(" · "),
  };
}
