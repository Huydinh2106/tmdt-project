"use client";

import { Cell, Pie, PieChart, ResponsiveContainer, Tooltip } from "recharts";
import type { WorkspaceSummary } from "./repository";

const colors = ["#0d7a64", "#2563a8", "#b56b22", "#b44c3a", "#60738a", "#94a6b4"];
const number = new Intl.NumberFormat("vi-VN");
const tooltipStyle = {
  backgroundColor: "var(--gis-surface-card)",
  color: "var(--gis-text)",
  border: "1px solid var(--gis-border-strong)",
  borderRadius: 12,
  boxShadow: "var(--gis-shadow-sm)",
  fontSize: 12,
};

export function AnalyticsCharts({
  summary,
  scopeLabel,
}: {
  summary: WorkspaceSummary;
  scopeLabel?: string;
}) {
  const categories = summary.poiCategories.slice(0, 6);
  const totalDisplayed = categories.reduce((sum, item) => sum + item.count, 0);
  const shareDenominator = summary.pois > 0 ? summary.pois : totalDisplayed;
  const chartAriaLabel = scopeLabel
    ? `Biểu đồ phân bố điểm quan tâm tại ${scopeLabel}`
    : "Biểu đồ phân bố điểm quan tâm toàn hệ thống";

  return (
    <section className="gis-chart-card">
      <div className="gis-chart-header">
        <h3>Phân bố điểm quan tâm</h3>
        {categories.length > 0 && <span className="gis-chart-meta">Top {categories.length} nhóm</span>}
      </div>

      {categories.length > 0 ? (
        <div className="gis-donut-layout">
          <div className="gis-donut">
            <ResponsiveContainer width="100%" height="100%" initialDimension={{ width: 105, height: 105 }}>
              <PieChart accessibilityLayer aria-label={chartAriaLabel}>
                <Pie
                  data={categories}
                  dataKey="count"
                  nameKey="category"
                  innerRadius="66%"
                  outerRadius="95%"
                  cornerRadius={5}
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
            {categories.map(({ category, count }, index) => {
              const pct = shareDenominator > 0 ? Math.round((count / shareDenominator) * 100) : 0;
              return (
                <li key={category}>
                  <i style={{ background: colors[index % colors.length] }} />
                  <span title={category}>{category}</span>
                  <b>{number.format(count)}</b>
                  <em>{pct}%</em>
                </li>
              );
            })}
          </ul>
        </div>
      ) : (
        <p className="gis-small-note">Chưa có dữ liệu điểm quan tâm.</p>
      )}
    </section>
  );
}
