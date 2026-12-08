"use client";

import type { Feature } from "geojson";
import { useEffect, useEffectEvent, useRef, useState, type ReactNode } from "react";
import {
  AdminBoundaryIcon,
  AlertIcon,
  BufferZoneIcon,
  CrosshairIcon,
  FocusIcon,
  InfoIcon,
  MaximizeIcon,
  MinimizeIcon,
  MinusIcon,
  PlusIcon,
  RefreshIcon,
  SpinnerIcon,
  WifiOffIcon,
  ZoomInIcon,
} from "@/components/icons";
import { H3_FOCUS_ZOOM, H3_MIN_ZOOM, H3_NO_DATA_COLOR } from "@/features/h3/types";
import type { LayerDefinition } from "@/features/layers/catalog";
import { POI_LEGEND_CATEGORIES, poiCategoryColor } from "@/features/poi/types";
import { useFilterStore } from "@/stores/filter-store";
import { ADMIN_PROVINCE_EXIT_ZOOM, useMapStore } from "@/stores/map-store";
import { wemapProvider } from "../providers/wemap-provider";
import type {
  MapBufferOverlay,
  MapChoroplethScale,
  MapController,
  MapOverlay,
  MapPadding,
  MapPickedPoint,
  MapSelection,
  MapZoomEvent,
} from "../types/map-provider";
import type { MapFocusCommand } from "../types/workspace-contracts";

// Keep exit zoom strictly below ADMIN_PROVINCE_EXIT_ZOOM so zooming out of a province
// immediately restores the cached nationwide province boundaries without triggering a commune query.
const PROVINCE_EXIT_MAX_ZOOM = ADMIN_PROVINCE_EXIT_ZOOM - 0.02;
const PROVINCE_EXIT_ZOOM_OUT_STEP = 0.5;
const VIEWPORT_SETTLE_MS = 110;
const legendNumFmt = new Intl.NumberFormat("vi-VN", { maximumFractionDigits: 1 });

function formatLegendStop(value: number): string {
  if (value >= 1_000_000) return `${legendNumFmt.format(value / 1_000_000)} tr`;
  if (value >= 10_000) return `${legendNumFmt.format(value / 1_000)}k`;
  return legendNumFmt.format(value);
}

function computeFitPadding(container: HTMLElement | null, expanded: boolean): MapPadding {
  if (!container || expanded) return 48;
  const width = container.clientWidth;
  const height = container.clientHeight;
  if (!width || !height) return 48;

  let top = 80;
  let bottom = 36;
  let left = 36;
  let right = 36;

  if (width >= 991) {
    const { leftPanelOpen, rightPanelOpen } = useMapStore.getState();
    const containerRect = container.getBoundingClientRect();
    const railRect = document.getElementById("gis-nav-rail")?.getBoundingClientRect();
    const sidebarRect = document.getElementById("gis-sidebar")?.getBoundingClientRect();
    const inspectorRect = document.getElementById("gis-inspector")?.getBoundingClientRect();

    const railEdge = railRect && railRect.width > 0 ? railRect.right - containerRect.left : 84;
    const sidebarEdge =
      sidebarRect && sidebarRect.width > 0
        ? sidebarRect.right - containerRect.left
        : railEdge + 8 + Math.min(310, Math.max(275, width * 0.186));
    const rightWidth =
      inspectorRect && inspectorRect.width > 0 ? inspectorRect.width : Math.min(338, Math.max(296, width * 0.21));

    top = 78;
    bottom = 32;
    left = leftPanelOpen ? Math.round(sidebarEdge) + 18 : Math.round(railEdge) + 24;
    right = rightPanelOpen ? Math.round(rightWidth) + 28 : 64;
  } else {
    top = 80;
    bottom = 80;
    left = 32;
    right = 32;
  }

  const minVisibleWidth = Math.min(260, Math.round(width * 0.45));
  if (left + right > width - minVisibleWidth) {
    const maxHorizontal = Math.max(0, width - minVisibleWidth);
    const scale = maxHorizontal / (left + right);
    left = Math.floor(left * scale);
    right = Math.floor(right * scale);
  }

  const minVisibleHeight = Math.min(220, Math.round(height * 0.45));
  if (top + bottom > height - minVisibleHeight) {
    const maxVertical = Math.max(0, height - minVisibleHeight);
    const scale = maxVertical / (top + bottom);
    top = Math.floor(top * scale);
    bottom = Math.floor(bottom * scale);
  }

  return { top, bottom, left, right };
}

