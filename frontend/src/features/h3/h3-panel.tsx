"use client";

import { useQuery } from "@tanstack/react-query";
import Link from "next/link";
import { useEffect } from "react";
import { EyeIcon, EyeOffIcon, H3GridIcon, LoginIcon, ZoomInIcon } from "@/components/icons";
import type { FeaturePanelProps } from "@/features/map/types/workspace-contracts";
import { useFilterStore } from "@/stores/filter-store";
import { defaultLayerSetting, useMapStore } from "@/stores/map-store";
import { listH3DatasetOptions } from "./repository";
import { choroplethForH3Metric, defaultH3Metrics, H3_NO_DATA_COLOR } from "./types";

const H3_MIN_ZOOM = 8;

export function H3Panel({ userId, configured, viewport }: FeaturePanelProps) {
  const h3Filter = useFilterStore((state) => state.h3);
  const setH3Filter = useFilterStore((state) => state.setH3Filter);
  const h3LayerVisible = useMapStore((state) => (state.layerSettings.h3 ?? defaultLayerSetting("h3")).visible);
  const setLayerSetting = useMapStore((state) => state.setLayerSetting);
  const setLayerChoropleth = useMapStore((state) => state.setLayerChoropleth);
  const focusPoint = useMapStore((state) => state.focusPoint);

  const canQuery = Boolean(userId && configured);
  const optionsQuery = useQuery({
    queryKey: ["h3-dataset-options", userId],
    queryFn: ({ signal }) => listH3DatasetOptions(signal),
    enabled: canQuery,
  });

  const activeMetric = defaultH3Metrics.find(({ key }) => key === h3Filter.metric) ?? defaultH3Metrics[0];

  useEffect(() => {
    setLayerChoropleth("h3", choroplethForH3Metric(activeMetric.key));
  }, [activeMetric.key, setLayerChoropleth]);

  const options = optionsQuery.data ?? [];
  const periods = Array.from(new Set(options.map((item) => item.periodStart)));
  const resolutions = Array.from(new Set(options.map((item) => item.resolution))).sort((a, b) => a - b);
  const maxValue = activeMetric.stops[activeMetric.stops.length - 1][0];
  const colorStops = activeMetric.stops.map(([value, color]) => `${color} ${100 * value / maxValue}%`);

  return (
    <div className="gis-module-content">
      <div className="gis-chart-scope">
        <H3GridIcon size={14} /> Lưới lục giác H3 (từ zoom {H3_MIN_ZOOM} trở lên)
      </div>

      {!configured ? (
        <div className="gis-empty">
          <H3GridIcon size={20} />
          <p>Dịch vụ dữ liệu hiện chưa kết nối.</p>
        </div>
      ) : !userId ? (
        <div className="gis-empty">
          <H3GridIcon size={20} />
          <p>Đăng nhập để xem lưới thị trường H3 theo kỳ và độ phân giải.</p>
          <Link href="/login" className="gis-neutral-button gis-inline-cta">
            <LoginIcon size={14} /> Đăng nhập
          </Link>
        </div>
      ) : (
        <>
          {h3LayerVisible && viewport && viewport.zoom < H3_MIN_ZOOM && (
            <div className="gis-empty" role="status">
              <ZoomInIcon size={20} />
              <p>
                Mức zoom hiện tại thấp hơn {H3_MIN_ZOOM}. Phóng to bản đồ để tải
                các ô lưới H3.
              </p>
              <button type="button" className="gis-neutral-button gis-inline-cta" onClick={() => focusPoint(viewport.center, H3_MIN_ZOOM)}>
                <ZoomInIcon size={14} /> Phóng tới zoom 8
              </button>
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

            <p className="gis-small-note">
              Phóng to để nhìn gần hơn. Chọn độ phân giải H3 cao hơn để xem các ô nhỏ hơn.
            </p>

            <div className="gis-h3-scale" aria-label={`Thang màu ${activeMetric.label}`}>
              <div className="gis-h3-scale-head">
                <b>
                  {activeMetric.label} ({activeMetric.unit})
                </b>
              </div>
              <div
                aria-hidden="true"
                className="gis-h3-scale-bar"
                style={{
                  background: `linear-gradient(90deg, ${colorStops.join(", ")})`,
                }}
              />
              <div className="gis-h3-scale-ticks" style={{ position: "relative", height: "1.2em" }}>
                {activeMetric.stops.map(([val], index) => (
                  <span key={val} style={index === activeMetric.stops.length - 1
                    ? { position: "absolute", right: 0 }
                    : { position: "absolute", left: `${100 * val / maxValue}%`, transform: index ? "translateX(-50%)" : undefined }}>
                    {index === activeMetric.stops.length - 1 ? `${val}+` : val}
                  </span>
                ))}
              </div>
              <p className="gis-small-note">
                Mỗi ô đếm toàn bộ điểm quan tâm (POI) mà nguồn ghi nhận trong kỳ đã chọn.
                Màu đậm dần giữa các mốc và giữ màu đậm nhất từ {maxValue} POI trở lên.
              </p>
              <div className="gis-legend-zero-key">
                <span>
                  <i style={{ backgroundColor: activeMetric.stops[0]?.[1] }} aria-hidden="true" />0 {activeMetric.unit}
                </span>
                <span>
                  <i style={{ backgroundColor: H3_NO_DATA_COLOR }} aria-hidden="true" />
                  Chưa có dữ liệu
                </span>
              </div>
            </div>

            <button
              type="button"
              className={h3LayerVisible ? "gis-neutral-button gis-compact-button" : "gis-primary-button"}
              aria-pressed={h3LayerVisible}
              onClick={() => setLayerSetting("h3", { visible: !h3LayerVisible })}
            >
              {h3LayerVisible ? <EyeOffIcon size={16} /> : <EyeIcon size={16} />}
              {h3LayerVisible ? "Đang hiện lớp H3 (Bấm để ẩn)" : "Hiện lớp lưới H3 trên bản đồ"}
            </button>
          </div>

          {optionsQuery.isPending ? (
            <p role="status" className="gis-small-note">
              Đang kiểm tra các kỳ dữ liệu H3 khả dụng…
            </p>
          ) : optionsQuery.isError ? (
            <div role="alert" className="gis-layer-alert">
              <span>Không thể tải danh sách kỳ H3.</span>
              <button type="button" className="gis-text-button" onClick={() => void optionsQuery.refetch()}>
                Thử lại
              </button>
            </div>
          ) : options.length === 0 ? (
            <div className="gis-empty">
              <H3GridIcon size={20} />
              <p>Chưa có bộ dữ liệu lưới H3 khả dụng trong hệ thống.</p>
            </div>
          ) : null}
        </>
      )}
    </div>
  );
}
