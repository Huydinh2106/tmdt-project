"use client";

import { useQuery } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { EyeIcon, FocusIcon, H3GridIcon, ZoomInIcon } from "@/components/icons";
import {
  ContextualAiCta,
  GuestPromptCard,
  PanelScopeBar,
  PanelShell,
  PanelStatusBanner,
} from "@/components/workspace-panel/panel-primitives";
import type { FeaturePanelProps } from "@/features/map/types/workspace-contracts";
import { useFilterStore, type H3FilterState } from "@/stores/filter-store";
import { defaultLayerSetting, useMapStore } from "@/stores/map-store";
import { resolveH3Dataset } from "./dataset-selection";
import { PotentialRanking } from "./potential-ranking";
import { listH3DatasetOptions } from "./repository";
import {
  choroplethForH3Metric,
  defaultH3Metrics,
  formatH3ResolutionLabel,
  formatH3SourceLabel,
  H3_FOCUS_ZOOM,
  H3_MIN_ZOOM,
  H3_NO_DATA_COLOR,
  h3Sectors,
  pickClosestH3Resolution,
  recommendedH3ResolutionForZoom,
} from "./types";

const number = new Intl.NumberFormat("vi-VN");
const compactDec = new Intl.NumberFormat("vi-VN", { maximumFractionDigits: 1 });

function formatH3StopValue(value: number, isLast: boolean): string {
  const suffix = isLast ? "+" : "";
  if (value >= 1_000_000) return `${compactDec.format(value / 1_000_000)} tr${suffix}`;
  if (value >= 10_000) return `${compactDec.format(value / 1_000)} N${suffix}`;
  return `${number.format(value)}${suffix}`;
}

