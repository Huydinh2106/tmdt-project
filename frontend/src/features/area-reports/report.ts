import type { MapBufferOverlay } from "@/features/map/types/map-provider";

export type ReportScope =
  | { kind: "admin"; id: string; name: string; code: string; referenceDate: string; period: string | null; source: string | null }
  | ({ kind: "radius" } & MapBufferOverlay);

export type ReportMetric = {
  label: string;
  value: number | null;
  unit: string;
  period?: string;
  source?: string;
  note?: string;
};

export type AreaReport = {
  title: string;
  kind: string;
  date: string;
  context: { label: string; value: string | number; unit?: string }[];
  metrics: ReportMetric[];
  groups: { category: string; count: number; share: number }[];
  method: string;
};

export function reportFilename(report: AreaReport) {
  const scope = report.title.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase()
    .replace(/đ/g, "d").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 90);
  return `bao-cao-${scope || "khu-vuc"}-${report.date}`;
}

export function createReportCsv(report: AreaReport) {
  const rows = [
    ["Nhóm", "Chỉ tiêu", "Giá trị", "Đơn vị", "Kỳ dữ liệu", "Nguồn", "Ghi chú"],
    ["Phạm vi", "Loại phạm vi", report.kind],
    ["Phạm vi", "Tên khu vực", report.title],
    ...report.context.map(({ label, value, unit }) => ["Phạm vi", label, value, unit]),
    ["Phạm vi", "Ngày lập báo cáo", report.date],
    ...report.metrics.map(({ label, value, unit, period, source, note }) =>
      ["Tổng quan", label, value, unit, period, source, note]),
    ...report.groups.flatMap(({ category, count, share }) => [
      ["Cơ cấu POI", category, count, "điểm", "", report.metrics[2].source],
      ["Tỷ trọng POI", category, share, "%", "", report.metrics[2].source],
    ]),
    ["Phương pháp", "Phạm vi đếm POI", "", "", "", "", report.method],
  ];
  const content = rows.map((row) => Array.from({ length: 7 }, (_, index) => {
    const value = row[index];
    const cell = typeof value === "string" && /^(?:\s*[=+@-]|[\t\r\n])/u.test(value) ? "'" + value : String(value ?? "");
    return `"${cell.replace(/"/g, '""')}"`;
  }).join(",")).join("\r\n");
  return new Blob(["\uFEFF", content, "\r\n"], { type: "text/csv;charset=utf-8" });
}