type LegendLayer = {
  slug: string;
  name: string;
  kind: LayerDefinition["kind"];
  color: string;
};

function formatHudBufferSummary(zone: MapBufferOverlay): string {
  const fmt = (m: number) =>
    m >= 1000 ? `${(m / 1000).toFixed(1).replace(/\.0$/, "").replace(".", ",")} km` : `${Math.round(m)} m`;
  const prefix = zone.label ? `${zone.label} · ` : "";
  if (zone.radiiMeters && zone.radiiMeters.length >= 2) {
    const sorted = [...zone.radiiMeters].sort((a, b) => a - b);
    return `${prefix}Đa vành ${sorted.map(fmt).join(" · ")}`;
  }
  return `${prefix}${zone.label ? "" : "Bán kính "}${fmt(zone.radiusMeters)}`;
}

type CanvasProps = {
  mapEnabled: boolean;
  authenticated: boolean;
  overlays: MapOverlay[];
  legendLayers: LegendLayer[];
  activeChoropleth: MapChoroplethScale | null;
  anyLayerFetching: boolean;
  highlightFeature: Feature | null;
  bufferZone: MapBufferOverlay | null;
  bufferPickMode: boolean;
  isBufferPanelActive: boolean;
  onPickBufferPoint: (picked: MapPickedPoint) => void;
  onCancelBufferPick: () => void;
  onOpenBufferPanel: () => void;
  onClearBuffer: () => void;
  selection: MapSelection | null;
  focusCommand: MapFocusCommand | null;
  scopedProvince: { name: string; count: number } | null;
  provinceScopeId: string | null;
  provinceScopeActive: boolean;
  onSelect: (selection: MapSelection | null) => void;
  onExitProvinceScope: () => void;
  onClearScope: () => void;
  expanded: boolean;
  onExpand: () => void;
  h3ZoomHint: boolean;
  limited: boolean;
  periodControl?: ReactNode;
  layerControl?: ReactNode;
};

