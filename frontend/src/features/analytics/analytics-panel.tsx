"use client";

import { useQuery } from "@tanstack/react-query";
import { BarChart3, Box, Database, FolderPlus, Hexagon, LogIn, MapPin, MapPinned, Users } from "lucide-react";
import dynamic from "next/dynamic";
import Link from "next/link";
import type { WorkspaceTab } from "@/features/map/types/workspace-contracts";
import { getWorkspaceSummary } from "./repository";

const AnalyticsCharts = dynamic(() => import("./analytics-charts").then((module) => module.AnalyticsCharts), {
  loading: () => (
    <p role="status" className="gis-chart-placeholder">
      Đang mở biểu đồ…
    </p>
  ),
});

const number = new Intl.NumberFormat("vi-VN");

export function AnalyticsPanel({
  userId,
  configured,
  limited,
  onNavigateTab,
}: {
  userId: string | null;
  configured: boolean;
  limited: boolean;
  onNavigateTab: (tab: WorkspaceTab) => void;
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
      name: "Tỉnh/xã hiện hành",
      value: summary ? number.format(summary.adminUnits) : "—",
      icon: Box,
      kind: "admin",
    },
    {
      name: "Điểm quan tâm",
      value: summary ? number.format(summary.pois) : "—",
      icon: MapPin,
      kind: "poi",
    },
    {
      name: "Bản ghi dân số",
      value: summary ? number.format(summary.demographics) : "—",
      icon: Users,
      kind: "demographics",
    },
    {
      name: "Nhóm POI chính",
      value: summary ? number.format(summary.poiCategories.length) : "—",
      icon: Hexagon,
      kind: "h3",
    },
  ];

  return (
    <div className="gis-analytics-content">
      <div className="gis-chart-scope">
        <BarChart3 size={14} aria-hidden="true" />
        Tổng quan toàn bộ dữ liệu được phép đọc
      </div>

      {!configured ? (
        <div className="gis-empty">
          <Database size={20} aria-hidden="true" />
          <p>
            Supabase chưa được cấu hình. Bản đồ nền WeMap Việt Nam vẫn hoạt động độc lập; điền cấu hình Supabase ở{" "}
            <code>.env.local</code> để đọc dữ liệu thật.
          </p>
        </div>
      ) : !userId ? (
        <div className="gis-empty">
          <LogIn size={20} aria-hidden="true" />
          <p>
            Bạn đang xem bản đồ nền Việt Nam ở chế độ khách. Đăng nhập để tra cứu địa giới, dân số, POI, lưới H3 và
            quản lý lớp GeoJSON cá nhân.
          </p>
          <Link href="/login" className="gis-primary-button gis-inline-cta">
            <LogIn size={15} aria-hidden="true" /> Đăng nhập bằng Email OTP
          </Link>
        </div>
      ) : (
        <>
          <dl className="gis-kpis" aria-label="Tổng quan toàn bộ dữ liệu được phép đọc" aria-busy={summaryQuery.isPending}>
            {metrics.map(({ name, value, icon: Icon, kind }) => (
              <div className="gis-kpi" key={name} data-kind={kind}>
                <dt>
                  <Icon size={15} aria-hidden="true" />
                  {name}
                </dt>
                <dd>{summaryQuery.isPending || summaryQuery.isError ? "—" : value}</dd>
              </div>
            ))}
          </dl>

          {summaryQuery.isPending && (
            <p role="status" className="gis-small-note">
              Đang tải số liệu tổng quan từ Supabase…
            </p>
          )}

          {summaryQuery.isError && (
            <p role="alert" className="gis-small-note">
              Không thể tải tổng quan dữ liệu.{" "}
              <button type="button" className="gis-text-button" onClick={() => void summaryQuery.refetch()}>
                Thử lại
              </button>
            </p>
          )}

          {limited && (
            <p className="gis-small-note">
              Một hoặc nhiều lớp đang bật trên bản đồ chạm ngưỡng 250 đối tượng/lần tải. Phóng to để xem đầy đủ chi
              tiết.
            </p>
          )}

          {summary && summary.adminUnits === 0 && summary.pois === 0 && summary.demographics === 0 && (
            <div className="gis-empty">
              <Database size={20} aria-hidden="true" />
              <p>Cơ sở dữ liệu chưa có dữ liệu thị trường chung. Nạp địa giới, nhân khẩu học, POI hoặc H3 để bắt đầu.</p>
            </div>
          )}

          {summary && <AnalyticsCharts summary={summary} />}
        </>
      )}

      <section className="gis-chart-card">
        <h3>Không gian tính năng</h3>
        <div className="gis-module-shortcuts">
          <button type="button" className="gis-neutral-button" onClick={() => onNavigateTab("admin")}>
            <MapPinned size={15} aria-hidden="true" /> Tra cứu địa giới
          </button>
          <button type="button" className="gis-neutral-button" onClick={() => onNavigateTab("demographics")}>
            <Users size={15} aria-hidden="true" /> Dân số &amp; thu nhập
          </button>
          <button type="button" className="gis-neutral-button" onClick={() => onNavigateTab("poi")}>
            <MapPin size={15} aria-hidden="true" /> Điểm quan tâm (POI)
          </button>
          <button type="button" className="gis-neutral-button" onClick={() => onNavigateTab("h3")}>
            <Hexagon size={15} aria-hidden="true" /> Lưới thị trường H3
          </button>
          <button type="button" className="gis-neutral-button" onClick={() => onNavigateTab("custom-layers")}>
            <FolderPlus size={15} aria-hidden="true" /> Lớp GeoJSON cá nhân
          </button>
        </div>
      </section>
    </div>
  );
}
