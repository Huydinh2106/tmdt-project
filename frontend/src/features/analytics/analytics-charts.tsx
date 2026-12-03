"use client";

import { Cell, Pie, PieChart, ResponsiveContainer, Tooltip } from "recharts";
import type { WorkspaceSummary } from "./repository";

const colors = ["#a88af6", "#61dfbd", "#62afe7", "#edbe77", "#e88ca9", "#728594"];
const number = new Intl.NumberFormat("vi-VN");
const tooltipStyle = {
  backgroundColor: "var(--gis-panel)",
  color: "var(--gis-text)",
  border: "1px solid var(--gis-border)",
  borderRadius: 7,
  fontSize: 12,
};

export function AnalyticsCharts({ summary }: { summary: WorkspaceSummary }) {
  const categories = summary.poiCategories.slice(0, 6);

  return (
    <section className="gis-chart-card">
      <h3>Cơ cấu điểm quan tâm (tối đa 6 nhóm)</h3>
      {categories.length > 0 ? (
        <div className="gis-donut-layout">
          <div className="gis-donut">
            <ResponsiveContainer width="100%" height="100%" initialDimension={{ width: 105, height: 105 }}>
              <PieChart accessibilityLayer aria-label="Biểu đồ cơ cấu điểm quan tâm toàn hệ thống">
                <Pie
                  data={categories}
                  dataKey="count"
                  nameKey="category"
                  innerRadius="64%"
                  outerRadius="94%"
                  paddingAngle={categories.length > 1 ? 3 : 0}
                  stroke="none"
                  isAnimationActive={false}
                >
                  {categories.map(({ category }, index) => (
                    <Cell key={category} fill={colors[index % colors.length]} />
                  ))}
                </Pie>
                <Tooltip contentStyle={tooltipStyle} itemStyle={{ color: "var(--gis-text)" }} />
              </PieChart>
            </ResponsiveContainer>
            <div className="gis-donut-total" aria-hidden="true">
              <strong>{number.format(summary.pois)}</strong>
              <small>POI</small>
            </div>
          </div>
          <ul className="gis-chart-legend">
            {categories.map(({ category, count }, index) => (
              <li key={category}>
                <i style={{ background: colors[index % colors.length] }} />
                <span title={category}>{category}</span>
                <b>{number.format(count)}</b>
              </li>
            ))}
          </ul>
        </div>
      ) : (
        <p className="gis-small-note">Chưa có bản ghi điểm quan tâm trong dữ liệu được phép đọc.</p>
      )}
    </section>
  );
}