export function MapCanvas({
  mapEnabled,
  authenticated,
  overlays,
  legendLayers,
  activeChoropleth,
  anyLayerFetching,
  highlightFeature,
  bufferZone,
  bufferPickMode,
  isBufferPanelActive,
  onPickBufferPoint,
  onCancelBufferPick,
  onOpenBufferPanel,
  onClearBuffer,
  selection,
  focusCommand,
  scopedProvince,
  provinceScopeId,
  provinceScopeActive,
  onSelect,
  onExitProvinceScope,
  onClearScope,
  expanded,
  onExpand,
  h3ZoomHint,
  limited,
  periodControl,
  layerControl,
}: CanvasProps) {
  const host = useRef<HTMLDivElement>(null);
  const mapRef = useRef<MapController | null>(null);
  const viewportTimerRef = useRef<number | null>(null);
  const scopeTrackRef = useRef<{ provinceId: string | null; anchorZoom: number | null; fitted: boolean }>({
    provinceId: null,
    anchorZoom: null,
    fitted: false,
  });
  const [map, setMap] = useState<MapController | null>(null);
  const [failed, setFailed] = useState(false);
  const [overlayFailed, setOverlayFailed] = useState(false);
  const [basemapError, setBasemapError] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [localFallback, setLocalFallback] = useState(false);
  const basemapMode = useMapStore((state) => state.basemapMode);
  const setBasemapMode = useMapStore((state) => state.setBasemapMode);
  const hoveredFeature = useMapStore((state) => state.hoveredFeature);
  const poiDisplayMode = useMapStore((state) => state.poiDisplayMode);
  const activePoiCategory = useFilterStore((state) => state.poi.category);
  const setPoiFilter = useFilterStore((state) => state.setPoiFilter);
  const poiLegendVisible = legendLayers.some((layer) => layer.kind === "poi");
  const useFallbackBasemap = !mapEnabled || localFallback;
  const reportSelection = useEffectEvent((next: MapSelection | null) => onSelect(next));
  const reportPickedPoint = useEffectEvent((picked: MapPickedPoint) => onPickBufferPoint(picked));
  const getFitPadding = useEffectEvent(() => computeFitPadding(host.current, expanded));
  const handleZoom = useEffectEvent((event: MapZoomEvent) => {
    if (!event.userInitiated) return;
    if (event.zoom >= event.previousZoom) return;
    if (!provinceScopeActive || !scopeTrackRef.current.provinceId) return;

    const anchorZoom = scopeTrackRef.current.anchorZoom ?? event.previousZoom;
    const exitZoom = Math.min(PROVINCE_EXIT_MAX_ZOOM, anchorZoom - PROVINCE_EXIT_ZOOM_OUT_STEP);
    if (event.zoom < exitZoom) {
      scopeTrackRef.current = { provinceId: null, anchorZoom: null, fitted: false };
      if (viewportTimerRef.current !== null) {
        window.clearTimeout(viewportTimerRef.current);
        viewportTimerRef.current = null;
      }
      const currentMap = mapRef.current;
      if (currentMap) {
        useMapStore.getState().setViewport(currentMap.getViewport());
      }
      onExitProvinceScope();
    }
  });

  useEffect(() => {
    const container = host.current;
    if (!container) return;
    const abort = new AbortController();
    const setViewport = useMapStore.getState().setViewport;
    let controller: MapController | undefined;
    let stopViewport: (() => void) | undefined;
    let stopZoom: (() => void) | undefined;
    let stopSelection: (() => void) | undefined;
    let stopPickPoint: (() => void) | undefined;
    let stopBasemapError: (() => void) | undefined;

    wemapProvider
      .mount(container, abort.signal, useFallbackBasemap)
      .then((mounted) => {
        if (abort.signal.aborted) {
          mounted.destroy();
          return;
        }
        controller = mounted;
        mapRef.current = mounted;
        const flushViewport = () => {
          if (viewportTimerRef.current !== null) {
            window.clearTimeout(viewportTimerRef.current);
            viewportTimerRef.current = null;
          }
          setViewport(mounted.getViewport());
        };
        const scheduleViewport = () => {
          if (viewportTimerRef.current !== null) {
            window.clearTimeout(viewportTimerRef.current);
          }
          viewportTimerRef.current = window.setTimeout(() => {
            viewportTimerRef.current = null;
            setViewport(mounted.getViewport());
          }, VIEWPORT_SETTLE_MS);
        };
        stopViewport = mounted.onViewportChange(scheduleViewport);
        stopZoom = mounted.onZoom((event) => handleZoom(event));
        stopSelection = mounted.onSelect((next) => reportSelection(next));
        stopPickPoint = mounted.onPickPoint((picked) => reportPickedPoint(picked));
        stopBasemapError = mounted.onBasemapError((isFailed) => setBasemapError(isFailed));
        mounted.resetView({ padding: getFitPadding(), duration: 0 });
        flushViewport();
        setMap(mounted);
      })
      .catch(() => {
        if (!abort.signal.aborted) setFailed(true);
      });

    return () => {
      abort.abort();
      if (viewportTimerRef.current !== null) {
        window.clearTimeout(viewportTimerRef.current);
        viewportTimerRef.current = null;
      }
      stopViewport?.();
      stopZoom?.();
      stopSelection?.();
      stopPickPoint?.();
      stopBasemapError?.();
      controller?.destroy();
      mapRef.current = null;
      setMap(null);
      setBasemapError(false);
      setViewport(null);
    };
  }, [useFallbackBasemap, attempt]);

  useEffect(() => {
    const container = host.current;
    if (!container || !map) return;
    const observer = new ResizeObserver(() => {
      map.resize();
    });
    observer.observe(container);
    return () => observer.disconnect();
  }, [map]);

  useEffect(() => {
    if (!map) return;
    let current = true;
    let hasError = false;
    try {
      map.setOverlays(overlays);
    } catch {
      hasError = true;
    }
    queueMicrotask(() => {
      if (current) setOverlayFailed(hasError);
    });
    return () => {
      current = false;
    };
  }, [map, overlays]);

  useEffect(() => {
    map?.setBasemapMode(basemapMode);
  }, [map, basemapMode]);

  useEffect(() => {
    map?.setHighlight(highlightFeature);
  }, [map, highlightFeature]);

  useEffect(() => {
    map?.setExternalHover(hoveredFeature);
  }, [map, hoveredFeature]);

  useEffect(() => {
    map?.setBufferZone(bufferZone);
  }, [map, bufferZone]);

  useEffect(() => {
    map?.setPointPickMode(bufferPickMode);
  }, [map, bufferPickMode]);

  useEffect(() => {
    map?.showSelection(selection);
  }, [map, selection]);

  useEffect(() => {
    if (!provinceScopeId) {
      scopeTrackRef.current = { provinceId: null, anchorZoom: null, fitted: false };
      return;
    }
    if (scopeTrackRef.current.provinceId !== provinceScopeId) {
      scopeTrackRef.current = {
        provinceId: provinceScopeId,
        anchorZoom: map ? map.getViewport().zoom : null,
        fitted: false,
      };
    } else if (scopeTrackRef.current.anchorZoom === null && map) {
      scopeTrackRef.current.anchorZoom = map.getViewport().zoom;
    }
  }, [map, provinceScopeId]);

  useEffect(() => {
    if (!map || !focusCommand) return;
    let targetZoom: number | null;
    if (focusCommand.type === "bounds") {
      targetZoom = map.fitBounds(focusCommand.bounds, {
        padding: focusCommand.padding ?? getFitPadding(),
        maxZoom: focusCommand.maxZoom,
      });
    } else {
      targetZoom = map.flyTo(focusCommand.at, focusCommand.zoom);
    }
    if (targetZoom !== null && scopeTrackRef.current.provinceId) {
      scopeTrackRef.current = {
        provinceId: scopeTrackRef.current.provinceId,
        anchorZoom: scopeTrackRef.current.fitted
          ? Math.min(scopeTrackRef.current.anchorZoom ?? targetZoom, targetZoom)
          : targetZoom,
        fitted: true,
      };
    }
  }, [map, focusCommand]);

  function retry(fallback = localFallback) {
    setFailed(false);
    setOverlayFailed(false);
    setBasemapError(false);
    setMap(null);
    setLocalFallback(fallback);
    setAttempt((value) => value + 1);
  }

  function zoomToH3Level() {
    if (!map) return;
    const current = map.getViewport();
    map.flyTo(current.center, H3_FOCUS_ZOOM);
  }

  const [legendOpen, setLegendOpen] = useState(
    () => typeof window !== "undefined" && window.matchMedia("(min-width: 1200px)").matches,
  );
  const showBasemapError = basemapError && basemapMode !== "vector";
  const showTopLeft = Boolean(
    periodControl ||
      useFallbackBasemap ||
      scopedProvince ||
      bufferPickMode ||
      bufferZone ||
      anyLayerFetching ||
      showBasemapError,
  );

  return (
    <section
      className="gis-map"
      data-basemap={basemapMode}
      data-picking={bufferPickMode || undefined}
      aria-label="Khung bản đồ Việt Nam"
      id="ban-do"
      tabIndex={-1}
    >
      <div ref={host} className="map-host absolute inset-0" />

      {showTopLeft && (
        <div className="gis-map-top-left">
          {periodControl}
          {bufferPickMode && (
            <div className="gis-map-buffer-pill gis-map-pick-pill gis-map-glass" role="status" aria-live="polite">
              <CrosshairIcon size={14} className="gis-map-pill-accent" />
              <span>Bấm lên bản đồ để chấm điểm khảo sát bán kính</span>
              <button
                type="button"
                className="gis-inline-chip"
                onClick={onCancelBufferPick}
                title="Thoát chế độ chấm điểm (Esc)"
              >
                Hủy
              </button>
            </div>
          )}
          {scopedProvince && (
            <div className="gis-map-context-pill gis-map-glass" role="status">
              <AdminBoundaryIcon size={14} className="gis-map-pill-accent" />
              <div className="gis-map-context-text">
                <strong>{scopedProvince.name}</strong>
                <small>{scopedProvince.count} xã/phường</small>
              </div>
              <button
                type="button"
                className="gis-inline-chip"
                onClick={onClearScope}
                title="Bỏ chọn địa bàn đang xem"
              >
                Bỏ chọn
              </button>
            </div>
          )}
          {bufferZone && !bufferPickMode && (
            <div className="gis-map-buffer-pill gis-map-glass" role="status">
              <BufferZoneIcon size={14} className="gis-map-pill-accent" />
              <span>{formatHudBufferSummary(bufferZone)}</span>
              {!isBufferPanelActive && authenticated && (
                <button
                  type="button"
                  className="gis-inline-chip"
                  onClick={onOpenBufferPanel}
                  title="Mở bảng số liệu dân cư, thu nhập & POI trong vùng bán kính"
                >
                  Số liệu
                </button>
              )}
              <button
                type="button"
                className="gis-inline-chip"
                onClick={onClearBuffer}
                title="Xóa vòng phân tích bán kính"
              >
                Xóa vòng
              </button>
            </div>
          )}
          {anyLayerFetching && (
            <div className="gis-map-fetching-pill gis-map-glass" role="status" aria-live="polite">
              <SpinnerIcon size={13} className="gis-spin" />
              <span>Đang tải dữ liệu…</span>
            </div>
          )}
          {showBasemapError && (
            <div className="gis-map-basemap-error-pill gis-map-glass" role="status">
              <AlertIcon size={14} />
              <span>Không tải được ảnh vệ tinh</span>
              <button
                type="button"
                className="gis-inline-chip"
                onClick={() => setBasemapMode("vector")}
                title="Chuyển về bản đồ mặc định"
              >
                Về bản đồ
              </button>
            </div>
          )}
          {useFallbackBasemap && (
            <div className="gis-map-offline-pill gis-map-glass" role="status">
              <WifiOffIcon size={14} />
              <span>Bản đồ ngoại tuyến</span>
              {mapEnabled && localFallback && (
                <button
                  type="button"
                  className="gis-inline-chip"
                  onClick={() => retry(false)}
                  title="Kết nối lại bản đồ trực tuyến"
                >
                  <RefreshIcon size={12} /> Kết nối lại
                </button>
              )}
            </div>
          )}
        </div>
      )}

      <div className="gis-map-tools">
        <div className="gis-map-tool-group gis-map-glass">
          <button
            className="gis-icon"
            type="button"
            title="Phóng to"
            aria-label="Phóng to"
            disabled={!map}
            onClick={() => map?.zoomIn()}
          >
            <PlusIcon size={18} />
          </button>
          <button
            className="gis-icon"
            type="button"
            title="Thu nhỏ"
            aria-label="Thu nhỏ"
            disabled={!map}
            onClick={() => map?.zoomOut()}
          >
            <MinusIcon size={18} />
          </button>
        </div>
        <button
          className="gis-icon gis-map-glass"
          type="button"
          title="Về toàn cảnh Việt Nam"
          aria-label="Về toàn cảnh Việt Nam"
          disabled={!map}
          onClick={() => {
            onExitProvinceScope();
            map?.resetView({ padding: computeFitPadding(host.current, expanded) });
          }}
        >
          <FocusIcon size={18} />
        </button>
        <button
          className="gis-icon gis-map-glass"
          type="button"
          aria-label={expanded ? "Thu gọn bản đồ" : "Mở rộng toàn màn hình"}
          title={expanded ? "Thu gọn bản đồ" : "Mở rộng toàn màn hình"}
          onClick={onExpand}
        >
          {expanded ? <MinimizeIcon size={16} /> : <MaximizeIcon size={16} />}
        </button>
        {layerControl && (
          <>
            <span className="gis-map-tool-divider" aria-hidden="true" />
            {layerControl}
          </>
        )}
      </div>

      {map && authenticated && legendLayers.length > 0 && (
        <details
          className="gis-legend gis-map-glass"
          open={legendOpen}
          onToggle={(event) => setLegendOpen(event.currentTarget.open)}
        >
          <summary>Chú giải</summary>
          <ul>
            {legendLayers.map((layer) => (
              <li key={layer.slug}>
                <i data-kind={layer.kind} style={{ color: layer.color }} aria-hidden="true" />
                <span title={layer.name}>{layer.name}</span>
              </li>
            ))}
          </ul>
          {poiLegendVisible && (
            <div className="gis-legend-poi">
              <div className="gis-legend-score-label">
                <span>Nhóm địa điểm</span>
                {activePoiCategory ? (
                  <button
                    type="button"
                    className="gis-legend-poi-reset"
                    onClick={() => setPoiFilter({ category: "" })}
                    title="Hiện tất cả nhóm địa điểm"
                  >
                    Tất cả
                  </button>
                ) : (
                  <span>{poiDisplayMode === "heatmap" ? "Bản đồ nhiệt" : "Gom cụm ≤ zoom 14"}</span>
                )}
              </div>
              <div className="gis-legend-poi-grid" role="group" aria-label="Lọc nhanh nhóm địa điểm">
                {POI_LEGEND_CATEGORIES.map((entry) => {
                  const pressed = activePoiCategory === entry.category;
                  return (
                    <button
                      key={entry.category}
                      type="button"
                      className="gis-legend-poi-btn"
                      aria-pressed={pressed}
                      title={pressed ? "Bỏ lọc nhóm này" : `Lọc nhóm ${entry.category}`}
                      onClick={() => setPoiFilter({ category: pressed ? "" : entry.category })}
                    >
                      <i style={{ backgroundColor: entry.color }} aria-hidden="true" />
                      <span>{entry.label}</span>
                    </button>
                  );
                })}
                {activePoiCategory &&
                  !POI_LEGEND_CATEGORIES.some((entry) => entry.category === activePoiCategory) && (
                    <button
                      type="button"
                      className="gis-legend-poi-btn"
                      aria-pressed={true}
                      title="Bỏ lọc nhóm này"
                      onClick={() => setPoiFilter({ category: "" })}
                    >
                      <i style={{ backgroundColor: poiCategoryColor(activePoiCategory) }} aria-hidden="true" />
                      <span>{activePoiCategory}</span>
                    </button>
                  )}
              </div>
              {poiDisplayMode === "heatmap" && (
                <div className="gis-legend-poi-heat">
                  <div className="gis-legend-poi-heat-ramp" aria-hidden="true" />
                  <div className="gis-legend-poi-heat-labels">
                    <span>Thưa</span>
                    <span>Tập trung cao</span>
                  </div>
                </div>
              )}
            </div>
          )}
          {activeChoropleth && activeChoropleth.stops.length >= 2 && (
            <div className="gis-legend-score">
              <div className="gis-legend-score-label">
                <span>{activeChoropleth.label ?? "Chỉ số H3"}</span>
                {activeChoropleth.unit && <span>({activeChoropleth.unit})</span>}
              </div>
              {activeChoropleth.contextLabel && (
                <p className="gis-legend-context">{activeChoropleth.contextLabel}</p>
              )}
              <div
                className="gis-legend-ramp"
                aria-hidden="true"
                style={{
                  background: `linear-gradient(90deg, ${activeChoropleth.stops.map(([, color]) => color).join(", ")})`,
                }}
              />
              <p>
                {activeChoropleth.stops.map(([val], index) => (
                  <span key={val}>
                    {index === activeChoropleth.stops.length - 1
                      ? `${formatLegendStop(val)}+`
                      : formatLegendStop(val)}
                  </span>
                ))}
              </p>
              <div className="gis-legend-zero-key">
                <span>
                  <i style={{ backgroundColor: activeChoropleth.stops[0]?.[1] }} aria-hidden="true" />
                  {formatLegendStop(activeChoropleth.stops[0]?.[0] ?? 0)} {activeChoropleth.unit ?? ""}
                </span>
                <span>
                  <i
                    style={{ backgroundColor: activeChoropleth.fallbackColor ?? H3_NO_DATA_COLOR }}
                    aria-hidden="true"
                  />
                  Chưa có dữ liệu
                </span>
              </div>
            </div>
          )}
        </details>
      )}

      {map && (h3ZoomHint || limited) && (
        <div className="gis-map-hints" aria-live="polite">
          {h3ZoomHint && (
            <div role="status" className="gis-map-hint-pill gis-map-glass">
              <ZoomInIcon size={14} />
              <span>Lưới H3 hiển thị từ mức zoom {H3_MIN_ZOOM}.</span>
              <button type="button" className="gis-inline-chip" onClick={zoomToH3Level}>
                Phóng tới zoom {H3_MIN_ZOOM}
              </button>
            </div>
          )}
          {limited && (
            <div role="status" className="gis-map-hint-pill gis-map-glass">
              <InfoIcon size={14} />
              <span>Đang giới hạn số đối tượng hiển thị · Phóng to để xem đầy đủ.</span>
            </div>
          )}
        </div>
      )}

      {!map && !failed && (
        <p role="status" className="gis-map-loading gis-map-glass">
          <SpinnerIcon size={16} className="gis-spin" />
          Đang tải bản đồ…
        </p>
      )}

      {(failed || overlayFailed) && (
        <div role="alert" className="gis-map-message gis-map-glass">
          <AlertIcon size={20} />
          <p>
            {failed
              ? "Không thể kết nối bản đồ nền. Vui lòng kiểm tra mạng hoặc thử chế độ ngoại tuyến."
              : "Một số lớp bản đồ chưa thể hiển thị."}
          </p>
          <div className="gis-message-actions">
            <button className="gis-primary-button gis-compact-button" type="button" onClick={() => retry(localFallback)}>
              Thử lại
            </button>
            {mapEnabled && !useFallbackBasemap && (
              <button className="gis-neutral-button gis-compact-button" type="button" onClick={() => retry(true)}>
                Bản đồ ngoại tuyến
              </button>
            )}
          </div>
        </div>
      )}
    </section>
  );
}
