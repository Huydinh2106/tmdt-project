"use client";

import { BarChart3, Box, Hexagon, MapPin, Users } from "lucide-react";
import dynamic from "next/dynamic";
import type { AnalyticsSummary } from "./summarize";

const AnalyticsCharts = dynamic(() => import("./analytics-charts").then((module) => module.AnalyticsCharts), {
  loading: () => <p role="status" className="gis-chart-placeholder">Đang mở biểu đồ…</p>,
});

const number = new Intl.NumberFormat("vi-VN");
const compact = new Intl.NumberFormat("vi-VN", { notation: "compact", maximumFractionDigits: 1 });

export function AnalyticsPanel({ summary, pending, error, retry, limited }: {
  summary: AnalyticsSummary;
  pending: boolean;
  error: boolean;
  retry: () => void;
  limited: boolean;
}) {
  const metrics = [
    { name: "Địa giới", value: number.format(summary.adminUnits), icon: Box, kind: "admin" },
    { name: "Điểm quan tâm", value: number.format(summary.pois), icon: MapPin, kind: "poi" },
    { name: "Dân số ghi nhận", value: summary.population === null ? "—" : compact.format(summary.population),
      full: summary.population === null ? undefined : number.format(summary.population), icon: Users, kind: "demographics" },
    { name: "Ô lưới", value: number.format(summary.cells), icon: Hexagon, kind: "h3" },
  ];
  const hasData = summary.distribution.length > 0;
  const unavailable = !hasData && (pending || error);

  return (
    <div className="gis-analytics-content">
      <div className="gis-chart-scope"><BarChart3 size={14} aria-hidden="true" /> Theo khung nhìn và bộ lọc</div>
      <dl className="gis-kpis" aria-label="Chỉ số trong phạm vi phân tích" aria-busy={pending}>
        {metrics.map(({ name, value, full, icon: Icon, kind }) => (
          <div className="gis-kpi" key={name} data-kind={kind}>
            <dt><Icon size={15} aria-hidden="true" />{name}</dt>
            <dd title={full}>{unavailable ? "—" : value}</dd>
          </div>
        ))}
      </dl>
      {pending && <p role="status" className="gis-small-note">Đang cập nhật khung nhìn…</p>}
      {error && <p role="alert" className="gis-small-note">
        {hasData ? "Một số lớp chưa tải được." : "Không thể tải dữ liệu phân tích."}{" "}
        <button type="button" className="gis-text-button" onClick={retry}>Thử lại</button>
      </p>}
      {limited && <p className="gis-small-note">Kết quả dựa trên tối đa 250 đối tượng mỗi lớp. Phóng to để thu hẹp phạm vi.</p>}
      {!unavailable && !hasData && <div className="gis-empty">
        <MapPin size={21} aria-hidden="true" />
        <p>Không có đối tượng phù hợp trong khung nhìn.</p>
      </div>}
      {hasData && <AnalyticsCharts summary={summary} />}
    </div>
  );
}
