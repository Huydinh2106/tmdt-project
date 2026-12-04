"use client";

import { useQuery } from "@tanstack/react-query";
import dynamic from "next/dynamic";
import Link from "next/link";
import {
  AdminBoundaryIcon,
  CategoryIcon,
  DatabaseIcon,
  DemographicsIcon,
  GlobeIcon,
  LoginIcon,
  PoiMarkerIcon,
} from "@/components/icons";
import { getWorkspaceSummary } from "./repository";

const AnalyticsCharts = dynamic(() => import("./analytics-charts").then((module) => module.AnalyticsCharts), {
  loading: () => <div role="status" aria-label="Đang tải biểu đồ" className="gis-skeleton gis-skeleton-chart" />,
});

const number = new Intl.NumberFormat("vi-VN");

export function AnalyticsPanel({
  userId,
  configured,
  compact = false,
}: {
  userId: string | null;
  configured: boolean;
  compact?: boolean;
}) {
  const authenticated = Boolean(userId && configured);
  const summaryQuery = useQuery({
    queryKey: ["workspace-summary", userId],
    queryFn: ({ signal }) => getWorkspaceSummary(signal),
    enabled: authenticated,
  });

  const summary = summaryQuery.data;

  const metrics = [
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

  return (
    <div className="gis-analytics-content" data-compact={compact}>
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
          <Link href="/login" className="gis-primary-button gis-inline-cta">
            <LoginIcon size={14} /> Đăng nhập
          </Link>
        </div>
      ) : (
        <>
          {!compact && (
            <div className="gis-scope-row">
              <span className="gis-scope-pill">
                <GlobeIcon size={14} /> Phạm vi: Toàn hệ thống
              </span>
            </div>
          )}

          {summaryQuery.isPending ? (
            <div role="status" aria-label="Đang tải số liệu tổng quan" className="gis-skeleton-stack">
              <div className="gis-kpis">
                <div className="gis-skeleton gis-skeleton-kpi" />
                <div className="gis-skeleton gis-skeleton-kpi" />
                <div className="gis-skeleton gis-skeleton-kpi" />
                <div className="gis-skeleton gis-skeleton-kpi" />
              </div>
              {!compact && <div className="gis-skeleton gis-skeleton-chart" />}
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
                {metrics.map(({ name, value, icon: Icon, kind }) => (
                  <div className="gis-kpi" key={name} data-kind={kind}>
                    <dt>
                      <Icon size={14} />
                      <span>{name}</span>
                    </dt>
                    <dd>{value}</dd>
                  </div>
                ))}
              </dl>

              {!compact && summary && summary.adminUnits === 0 && summary.pois === 0 && summary.demographics === 0 && (
                <div className="gis-empty">
                  <DatabaseIcon size={20} />
                  <p>Chưa có dữ liệu thị trường trong hệ thống.</p>
                </div>
              )}

              {!compact && summary && <AnalyticsCharts summary={summary} />}
            </>
          )}
        </>
      )}
    </div>
  );
}
