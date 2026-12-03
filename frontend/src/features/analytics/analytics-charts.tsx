"use client";

import { Bar, BarChart, CartesianGrid, Cell, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import type { AnalyticsSummary } from "./summarize";

const colors = ["#a88af6", "#61dfbd", "#62afe7", "#edbe77", "#e88ca9", "#728594"];
const number = new Intl.NumberFormat("vi-VN");
const tooltipStyle = { backgroundColor: "var(--gis-panel)", color: "var(--gis-text)", border: "1px solid var(--gis-border)", borderRadius: 7, fontSize: 12 };

export function AnalyticsCharts({ summary }: { summary: AnalyticsSummary }) {
  const distribution = summary.distribution.slice(0, 5);

  return (
    <>
      <section className="gis-chart-card">
        <h3>Cơ cấu điểm quan tâm</h3>
        {summary.poiCategories.length ? (
          <div className="gis-donut-layout">
            <div className="gis-donut">
              <ResponsiveContainer width="100%" height="100%" initialDimension={{ width: 105, height: 105 }}>
                <PieChart accessibilityLayer aria-label="Biểu đồ cơ cấu điểm quan tâm">
                  <Pie data={summary.poiCategories} dataKey="count" nameKey="name" innerRadius="64%" outerRadius="94%"
                    paddingAngle={summary.poiCategories.length > 1 ? 3 : 0} stroke="none" isAnimationActive={false}>
                    {summary.poiCategories.map(({ name }, index) => <Cell key={name} fill={colors[index]} />)}
                  </Pie>
                  <Tooltip contentStyle={tooltipStyle} itemStyle={{ color: "var(--gis-text)" }} />
                </PieChart>
              </ResponsiveContainer>
              <div className="gis-donut-total" aria-hidden="true"><strong>{number.format(summary.pois)}</strong><small>POI</small></div>
            </div>
            <ul className="gis-chart-legend">
              {summary.poiCategories.map(({ name, count }, index) => (
                <li key={name}><i style={{ background: colors[index] }} /><span title={name}>{name}</span><b>{number.format(count)}</b></li>
              ))}
            </ul>
          </div>
        ) : <p className="gis-small-note">Không có điểm quan tâm trong kết quả.</p>}
      </section>
      <section className="gis-chart-card gis-distribution">
        <h3>{summary.distributionTitle}</h3>
        <div className="gis-bar-chart" style={{ height: Math.max(101, distribution.length * 26 + 23) }}>
          <ResponsiveContainer width="100%" height="100%" initialDimension={{ width: 270, height: Math.max(101, distribution.length * 26 + 23) }}>
            <BarChart data={distribution} layout="vertical" margin={{ top: 3, right: 8, bottom: 0, left: 0 }} accessibilityLayer
              aria-label={summary.distributionTitle}>
              <CartesianGrid horizontal={false} stroke="var(--gis-border)" strokeDasharray="3 4" />
              <XAxis type="number" axisLine={false} tickLine={false} tick={{ fill: "var(--gis-muted)", fontSize: 10 }} allowDecimals={false} />
              <YAxis type="category" width={93} dataKey="name" axisLine={false} tickLine={false}
                tickFormatter={(name: string) => name.replace("Thành phố Hồ Chí Minh", "TP. HCM").replace("Bà Rịa - Vũng Tàu", "Vũng Tàu")}
                tick={{ fill: "var(--gis-muted)", fontSize: 10 }} />
              <Tooltip cursor={{ fill: "var(--gis-raised)" }} contentStyle={tooltipStyle} itemStyle={{ color: "var(--gis-text)" }} />
              <Bar dataKey="count" name="Số đối tượng" fill="var(--gis-accent)" radius={[0, 4, 4, 0]} barSize={10} isAnimationActive={false} />
            </BarChart>
          </ResponsiveContainer>
        </div>
        <ul className="sr-only">
          {distribution.map(({ name, count }) => <li key={name}>{name}, {number.format(count)} đối tượng</li>)}
        </ul>
      </section>
    </>
  );
}
