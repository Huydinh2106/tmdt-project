"use client";

import { useQuery } from "@tanstack/react-query";
import dynamic from "next/dynamic";
import { useState } from "react";
import {
  AdminBoundaryIcon,
  ArrowRightIcon,
  CategoryIcon,
  DatabaseIcon,
  DemographicsIcon,
  GlobeIcon,
  PoiMarkerIcon,
  WebgisAiIcon,
} from "@/components/icons";
import { adminPoiStatsQueryKey } from "@/features/admin-units/admin-unit-detail";
import {
  demographicsBundleQueryKey,
  getUnitDemographicsBundle,
} from "@/features/demographics/repository";
import type { SelectedAdminUnit, WorkspaceTab } from "@/features/map/types/workspace-contracts";
import { getPoiStats } from "@/features/poi/repository";
import { useMapStore } from "@/stores/map-store";
import { getWorkspaceSummary, type WorkspaceSummary } from "./repository";

const AnalyticsCharts = dynamic(() => import("./analytics-charts").then((module) => module.AnalyticsCharts), {
  loading: () => <div role="status" aria-label="Đang tải biểu đồ" className="gis-skeleton gis-skeleton-chart" />,
});

const number = new Intl.NumberFormat("vi-VN");
const compactFmt = new Intl.NumberFormat("vi-VN", { maximumFractionDigits: 2 });
const areaFmt = new Intl.NumberFormat("vi-VN", { maximumFractionDigits: 1 });

function formatCompactPopulation(value: number): string {
  if (value >= 1_000_000) return `${compactFmt.format(value / 1_000_000)} tr`;
  return number.format(value);
}

