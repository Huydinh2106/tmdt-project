"use client";

import type { Feature } from "geojson";
import { Compass, Crosshair, MapPin, Maximize, Minimize, Minus, Plus, RefreshCw, TriangleAlert } from "lucide-react";
import { useEffect, useEffectEvent, useRef, useState } from "react";
import { layerColors } from "@/features/layers/catalog";
import { useMapStore } from "@/stores/map-store";
import { wemapProvider } from "../providers/wemap-provider";
import type { MapChoroplethScale, MapController, MapOverlay, MapSelection } from "../types/map-provider";
import type { MapFocusCommand } from "../types/workspace-contracts";

type CanvasProps = {
  mapEnabled: boolean;
  dark: boolean;
  overlays: MapOverlay[];
  highlightFeature: Feature | null;
  selection: MapSelection | null;
  focusCommand: MapFocusCommand | null;
  onSelect: (selection: MapSelection | null) => void;
  expanded: boolean;
  onExpand: () => void;
  h3ZoomHint: boolean;
  adminLevelHint: string | null;
  activeChoropleth: MapChoroplethScale | null;
};

export function MapCanvas({
  mapEnabled,
  dark,
  overlays,
  highlightFeature,
  selection,
  focusCommand,
  onSelect,
  expanded,
  onExpand,
  h3ZoomHint,
  adminLevelHint,
  activeChoropleth,
}: CanvasProps) {
  const host = useRef<HTMLDivElement>(null);
  const [map, setMap] = useState<MapController | null>(null);
  const [failed, setFailed] = useState(false);
  const [overlayFailed, setOverlayFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [localFallback, setLocalFallback] = useState(false);
  const useFallbackBasemap = !mapEnabled || localFallback;
  const readDark = useEffectEvent(() => dark);
  const reportSelection = useEffectEvent((next: MapSelection | null) => onSelect(next));

  useEffect(() => {
    const container = host.current;
    if (!container) return;
    const abort = new AbortController();
    const setViewport = useMapStore.getState().setViewport;
    let controller: MapController | undefined;
    let stopViewport: (() => void) | undefined;
    let stopSelection: (() => void) | undefined;

    wemapProvider
      .mount(container, abort.signal, useFallbackBasemap, readDark())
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
    map?.setDark(dark);
  }, [map, dark]);

  useEffect(() => {
    map?.showSelection(selection);
  }, [map, selection]);

  useEffect(() => {
    if (!map || !focusCommand) return;
    if (focusCommand.type === "bounds") {
      map.fitBounds(focusCommand.bounds, {
        padding: focusCommand.padding,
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

  const visibleOverlays = overlays.filter(({ opacity }) => opacity > 0);
  const subtitle = !mapEnabled
    ? "Chế độ mô phỏng · thiếu WEMAP_WEB_TOKEN"
    : localFallback
      ? "Nền dự phòng · mất kết nối WeMap"
      : adminLevelHint
        ? `Bản đồ nền WeMap · ${adminLevelHint}`
        : "Bản đồ nền WeMap";

  return (
    <section className="gis-map" aria-label="Khung bản đồ Việt Nam" id="ban-do" tabIndex={-1}>
      <div ref={host} className="map-host absolute inset-0" />
      <div className="gis-map-location gis-map-glass">
        <span className="gis-location-icon">
          <MapPin size={17} aria-hidden="true" />
        </span>
        <span>
          <strong>Việt Nam</strong>
          <small>{subtitle}</small>
        </span>
        {mapEnabled && localFallback && (
          <button
            type="button"
            className="gis-inline-chip"
            onClick={() => retry(false)}
            title="Kết nối lại bản đồ nền WeMap"
          >
            <RefreshCw size={12} aria-hidden="true" /> Thử WeMap
          </button>
        )}
      </div>

      <div className="gis-map-tools">
        <div className="gis-compass gis-map-glass" aria-label="Bản đồ hướng bắc">
          <span>B</span>
          <Compass size={25} strokeWidth={1.35} aria-hidden="true" />
        </div>
        <div className="gis-map-tool-group gis-map-glass">
          <button
            className="gis-icon"
            type="button"
            title="Phóng to"
            aria-label="Phóng to"
            disabled={!map}
            onClick={() => map?.zoomIn()}
          >
            <Plus size={19} aria-hidden="true" />
          </button>
          <button
            className="gis-icon"
            type="button"
            title="Thu nhỏ"
            aria-label="Thu nhỏ"
            disabled={!map}
            onClick={() => map?.zoomOut()}
          >
            <Minus size={19} aria-hidden="true" />
          </button>
        </div>
        <button
          className="gis-icon gis-map-glass"
          type="button"
          title="Về phạm vi Việt Nam"
          aria-label="Về phạm vi Việt Nam"
          disabled={!map}
          onClick={() => map?.resetView()}
        >
          <Crosshair size={18} aria-hidden="true" />
        </button>
        <button
          className="gis-icon gis-map-glass"
          type="button"
          aria-label={expanded ? "Thu gọn bản đồ" : "Mở bản đồ toàn màn hình"}
          title={expanded ? "Thu gọn bản đồ" : "Mở bản đồ toàn màn hình"}
          onClick={onExpand}
        >
          {expanded ? <Minimize size={17} aria-hidden="true" /> : <Maximize size={17} aria-hidden="true" />}
        </button>
      </div>

      {map && h3ZoomHint && (
        <div role="status" className="gis-zoom-hint gis-map-glass">
          Lưới H3 hiển thị từ mức <strong>zoom 8</strong> trở lên. Phóng to để tải các ô lục giác.
        </div>
      )}

      {map && visibleOverlays.length > 0 && (
        <details className="gis-legend gis-map-glass" open>
          <summary>Chú giải bản đồ</summary>
          <ul>
            {[...visibleOverlays].reverse().map(({ id, kind, color }) => (
              <li key={id}>
                <i data-kind={kind} style={{ color }} />
                {kind === "poi"
                  ? "Điểm quan tâm"
                  : kind === "admin"
                    ? "Địa giới hành chính"
                    : kind === "demographics"
                      ? "Nhân khẩu học"
                      : kind === "h3"
                        ? "Lưới thị trường H3"
                        : "Lớp cá nhân"}
              </li>
            ))}
          </ul>
          {activeChoropleth && visibleOverlays.some(({ kind }) => kind === "h3") && (
            <div className="gis-legend-score" style={{ color: layerColors.h3 }}>
              <div
                aria-hidden="true"
                style={{
                  background: `linear-gradient(90deg, ${activeChoropleth.stops.map(([, c]) => c).join(", ")})`,
                }}
              />
              <p>
                <span>{activeChoropleth.stops[0]?.[0] ?? 0}</span>
                <span>
                  {activeChoropleth.label ?? "Chỉ số H3"}
                  {activeChoropleth.unit ? ` (${activeChoropleth.unit})` : ""}
                </span>
                <span>{activeChoropleth.stops[activeChoropleth.stops.length - 1]?.[0] ?? ""}</span>
              </p>
            </div>
          )}
        </details>
      )}

      {!map && !failed && (
        <p role="status" className="gis-map-message gis-map-glass">
          Đang tải bản đồ Việt Nam…
        </p>
      )}

      {(failed || overlayFailed) && (
        <div role="alert" className="gis-map-message gis-map-glass">
          <TriangleAlert size={20} aria-hidden="true" />
          <p>{failed ? "Không thể tải bản đồ WeMap. Kiểm tra kết nối mạng, token hoặc WebGL." : "Một số lớp bản đồ không thể hiển thị."}</p>
          <div className="gis-message-actions">
            <button className="gis-neutral-button" type="button" onClick={() => retry(localFallback)}>
              Thử lại
            </button>
            {mapEnabled && !useFallbackBasemap && (
              <button className="gis-neutral-button" type="button" onClick={() => retry(true)}>
                Dùng nền dự phòng
              </button>
            )}
          </div>
        </div>
      )}
    </section>
  );
}
