"use client";

import { Compass, Crosshair, MapPin, Maximize, Minimize, Minus, Plus, TriangleAlert } from "lucide-react";
import { useEffect, useEffectEvent, useRef, useState } from "react";
import { layerColors } from "@/features/layers/catalog";
import { useMapStore } from "@/stores/map-store";
import { wemapProvider } from "../providers/wemap-provider";
import type { MapController, MapOverlay, MapSelection } from "../types/map-provider";

type CanvasProps = {
  remote: boolean;
  demo: boolean;
  dark: boolean;
  overlays: MapOverlay[];
  selection: MapSelection | null;
  focusRequest: MapSelection | null;
  onSelect: (selection: MapSelection | null) => void;
  expanded: boolean;
  onExpand: () => void;
};

export function MapCanvas({ remote, demo, dark, overlays, selection, focusRequest, onSelect, expanded, onExpand }: CanvasProps) {
  const host = useRef<HTMLDivElement>(null);
  const [map, setMap] = useState<MapController | null>(null);
  const [failed, setFailed] = useState(false);
  const [overlayFailed, setOverlayFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [localFallback, setLocalFallback] = useState(false);
  const regional = !remote || localFallback;
  const readDark = useEffectEvent(() => dark);
  const reportSelection = useEffectEvent((next: MapSelection | null) => onSelect(next));

  useEffect(() => {
    if (!host.current) return;
    const abort = new AbortController();
    const setViewport = useMapStore.getState().setViewport;
    let controller: MapController | undefined;
    let stopViewport: (() => void) | undefined;
    let stopSelection: (() => void) | undefined;

    wemapProvider.mount(host.current, abort.signal, regional, readDark()).then((mounted) => {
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
    }).catch(() => {
      if (!abort.signal.aborted) setFailed(true);
    });

    return () => {
      abort.abort();
      stopViewport?.();
      stopSelection?.();
      controller?.destroy();
      setViewport(null);
    };
  }, [regional, attempt]);

  useEffect(() => {
    if (!map) return;
    let current = true;
    let failed = false;
    try { map.setOverlays(overlays); } catch { failed = true; }
    queueMicrotask(() => { if (current) setOverlayFailed(failed); });
    return () => { current = false; };
  }, [map, overlays]);

  useEffect(() => { map?.setDark(dark); }, [map, dark]);
  useEffect(() => { map?.showSelection(selection); }, [map, selection]);
  useEffect(() => { if (map && focusRequest) map.focus(focusRequest); }, [map, focusRequest]);

  function retry(fallback = localFallback) {
    setFailed(false);
    setOverlayFailed(false);
    setMap(null);
    setLocalFallback(fallback);
    setAttempt((value) => value + 1);
  }

  return (
    <section className="gis-map" aria-label="Khung bản đồ" id="ban-do" tabIndex={-1}>
      <div ref={host} className="map-host absolute inset-0" />
      <div className="gis-map-location gis-map-glass">
        <span className="gis-location-icon"><MapPin size={17} aria-hidden="true" /></span>
        <span><strong>{regional ? "Nam Bộ, Việt Nam" : "Việt Nam"}</strong>
          <small>{regional ? demo ? "Nền khu vực · Natural Earth" : "Nền khu vực · thiếu kết nối WeMap" : "Bản đồ nền WeMap"}</small></span>
      </div>
      <div className="gis-map-tools">
        <div className="gis-compass gis-map-glass" aria-label="Bản đồ hướng bắc">
          <span>B</span><Compass size={25} strokeWidth={1.35} aria-hidden="true" />
        </div>
        <div className="gis-map-tool-group gis-map-glass">
          <button className="gis-icon" type="button" title="Phóng to" aria-label="Phóng to" disabled={!map} onClick={() => map?.zoomIn()}><Plus size={19} aria-hidden="true" /></button>
          <button className="gis-icon" type="button" title="Thu nhỏ" aria-label="Thu nhỏ" disabled={!map} onClick={() => map?.zoomOut()}><Minus size={19} aria-hidden="true" /></button>
        </div>
        <button className="gis-icon gis-map-glass" type="button" title="Về khung nhìn ban đầu" aria-label="Về khung nhìn ban đầu"
          disabled={!map} onClick={() => map?.resetView()}><Crosshair size={18} aria-hidden="true" /></button>
        <button className="gis-icon gis-map-glass" type="button" aria-label={expanded ? "Thu gọn bản đồ" : "Mở bản đồ toàn màn hình"}
          title={expanded ? "Thu gọn bản đồ" : "Mở bản đồ toàn màn hình"} onClick={onExpand}>
          {expanded ? <Minimize size={17} aria-hidden="true" /> : <Maximize size={17} aria-hidden="true" />}
        </button>
      </div>
      {map && overlays.some(({ opacity }) => opacity > 0) && (
        <details className="gis-legend gis-map-glass" open>
          <summary>Chú giải bản đồ</summary>
          <ul>
            {[...overlays].reverse().filter(({ opacity }) => opacity > 0).map(({ id, kind, color }) => (
              <li key={id}><i data-kind={kind} style={{ color }} />
                {kind === "poi" ? "Điểm quan tâm" : kind === "admin" ? "Địa giới hành chính" :
                  kind === "demographics" ? "Nhân khẩu học" : kind === "h3" ? "Ô lưới phân tích" : "Lớp tùy chỉnh"}</li>
            ))}
          </ul>
          {demo && overlays.some(({ kind, opacity }) => kind === "h3" && opacity > 0) && (
            <div className="gis-legend-score" style={{ color: layerColors.h3 }}>
              <div aria-hidden="true" /><p><span>Thấp</span><span>Điểm minh họa</span><span>Cao</span></p>
            </div>
          )}
        </details>
      )}
      {!map && !failed && <p role="status" className="gis-map-message gis-map-glass">Đang tải bản đồ…</p>}
      {(failed || overlayFailed) && <div role="alert" className="gis-map-message gis-map-glass">
        <TriangleAlert size={20} aria-hidden="true" />
        <p>{failed ? "Không thể mở bản đồ. Kiểm tra kết nối và WebGL." : "Một số lớp bản đồ không thể hiển thị."}</p>
        <button className="gis-neutral-button" type="button" onClick={() => retry()}>Thử lại</button>
        {remote && !regional && <button className="gis-neutral-button" type="button" onClick={() => retry(true)}>Dùng nền khu vực</button>}
      </div>}
    </section>
  );
}