export function AnalyticsPanel({
  userId,
  configured,
  selectedAdminUnit = null,
  onOpenAdminDetail,
  onNavigateTab,
}: {
  userId: string | null;
  configured: boolean;
  selectedAdminUnit?: SelectedAdminUnit | null;
  onOpenAdminDetail?: () => void;
  onNavigateTab?: (tab: WorkspaceTab) => void;
}) {
  const authenticated = Boolean(userId && configured);
  const setAiPendingPrompt = useMapStore((state) => state.setAiPendingPrompt);
  const [scopeOverride, setScopeOverride] = useState<{ forUnitId: string; mode: "unit" | "system" } | null>(null);

  const effectiveScope: "unit" | "system" = !selectedAdminUnit
    ? "system"
    : scopeOverride && scopeOverride.forUnitId === selectedAdminUnit.id
      ? scopeOverride.mode
      : "unit";

  const summaryQuery = useQuery({
    queryKey: ["workspace-summary", userId],
    queryFn: ({ signal }) => getWorkspaceSummary(signal),
    enabled: authenticated && effectiveScope === "system",
  });

  const unitId = selectedAdminUnit?.id ?? null;
  const unitPoiQuery = useQuery({
    queryKey: adminPoiStatsQueryKey(userId, unitId),
    queryFn: ({ signal }) => getPoiStats({ query: "", category: "", adminUnitId: unitId, bounds: null }, signal),
    enabled: Boolean(authenticated && unitId && effectiveScope === "unit"),
    staleTime: 5 * 60 * 1000,
  });

  const unitDemoQuery = useQuery({
    queryKey: demographicsBundleQueryKey(userId, unitId),
    queryFn: ({ signal }) => getUnitDemographicsBundle(unitId!, signal),
    enabled: Boolean(authenticated && unitId && effectiveScope === "unit"),
  });

  const summary = summaryQuery.data;

  const systemMetrics = [
    {
      name: "Đơn vị hành chính",
      value: summary ? number.format(summary.adminUnits) : "—",
      icon: AdminBoundaryIcon,
      kind: "admin",
    },
    {
      name: "Điểm quan tâm",
      value: summary ? number.format(summary.pois) : "—",
      icon: PoiMarkerIcon,
      kind: "poi",
    },
    {
      name: "Kỳ dữ liệu dân số",
      value: summary ? number.format(summary.demographics) : "—",
      icon: DemographicsIcon,
      kind: "demographics",
    },
    {
      name: "Nhóm ngành POI",
      value: summary ? number.format(summary.poiCategories.length) : "—",
      icon: CategoryIcon,
      kind: "h3",
    },
  ];

  const unitPoi = unitPoiQuery.data;
  const unitDemoRecords = unitDemoQuery.data?.records ?? [];
  const latestPopRec =
    unitDemoRecords.find((record) => !record.isHistoricalPredecessor && record.population !== null) ??
    unitDemoRecords.find((record) => record.population !== null) ??
    null;

  const unitMetrics = [
    {
      name: "Điểm quan tâm",
      value: unitPoi ? number.format(unitPoi.total) : "—",
      icon: PoiMarkerIcon,
      kind: "poi",
    },
    {
      name: "Nhóm ngành POI",
      value: unitPoi ? number.format(unitPoi.byCategory.length) : "—",
      icon: CategoryIcon,
      kind: "h3",
    },
    {
      name: "Dân số",
      value:
        latestPopRec?.population != null
          ? formatCompactPopulation(latestPopRec.population)
          : unitDemoQuery.isPending
            ? "…"
            : "—",
      icon: DemographicsIcon,
      kind: "demographics",
    },
    {
      name: "Diện tích",
      value:
        unitPoi?.scopeAreaKm2 != null && unitPoi.scopeAreaKm2 > 0
          ? `${areaFmt.format(unitPoi.scopeAreaKm2)} km²`
          : "—",
      icon: AdminBoundaryIcon,
      kind: "admin",
    },
  ];

  const unitChartSummary: WorkspaceSummary | null = unitPoi
    ? {
        adminUnits: unitPoi.byWard.length,
        pois: unitPoi.total,
        demographics: unitDemoRecords.length,
        poiCategories: unitPoi.byCategory,
      }
    : null;

  const topWards = unitPoi?.byWard.slice(0, 5) ?? [];
  const topWardMax = topWards[0]?.count ?? 0;

  return (
    <div className="gis-analytics-content">
      {!configured ? (
        <div className="gis-empty">
          <DatabaseIcon size={20} />
          <p>Dịch vụ dữ liệu hiện chưa kết nối. Bạn vẫn có thể xem và thao tác với bản đồ nền.</p>
        </div>
      ) : !userId ? (
        <div className="gis-guest-card">
          <div className="gis-guest-row">
            <div className="gis-guest-icon">
              <GlobeIcon size={18} />
            </div>
            <div>
              <h3>Khám phá dữ liệu thị trường</h3>
              <p>
                Đăng nhập để xem chỉ tiêu tổng quan, ranh giới theo thời kỳ, dân số, điểm quan tâm và lưới H3.
              </p>
            </div>
          </div>
        </div>
      ) : (
        <>
          <div className="gis-scope-row">
            {selectedAdminUnit ? (
              <div
                className="gis-period-switch gis-analytics-scope-switch"
                role="group"
                aria-label="Phạm vi thống kê tổng quan"
              >
                <button
                  type="button"
                  aria-pressed={effectiveScope === "unit"}
                  title={`Thống kê theo phạm vi ${selectedAdminUnit.name}`}
                  onClick={() => setScopeOverride({ forUnitId: selectedAdminUnit.id, mode: "unit" })}
                >
                  <AdminBoundaryIcon size={13} />
                  <span className="gis-scope-unit-label">{selectedAdminUnit.name}</span>
                </button>
                <button
                  type="button"
                  aria-pressed={effectiveScope === "system"}
                  onClick={() => setScopeOverride({ forUnitId: selectedAdminUnit.id, mode: "system" })}
                >
                  <GlobeIcon size={13} />
                  <span>Toàn hệ thống</span>
                </button>
              </div>
            ) : (
              <span className="gis-scope-pill">
                <GlobeIcon size={14} /> Phạm vi: Toàn hệ thống
              </span>
            )}
          </div>

          {effectiveScope === "unit" && selectedAdminUnit ? (
            unitPoiQuery.isPending ? (
              <div
                role="status"
                aria-label={`Đang tải tổng quan ${selectedAdminUnit.name}`}
                className="gis-skeleton-stack"
              >
                <div className="gis-kpis">
                  <div className="gis-skeleton gis-skeleton-kpi" />
                  <div className="gis-skeleton gis-skeleton-kpi" />
                  <div className="gis-skeleton gis-skeleton-kpi" />
                  <div className="gis-skeleton gis-skeleton-kpi" />
                </div>
                <div className="gis-skeleton gis-skeleton-chart" />
              </div>
            ) : unitPoiQuery.isError ? (
              <div role="alert" className="gis-layer-alert">
                <span>Không thể tải số liệu tổng quan của {selectedAdminUnit.name}.</span>
                <button type="button" className="gis-text-button" onClick={() => void unitPoiQuery.refetch()}>
                  Thử lại
                </button>
              </div>
            ) : (
              <>
                <dl className="gis-kpis" aria-label={`Chỉ tiêu tổng quan tại ${selectedAdminUnit.name}`}>
                  {unitMetrics.map(({ name, value, icon: Icon, kind }) => (
                    <div className="gis-kpi" key={name} data-kind={kind}>
                      <dt>
                        <Icon size={14} />
                        <span>{name}</span>
                      </dt>
                      <dd>{value}</dd>
                    </div>
                  ))}
                </dl>

                {unitChartSummary && (
                  <AnalyticsCharts summary={unitChartSummary} scopeLabel={selectedAdminUnit.name} />
                )}

                {topWards.length > 0 && (
                  <section className="gis-chart-card" aria-label="Phường/xã tập trung nhiều POI nhất">
                    <div className="gis-chart-header">
                      <h3>Khu vực sôi động nhất</h3>
                      <span className="gis-chart-meta">Top {topWards.length} xã/phường</span>
                    </div>
                    <ul className="gis-ward-rank-list">
                      {topWards.map((ward) => {
                        const widthPct = topWardMax > 0 ? Math.max(8, Math.round((ward.count / topWardMax) * 100)) : 0;
                        return (
                          <li key={ward.adminUnitId} className="gis-ward-rank-item">
                            <div className="gis-ward-rank-row">
                              <span title={ward.name}>{ward.name}</span>
                              <b>{number.format(ward.count)} POI</b>
                            </div>
                            <div className="gis-ward-rank-track" aria-hidden="true">
                              <span style={{ width: `${widthPct}%` }} />
                            </div>
                          </li>
                        );
                      })}
                    </ul>
                  </section>
                )}

                <div className="gis-overview-context-actions">
                  {onOpenAdminDetail && (
                    <button type="button" className="gis-neutral-button" onClick={onOpenAdminDetail}>
                      <span>Chi tiết địa bàn</span>
                      <ArrowRightIcon size={13} />
                    </button>
                  )}
                  {onNavigateTab && (
                    <button
                      type="button"
                      className="gis-inline-ai-chip"
                      onClick={() => {
                        setAiPendingPrompt(
                          `Phân tích bức tranh thị trường, cơ cấu ngành POI và khu vực tập trung thương mại nổi bật tại ${selectedAdminUnit.name}`,
                        );
                        onNavigateTab("ai");
                      }}
                    >
                      <WebgisAiIcon size={13} />
                      <span>Hỏi AI</span>
                    </button>
                  )}
                </div>
              </>
            )
          ) : summaryQuery.isPending ? (
            <div role="status" aria-label="Đang tải số liệu tổng quan" className="gis-skeleton-stack">
              <div className="gis-kpis">
                <div className="gis-skeleton gis-skeleton-kpi" />
                <div className="gis-skeleton gis-skeleton-kpi" />
                <div className="gis-skeleton gis-skeleton-kpi" />
                <div className="gis-skeleton gis-skeleton-kpi" />
              </div>
              <div className="gis-skeleton gis-skeleton-chart" />
            </div>
          ) : summaryQuery.isError ? (
            <div role="alert" className="gis-layer-alert">
              <span>Không thể tải số liệu tổng quan.</span>
              <button type="button" className="gis-text-button" onClick={() => void summaryQuery.refetch()}>
                Thử lại
              </button>
            </div>
          ) : (
            <>
              <dl className="gis-kpis" aria-label="Chỉ tiêu tổng quan toàn hệ thống">
                {systemMetrics.map(({ name, value, icon: Icon, kind }) => (
                  <div className="gis-kpi" key={name} data-kind={kind}>
                    <dt>
                      <Icon size={14} />
                      <span>{name}</span>
                    </dt>
                    <dd>{value}</dd>
                  </div>
                ))}
              </dl>

              {summary && summary.adminUnits === 0 && summary.pois === 0 && summary.demographics === 0 && (
                <div className="gis-empty">
                  <DatabaseIcon size={20} />
                  <p>Chưa có dữ liệu thị trường trong hệ thống.</p>
                </div>
              )}

              {summary && <AnalyticsCharts summary={summary} />}
            </>
          )}
        </>
      )}
    </div>
  );
}
