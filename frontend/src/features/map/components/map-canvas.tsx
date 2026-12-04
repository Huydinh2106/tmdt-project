"use client";

import type { Feature } from "geojson";
import { useEffect, useEffectEvent, useRef, useState } from "react";
import {
  AdminBoundaryIcon,
  AlertIcon,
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
import { useMapStore } from "@/stores/map-store";
import { wemapProvider } from "../providers/wemap-provider";
import type { MapController, MapOverlay, MapPadding, MapSelection } from "../types/map-provider";
import type { MapFocusCommand } from "../types/workspace-contracts";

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
    const measuredLeft = document.getElementById("gis-sidebar")?.getBoundingClientRect().width ?? 0;
    const measuredRight = document.getElementById("gis-inspector")?.getBoundingClientRect().width ?? 0;
    const leftWidth = measuredLeft > 0 ? measuredLeft : Math.min(322, Math.max(286, width * 0.198));
    const rightWidth = measuredRight > 0 ? measuredRight : Math.min(338, Math.max(301, width * 0.216));

    top = 78;
    bottom = 32;
    left = leftPanelOpen ? Math.round(leftWidth) + 28 : 42;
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

type CanvasProps = {
  mapEnabled: boolean;
  overlays: MapOverlay[];
  highlightFeature: Feature | null;
  selection: MapSelection | null;
  focusCommand: MapFocusCommand | null;
  scopedProvince: { name: string; count: number } | null;
  onSelect: (selection: MapSelection | null) => void;
  onResetView: () => void;
  expanded: boolean;
  onExpand: () => void;
  h3ZoomHint: boolean;
  limited: boolean;
};

export function MapCanvas({
  mapEnabled,
  overlays,
  highlightFeature,
  selection,
  focusCommand,
  scopedProvince,
  onSelect,
  onResetView,
  expanded,
  onExpand,
  h3ZoomHint,
  limited,
}: CanvasProps) {
  const host = useRef<HTMLDivElement>(null);
  const [map, setMap] = useState<MapController | null>(null);
  const [failed, setFailed] = useState(false);
  const [overlayFailed, setOverlayFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [localFallback, setLocalFallback] = useState(false);
  const useFallbackBasemap = !mapEnabled || localFallback;
  const reportSelection = useEffectEvent((next: MapSelection | null) => onSelect(next));
  const getFitPadding = useEffectEvent(() => computeFitPadding(host.current, expanded));

  useEffect(() => {
    const container = host.current;
    if (!container) return;
    const abort = new AbortController();
    const setViewport = useMapStore.getState().setViewport;
    let controller: MapController | undefined;
    let stopViewport: (() => void) | undefined;
    let stopSelection: (() => void) | undefined;

    wemapProvider
      .mount(container, abort.signal, useFallbackBasemap)
      .then((mounted) => {
        if (abort.signal.aborted) {
          mounted.destroy();
          return;
        }
        controller = mounted;
        const reportViewport = () => setViewport(mounted.getViewport());
        stopViewport = mounted.onViewportChange(reportViewport);
        stopSelection = mounted.onSelect((next) => reportSelection(next));
        reportViewport();
        setMap(mounted);
      })
      .catch(() => {
        if (!abort.signal.aborted) setFailed(true);
      });

    return () => {
      abort.abort();
      stopViewport?.();
      stopSelection?.();
      controller?.destroy();
      setMap(null);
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
    map?.setHighlight(highlightFeature);
  }, [map, highlightFeature]);

  useEffect(() => {
    map?.showSelection(selection);
  }, [map, selection]);

  useEffect(() => {
    if (!map || !focusCommand) return;
    if (focusCommand.type === "bounds") {
      map.fitBounds(focusCommand.bounds, {
        padding: focusCommand.padding ?? getFitPadding(),
        maxZoom: focusCommand.maxZoom,
      });
    } else {
      map.flyTo(focusCommand.at, focusCommand.zoom);
    }
  }, [map, focusCommand]);

  function retry(fallback = localFallback) {
    setFailed(false);
    setOverlayFailed(false);
    setMap(null);
    setLocalFallback(fallback);
    setAttempt((value) => value + 1);
  }

  function zoomToH3Level() {
    if (!map) return;
    const current = map.getViewport();
    map.flyTo(current.center, 8.5);
  }

  return (
    <section className="gis-map" aria-label="Khung bản đồ Việt Nam" id="ban-do" tabIndex={-1}>
      <div ref={host} className="map-host absolute inset-0" />

      {(useFallbackBasemap || scopedProvince) && (
        <div className="gis-map-top-left">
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
                onClick={() => {
                  onResetView();
                  map?.resetView();
                }}
                title="Quay lại xem tất cả tỉnh/thành phố cả nước"
              >
                Xem cả nước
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
            onResetView();
            map?.resetView();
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
      </div>

      {map && (h3ZoomHint || limited) && (
        <div className="gis-map-hints" aria-live="polite">
          {h3ZoomHint && (
            <div role="status" className="gis-map-hint-pill gis-map-glass">
              <ZoomInIcon size={14} />
              <span>Lưới H3 hiển thị từ mức zoom 8.</span>
              <button type="button" className="gis-inline-chip" onClick={zoomToH3Level}>
                Phóng tới zoom 8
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
