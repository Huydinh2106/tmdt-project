import type { MapChoroplethScale } from "@/features/map/types/map-provider";

export type H3DatasetOption = {
  periodStart: string;
  resolution: number;
  source: string;
};

export type H3MetricDefinition = {
  key: string;
  label: string;
  unit: string;
  scopeDescription: string;
  zeroLabel: string;
  missingLabel: string;
  stops: [number, string][];
};

export const H3_NO_DATA_COLOR = "#cbd5e1";

export const defaultH3Metrics: H3MetricDefinition[] = [
  {
    key: "poiCount",
    label: "Số điểm quan tâm trong mỗi ô",
    unit: "POI",
    scopeDescription: "Số POI được tính trên toàn bộ ô theo nguồn và kỳ ghi ở đây, kể cả khi bản đồ chỉ hiển thị một phần ô.",
    zeroLabel: "0 POI — nguồn ghi nhận 0 điểm trong ô ở kỳ này",
    missingLabel: "Chưa có dữ liệu POI cho ô này trong kỳ đã chọn",
    stops: [
      [0, "#d8f3eb"],
      [5, "#66cbb1"],
      [20, "#15967a"],
      [50, "#075746"],
    ],
  },
];

export function choroplethForH3Metric(metricKey: string): MapChoroplethScale {
  const activeMetric = defaultH3Metrics.find(({ key }) => key === metricKey) ?? defaultH3Metrics[0];
  return {
    property: "metricValue",
    stops: activeMetric.stops,
    fallbackColor: H3_NO_DATA_COLOR,
    label: activeMetric.label,
    unit: activeMetric.unit,
  };
}
