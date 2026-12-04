"use client";

import { useQuery } from "@tanstack/react-query";
import { Eye, Hexagon, ZoomIn } from "lucide-react";
import Link from "next/link";
import { useEffect } from "react";
import type { FeaturePanelProps } from "@/features/map/types/workspace-contracts";
import { useFilterStore } from "@/stores/filter-store";
import { useMapStore } from "@/stores/map-store";
import { listH3DatasetOptions } from "./repository";
import { defaultH3Metrics } from "./types";

const H3_MIN_ZOOM = 8;

export function H3Panel({ userId, configured, viewport }: FeaturePanelProps) {
  const h3Filter = useFilterStore((state) => state.h3);
  const setH3Filter = useFilterStore((state) => state.setH3Filter);
  const setLayerSetting = useMapStore((state) => state.setLayerSetting);
  const setLayerChoropleth = useMapStore((state) => state.setLayerChoropleth);

  const canQuery = Boolean(userId && configured);
  const optionsQuery = useQuery({
    queryKey: ["h3-dataset-options", userId],
    queryFn: ({ signal }) => listH3DatasetOptions(signal),
    enabled: canQuery,
  });

  const activeMetric = defaultH3Metrics.find(({ key }) => key === h3Filter.metric) ?? defaultH3Metrics[0];

  useEffect(() => {
    setLayerChoropleth("h3", {
      property: "metricValue",
      stops: activeMetric.stops,
      fallbackColor: "#2c3d46",
      label: activeMetric.label,
      unit: activeMetric.unit,
    });
  }, [activeMetric, setLayerChoropleth]);

  const options = optionsQuery.data ?? [];
  const periods = Array.from(new Set(options.map((item) => item.periodStart)));
  const resolutions = Array.from(new Set(options.map((item) => item.resolution))).sort((a, b) => a - b);
  const zoomReady = Boolean(viewport && viewport.zoom >= H3_MIN_ZOOM);

  return (
    <div className="gis-module-content">
      <div className="gis-chart-scope">
        <Hexagon size={14} aria-hidden="true" /> Lưới lục giác H3 (từ zoom {H3_MIN_ZOOM} trở lên)
      </div>

      {!configured ? (
        <div className="gis-empty">
          <Hexagon size={20} aria-hidden="true" />
          <p>Supabase chưa được cấu hình.</p>
        </div>
      ) : !userId ? (
        <div className="gis-empty">
          <Hexagon size={20} aria-hidden="true" />
          <p>Đăng nhập để xem lưới thị trường H3 theo kỳ và độ phân giải.</p>
          <Link href="/login" className="gis-primary-button gis-inline-cta">
            Đăng nhập
          </Link>
        </div>
      ) : (
        <>
          {!zoomReady && (
            <div className="gis-empty" role="status">
              <ZoomIn size={20} aria-hidden="true" />
              <p>
                Mức zoom hiện tại ({viewport?.zoom.toFixed(1) ?? "—"}) thấp hơn {H3_MIN_ZOOM}. Phóng to bản đồ để tải
                các ô lưới H3.
              </p>
            </div>
          )}

          <div className="gis-filter-form">
            <label>
              <span>Chỉ số hiển thị</span>
              <span className="gis-field">
                <select
                  value={h3Filter.metric}
                  onChange={(event) => setH3Filter({ metric: event.target.value })}
                >
                  {defaultH3Metrics.map((metric) => (
                    <option key={metric.key} value={metric.key}>
                      {metric.label} ({metric.unit})
                    </option>
                  ))}
                </select>
              </span>
            </label>

            <div className="gis-field-row">
              <label>
                <span>Kỳ dữ liệu</span>
                <span className="gis-field">
                  <select
                    value={h3Filter.periodStart ?? ""}
                    onChange={(event) => setH3Filter({ periodStart: event.target.value || null })}
                  >
                    <option value="">Mới nhất khả dụng</option>
                    {periods.map((period) => (
                      <option key={period} value={period}>
                        {period}
                      </option>
                    ))}
                  </select>
                </span>
              </label>

              <label>
                <span>Độ phân giải H3</span>
                <span className="gis-field">
                  <select
                    value={h3Filter.resolution ?? ""}
                    onChange={(event) =>
                      setH3Filter({ resolution: event.target.value ? Number(event.target.value) : null })
                    }
                  >
                    <option value="">Mặc định</option>
                    {resolutions.map((res) => (
                      <option key={res} value={res}>
                        Cấp {res}
                      </option>
                    ))}
                  </select>
                </span>
              </label>
            </div>

            <div className="gis-h3-scale" aria-label={`Thang màu ${activeMetric.label}`}>
              <div className="gis-h3-scale-head">
                <span>Thấp</span>
                <b>
                  {activeMetric.label} ({activeMetric.unit})
                </b>
                <span>Cao</span>
              </div>
              <div
                aria-hidden="true"
                className="gis-h3-scale-bar"
                style={{
                  background: `linear-gradient(90deg, ${activeMetric.stops.map(([, color]) => color).join(", ")})`,
                }}
              />
            </div>

            <button
              type="button"
              className="gis-primary-button"
              onClick={() => setLayerSetting("h3", { visible: true })}
            >
              <Eye size={15} aria-hidden="true" /> Bật lớp lưới H3 trên bản đồ
            </button>
          </div>

          {optionsQuery.isPending ? (
            <p role="status" className="gis-small-note">
              Đang kiểm tra các kỳ dữ liệu H3 khả dụng…
            </p>
          ) : optionsQuery.isError ? (
            <p role="alert" className="gis-small-note">
              Không thể tải danh sách kỳ H3.{" "}
              <button type="button" className="gis-text-button" onClick={() => void optionsQuery.refetch()}>
                Thử lại
              </button>
            </p>
          ) : options.length === 0 ? (
            <div className="gis-empty">
              <Hexagon size={20} aria-hidden="true" />
              <p>Chưa có bộ dữ liệu H3 trong cơ sở dữ liệu. Nạp `h3_market_grid` để hiển thị theo kỳ.</p>
            </div>
          ) : null}

          <p className="gis-small-note">
            Khung mở rộng cho Minh: tùy chỉnh thang màu, chú giải phân biệt 0 với thiếu dữ liệu và danh sách chỉ số
            chính thức trong <code>features/h3/</code>.
          </p>
        </>
      )}
    </div>
  );
}