export function H3Panel({
  userId,
  configured,
  viewport,
  onSelectFeature,
  onNavigateTab,
}: FeaturePanelProps) {
  const [replacementNotice, setReplacementNotice] = useState("");
  const h3Filter = useFilterStore((state) => state.h3);
  const setH3Filter = useFilterStore((state) => state.setH3Filter);
  const h3LayerVisible = useMapStore((state) => (state.layerSettings.h3 ?? defaultLayerSetting("h3")).visible);
  const autoH3Resolution = useMapStore((state) => state.autoH3Resolution);
  const h3ZoomActive = useMapStore((state) => state.h3ZoomActive);
  const setLayerSetting = useMapStore((state) => state.setLayerSetting);
  const setLayerChoropleth = useMapStore((state) => state.setLayerChoropleth);
  const focusPoint = useMapStore((state) => state.focusPoint);

  const canQuery = Boolean(userId && configured);
  const optionsQuery = useQuery({
    queryKey: ["h3-dataset-options", userId],
    queryFn: ({ signal }) => listH3DatasetOptions(signal),
    enabled: canQuery,
    staleTime: 5 * 60 * 1000,
  });

  const options = canQuery && optionsQuery.isSuccess ? optionsQuery.data : [];
  const { periods, resolutions, sources, selected } = resolveH3Dataset(options, h3Filter);

  const availableMetrics = selected?.availableMetrics?.length
    ? defaultH3Metrics.filter((m) => selected.availableMetrics!.includes(m.key))
    : [defaultH3Metrics[0]];
  const metricOptions = availableMetrics.length > 0 ? availableMetrics : [defaultH3Metrics[0]];
  const activeMetric = metricOptions.find(({ key }) => key === h3Filter.metric) ?? metricOptions[0];
  const [mode, sector] = activeMetric.key.split(".");
  const sectorOptions = h3Sectors.filter(({ key }) => metricOptions.some((m) => m.key === `${mode}.${key}`));
  const modes = [...new Set(metricOptions.map(({ key }) => key.split(".")[0]))];

  const zoomRecommended = viewport ? autoH3Resolution : recommendedH3ResolutionForZoom(undefined);
  const closestZoomResolution = pickClosestH3Resolution(resolutions, zoomRecommended) ?? zoomRecommended;
  const effectiveResolution = selected?.resolution ?? h3Filter.resolution ?? closestZoomResolution;
  const activeScale = choroplethForH3Metric(activeMetric.key, effectiveResolution, {
    periodStart: selected?.periodStart ?? h3Filter.periodStart,
  });

  useEffect(() => {
    setLayerChoropleth(
      "h3",
      choroplethForH3Metric(activeMetric.key, effectiveResolution, {
        periodStart: selected?.periodStart ?? h3Filter.periodStart,
      }),
    );
  }, [activeMetric.key, effectiveResolution, h3Filter.periodStart, selected?.periodStart, setLayerChoropleth]);

  const filterApplied = Boolean(
    selected &&
      selected.periodStart === h3Filter.periodStart &&
      selected.resolution === h3Filter.resolution &&
      selected.source === h3Filter.source &&
      activeMetric.key === h3Filter.metric,
  );

  const { periodStart, resolution, source } = h3Filter;
  if (
    selected &&
    periodStart &&
    resolution !== null &&
    source &&
    (periodStart !== selected.periodStart || resolution !== selected.resolution || source !== selected.source)
  ) {
    const notice =
      `Bộ dữ liệu kỳ ${periodStart}, cấp ${resolution} không còn khả dụng. ` +
      `Đã chuyển sang kỳ ${selected.periodStart}, cấp ${selected.resolution}.`;
    if (notice !== replacementNotice) setReplacementNotice(notice);
  }

  useEffect(() => {
    if (selected && !filterApplied) setH3Filter({ ...selected, metric: activeMetric.key });
  }, [selected, filterApplied, activeMetric.key, setH3Filter]);

  function changeFilter(change: Partial<H3FilterState>) {
    if (!selected) return;
    const preferred = { ...selected, metric: activeMetric.key, ...change };
    const next = resolveH3Dataset(options, preferred).selected;
    if (next) {
      setReplacementNotice("");
      setH3Filter({ ...next, metric: preferred.metric });
      if (!h3LayerVisible) {
        setLayerSetting("h3", { visible: true });
      }
    }
  }

  function showH3OnMap() {
    setLayerSetting("h3", { visible: true });
    if (viewport && !h3ZoomActive) {
      focusPoint(viewport.center, H3_FOCUS_ZOOM);
    }
  }

  const belowMinZoom = Boolean(viewport && !h3ZoomActive);
  const resolutionFarFromZoom = Boolean(
    selected && !belowMinZoom && Math.abs(selected.resolution - closestZoomResolution) >= 2,
  );
  const showRanking = mode === "potential" && filterApplied && h3LayerVisible &&
    h3ZoomActive && viewport && viewport.zoom >= H3_MIN_ZOOM;

  const aiPrompt = `Phân tích ${activeMetric.label} (${activeScale.unit}) trong vùng xem, cấp ${effectiveResolution}, kỳ ${selected?.periodStart}, nguồn ${selected?.source}. ${activeMetric.scopeDescription}`;

  if (!configured || !userId) {
    return (
      <PanelShell>
        <GuestPromptCard
          configured={configured}
          icon={H3GridIcon}
          title="Lưới mật độ thị trường H3"
          description="Đăng nhập để phân tích mật độ điểm bán và chỉ số thị trường theo ô lục giác ở nhiều cấp độ phân giải."
        />
      </PanelShell>
    );
  }

  return (
    <PanelShell
      stickyTop={
        <>
          <PanelScopeBar
            selectedAdminUnit={null}
            usingAdminScope={false}
            zoom={viewport?.zoom ?? null}
          />

          <div className="gis-filter-form">
            <label>
              <span>Chỉ số hiển thị</span>
              <span className="gis-field">
                <select
                  disabled={!selected}
                  value={mode}
                  onChange={(event) => {
                    const next = event.target.value;
                    const preferred = metricOptions.find((m) => m.key === `${next}.${sector}`)
                      ?? metricOptions.find((m) => m.key.split(".")[0] === next);
                    if (preferred) changeFilter({ metric: preferred.key });
                  }}
                >
                  {modes.map((key) => (
                    <option key={key} value={key}>
                      {key === "sectors" ? "Mật độ theo ngành (điểm/ô)"
                        : key === "potential" ? "Tiềm năng (người/điểm)"
                        : metricOptions.find((m) => m.key === key)?.label}
                    </option>
                  ))}
                </select>
              </span>
            </label>
            {sector && (
              <label>
                <span>Nhóm ngành</span>
                <span className="gis-field">
                  <select value={sector} onChange={(event) => changeFilter({ metric: `${mode}.${event.target.value}` })}>
                    {sectorOptions.map((item) => <option key={item.key} value={item.key}>{item.label}</option>)}
                  </select>
                </span>
              </label>
            )}
          </div>
        </>
      }
    >
      {!h3LayerVisible ? (
        <PanelStatusBanner
          tone="info"
          message={`Lớp lưới lục giác đang tắt (hiển thị từ mức zoom ${H3_MIN_ZOOM}).`}
          actions={
            <button
              type="button"
              className="gis-neutral-button gis-compact-button"
              style={{ minHeight: "1.82rem", padding: "0 0.68rem", fontSize: "0.68rem" }}
              onClick={showH3OnMap}
            >
              <EyeIcon size={13} />
              <span>Hiện lưới H3</span>
            </button>
          }
        />
      ) : belowMinZoom && viewport ? (
        <PanelStatusBanner
          tone="warning"
          message={`Mức phóng hiện tại (${viewport.zoom.toFixed(1)}) thấp hơn ngưỡng hiển thị lưới (zoom ${H3_MIN_ZOOM}).`}
          actions={
            <button
              type="button"
              className="gis-neutral-button gis-compact-button"
              style={{ minHeight: "1.82rem", padding: "0 0.68rem", fontSize: "0.68rem" }}
              onClick={() => focusPoint(viewport.center, H3_FOCUS_ZOOM)}
            >
              <ZoomInIcon size={13} />
              <span>Phóng tới zoom {H3_FOCUS_ZOOM}</span>
            </button>
          }
        />
      ) : null}

      {resolutionFarFromZoom && selected && (
        <PanelStatusBanner
          tone="warning"
          message={`Cấp ${selected.resolution} đang khá lệch với mức phóng hiện tại.`}
          actions={
            <button
              type="button"
              className="gis-text-button"
              onClick={() => changeFilter({ resolution: closestZoomResolution })}
            >
              <FocusIcon size={12} style={{ display: "inline", marginRight: 3, verticalAlign: "-2px" }} />
              Khớp sang Cấp {closestZoomResolution}
            </button>
          }
        />
      )}

      <div className="gis-filter-form">
        <label>
          <span>Độ phân giải lưới (quy mô ô)</span>
          <span className="gis-field">
            <select
              disabled={!selected}
              value={selected?.resolution ?? ""}
              onChange={(event) => changeFilter({ resolution: Number(event.target.value) })}
            >
              {!selected && <option value="">—</option>}
              {resolutions.map((res) => (
                <option key={res} value={res}>
                  {formatH3ResolutionLabel(res)}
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
                disabled={!selected}
                value={selected?.periodStart ?? ""}
                onChange={(event) => changeFilter({ periodStart: event.target.value })}
              >
                {!selected && <option value="">—</option>}
                {periods.map((period) => (
                  <option key={period} value={period}>
                    {period}
                  </option>
                ))}
              </select>
            </span>
          </label>

          <label>
            <span>Bộ dữ liệu</span>
            <span className="gis-field">
              <select
                disabled={!selected}
                value={selected?.source ?? ""}
                onChange={(event) => changeFilter({ source: event.target.value })}
              >
                {!selected && <option value="">—</option>}
                {sources.map((src) => (
                  <option key={src} value={src}>
                    {formatH3SourceLabel(src)}
                  </option>
                ))}
              </select>
            </span>
          </label>
        </div>

        {selected && (
          <section className="gis-chart-card" aria-label={`Thang màu ${activeMetric.label}`}>
            <div className="gis-chart-header">
              <h3>{activeMetric.shortLabel} ({activeScale.unit})</h3>
              {typeof selected.cellCount === "number" && (
                <span className="gis-chart-meta">
                  {number.format(selected.cellCount)} ô
                  {mode === "poiCount" && typeof selected.zeroCellCount === "number" && selected.zeroCellCount > 0
                    ? ` (gồm ${number.format(selected.zeroCellCount)} ô 0 điểm)`
                    : " trong bộ dữ liệu"}
                </span>
              )}
            </div>
            <div
              className="gis-legend-ramp"
              aria-hidden="true"
              style={{
                background: `linear-gradient(90deg, ${activeScale.stops.map(([, color]) => color).join(", ")})`,
              }}
            />
            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                gap: "0.35rem",
                marginTop: "0.28rem",
                fontSize: "0.6875rem",
                color: "var(--gis-muted)",
                fontVariantNumeric: "tabular-nums",
              }}
            >
              {activeScale.stops.map(([val], index) => (
                <span key={val}>
                  {formatH3StopValue(val, index === activeScale.stops.length - 1)}
                </span>
              ))}
            </div>
            <div className="gis-legend-zero-key">
              <span>
                <i style={{ backgroundColor: activeScale.stops[0]?.[1] }} aria-hidden="true" />
                {activeMetric.key === "incomeEst"
                  ? formatH3StopValue(activeScale.stops[0]?.[0] ?? 0, false)
                  : `0 ${activeMetric.unit}`}
              </span>
              <span>
                <i style={{ backgroundColor: H3_NO_DATA_COLOR }} aria-hidden="true" />
                {mode === "potential" ? "Thiếu dữ liệu hoặc 0 điểm" : "Chưa có dữ liệu"}
              </span>
            </div>
            <p className="gis-small-note">{activeMetric.scopeDescription}</p>
          </section>
        )}

        {showRanking && selected && viewport && (
          <PotentialRanking
            userId={userId}
            viewport={viewport}
            dataset={selected}
            metric={activeMetric.key}
            onSelectFeature={onSelectFeature}
            onNavigateTab={onNavigateTab}
            aiPrompt={aiPrompt}
          />
        )}

        <p className="gis-small-note">
          Cấp 7–9 phù hợp phân tích mật độ toàn thành phố và khu phố; Cấp 10–11 phù hợp soi chi tiết từng tuyến phố.
        </p>

        {selected && replacementNotice && (
          <PanelStatusBanner tone="info" message={replacementNotice} />
        )}
      </div>

      {optionsQuery.isPending ? (
        <div role="status" aria-label="Đang tải cấu hình lưới H3" className="gis-skeleton-stack">
          <div className="gis-skeleton gis-skeleton-kpi" />
        </div>
      ) : optionsQuery.isError ? (
        <PanelStatusBanner
          tone="danger"
          message="Không thể tải danh sách kỳ dữ liệu H3."
          actions={
            <button type="button" className="gis-text-button" onClick={() => void optionsQuery.refetch()}>
              Thử lại
            </button>
          }
        />
      ) : options.length === 0 ? (
        <div className="gis-empty">
          <H3GridIcon size={20} />
          <p>Chưa có bộ dữ liệu lưới H3 khả dụng trong hệ thống.</p>
        </div>
      ) : showRanking ? null : (
        <ContextualAiCta
          label="Nhờ WebGIS AI phân tích vùng này"
          prompt={aiPrompt}
          onNavigateTab={onNavigateTab}
        />
      )}
    </PanelShell>
  );
}
