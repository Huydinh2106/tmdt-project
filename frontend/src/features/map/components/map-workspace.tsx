"use client";

import { Activity, ChartNoAxesCombined, Database, Layers3, List, Map as MapIcon, Moon, Sun } from "lucide-react";
import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { AnalyticsPanel } from "@/features/analytics/analytics-panel";
import { featureCenter, featureName, filterFeatures } from "@/features/layers/geojson";
import { FilterPanel } from "@/features/layers/filter-panel";
import { LayerPanel } from "@/features/layers/layer-panel";
import { useFilterStore } from "@/stores/filter-store";
import { defaultLayerSetting, useMapStore } from "@/stores/map-store";
import type { MapSelection } from "../types/map-provider";
import { useWorkspaceData } from "../use-workspace-data";
import { DetailDrawer } from "./detail-drawer";
import { MapCanvas } from "./map-canvas";
import "./map-workspace.css";

const number = new Intl.NumberFormat("vi-VN");

function coordinate(value: number, positive: string, negative: string) {
  return `${Math.abs(value).toFixed(4)}° ${value < 0 ? negative : positive}`;
}

function MapStatus({ demo }: { demo: boolean }) {
  const viewport = useMapStore((state) => state.viewport);
  return (
    <footer className="gis-status">
      <span><Activity size={13} aria-hidden="true" />{demo ? "Phiên minh họa" : "Phiên kết nối"}</span>
      <div>
        <span>EPSG:4326</span>
        <span aria-label="Tọa độ tâm bản đồ">{viewport ? `${coordinate(viewport.center[1], "N", "S")} · ${coordinate(viewport.center[0], "E", "W")}` : "—"}</span>
        <span className="gis-status-zoom">Zoom {viewport?.zoom.toFixed(2) ?? "—"}</span>
      </div>
    </footer>
  );
}

export function MapWorkspace({ mapEnabled, userId, configured, authAction }: {
  mapEnabled: boolean;
  userId: string | null;
  configured: boolean;
  authAction: ReactNode;
}) {
  const data = useWorkspaceData(userId);
  const rawSelection = useMapStore((state) => state.selection);
  const selectionSetting = useMapStore((state) => rawSelection ? state.layerSettings[rawSelection.layerId] : undefined);
  const setSelection = useMapStore((state) => state.setSelection);
  const filters = useFilterStore((state) => state.filters);
  const [dark, setDark] = useState(true);
  const [mobilePanel, setMobilePanel] = useState<"map" | "layers" | "analytics">("map");
  const [rightPanel, setRightPanel] = useState<"analytics" | "objects">("analytics");
  const [focusRequest, setFocusRequest] = useState<MapSelection | null>(null);
  const [expanded, setExpanded] = useState(false);
  const inspectorHeading = useRef<HTMLHeadingElement>(null);
  const selectedLayer = rawSelection && data.layers.find(({ slug }) => slug === rawSelection.layerId);
  const setting = selectionSetting ?? (rawSelection && defaultLayerSetting(rawSelection.layerId));
  const selection = rawSelection && selectedLayer && setting?.visible && setting.opacity > 0
    && filterFeatures({ type: "FeatureCollection", features: [rawSelection.feature] }, selectedLayer.kind, filters).features.length
    ? rawSelection : null;
  const activeOverlays = data.overlays.filter(({ opacity }) => opacity > 0);

  useEffect(() => {
    if (rawSelection && !selection) setSelection(null);
  }, [rawSelection, selection, setSelection]);

  const closeSelection = useCallback(() => {
    setSelection(null);
    requestAnimationFrame(() => inspectorHeading.current?.focus({ preventScroll: true }));
  }, [setSelection]);

  useEffect(() => {
    function onEscape(event: KeyboardEvent) {
      if (event.key !== "Escape" || event.defaultPrevented) return;
      if (expanded) setExpanded(false);
      else if (selection) closeSelection();
      else if (mobilePanel !== "map") setMobilePanel("map");
    }
    window.addEventListener("keydown", onEscape);
    return () => window.removeEventListener("keydown", onEscape);
  }, [closeSelection, expanded, mobilePanel, selection]);

  function select(next: MapSelection | null) {
    setSelection(next);
    if (next) {
      setMobilePanel("analytics");
      if (expanded) setExpanded(false);
    }
  }

  function focus(next: MapSelection) {
    setFocusRequest({ ...next });
    setMobilePanel("map");
    requestAnimationFrame(() => document.getElementById("ban-do")?.focus({ preventScroll: true }));
  }

  return (
    <div className="gis-workspace" data-theme={dark ? "dark" : "light"} data-expanded={expanded}>
      <a href="#gis-main" className="gis-skip">Đến không gian phân tích</a>
      <header className="gis-header">
        <div className="gis-brand"><span><Layers3 size={23} strokeWidth={1.9} aria-hidden="true" /></span>
          <div><strong>WebGIS</strong><small>Thị trường Việt Nam</small></div>
        </div>
        <div className="gis-page-heading"><MapIcon size={16} aria-hidden="true" /><h1>Bản đồ thị trường</h1></div>
        <div className="gis-header-actions">
          <span className="gis-mode" data-demo={data.demo}><i />{data.demo ? "Dữ liệu minh họa" : "Dữ liệu Supabase"}</span>
          <button type="button" className="gis-icon gis-neutral-button" aria-label={dark ? "Bật chế độ sáng" : "Bật chế độ tối"}
            title={dark ? "Bật chế độ sáng" : "Bật chế độ tối"} onClick={() => setDark((value) => !value)}>
            {dark ? <Sun size={18} aria-hidden="true" /> : <Moon size={18} aria-hidden="true" />}
          </button>
          {authAction}
        </div>
      </header>
      <main className="gis-body" data-panel={mobilePanel} id="gis-main" tabIndex={-1}>
        <aside className="gis-sidebar" id="gis-sidebar" aria-label="Lớp dữ liệu và bộ lọc">
          <div className="gis-sidebar-scroll">
            <LayerPanel layers={data.layers} statuses={data.statuses} pending={data.catalogPending}
              error={data.catalogError} retry={data.retryCatalog} />
            <FilterPanel regions={data.regions} categories={data.categories} />
          </div>
          <div className="gis-source">
            <Database size={16} aria-hidden="true" />
            <div><strong>{data.demo ? "Nguồn minh họa" : "Supabase · PostGIS"}</strong>
              <small>{data.demo ? "Số liệu giả lập · kỳ 2024" : "Truy vấn theo khung nhìn"}</small>
              {data.demo && !configured && <small>Supabase chưa được cấu hình.</small>}
            </div>
          </div>
        </aside>

        <MapCanvas remote={mapEnabled && !data.demo} demo={data.demo} dark={dark} overlays={data.overlays}
          selection={selection} focusRequest={focusRequest} onSelect={select} expanded={expanded}
          onExpand={() => setExpanded((value) => !value)} />

        <div className="gis-right" id="gis-inspector">
          {!selection && <aside aria-labelledby="analysis-heading" className="gis-inspector">
            <div className="gis-section-heading gis-side-heading">
              <ChartNoAxesCombined size={18} aria-hidden="true" />
              <h2 id="analysis-heading" tabIndex={-1} ref={inspectorHeading}>Phân tích</h2>
              <button type="button" className="gis-icon gis-neutral-button" title="Danh sách đối tượng"
                aria-label="Danh sách đối tượng" aria-pressed={rightPanel === "objects"}
                onClick={() => setRightPanel(rightPanel === "analytics" ? "objects" : "analytics")}>
                <List size={17} aria-hidden="true" />
              </button>
            </div>
            {rightPanel === "analytics" ? <AnalyticsPanel summary={data.summary} pending={data.pending} error={data.error}
              retry={data.retry} limited={data.limited} /> : (
              <div className="gis-feature-list">
                <h3>Đối tượng trên các lớp đang hiện</h3>
                {activeOverlays.length ? [...activeOverlays].reverse().map((overlay) => (
                  <details key={overlay.id} open={overlay.kind === "poi"}>
                    <summary>{data.layers.find(({ slug }) => slug === overlay.id)?.name}
                      <span>{number.format(overlay.data.features.length)}</span></summary>
                    <ul>
                      {overlay.data.features.map((feature, index) => {
                        const at = featureCenter(feature);
                        if (!at) return null;
                        return <li key={feature.id ?? index}>
                          <button type="button" onClick={() => select({ layerId: overlay.id, feature, at })}>{featureName(feature)}</button>
                        </li>;
                      })}
                    </ul>
                  </details>
                )) : <p className="gis-small-note">Chưa có đối tượng trên các lớp đang hiện.</p>}
              </div>
            )}
          </aside>}
          {selection && <DetailDrawer selection={selection} layer={selectedLayer ?? undefined}
            close={closeSelection} focus={() => focus(selection)} />}
        </div>
      </main>
      <nav className="gis-mobile-nav" aria-label="Bảng công cụ">
        <button type="button" aria-controls="ban-do" aria-pressed={mobilePanel === "map"} onClick={() => setMobilePanel("map")}><MapIcon size={18} aria-hidden="true" /> Bản đồ</button>
        <button type="button" aria-controls="gis-sidebar" aria-pressed={mobilePanel === "layers"} onClick={() => setMobilePanel("layers")}><Layers3 size={18} aria-hidden="true" /> Lớp và lọc</button>
        <button type="button" aria-controls="gis-inspector" aria-pressed={mobilePanel === "analytics"} onClick={() => setMobilePanel("analytics")}>
          <ChartNoAxesCombined size={18} aria-hidden="true" /> {selection ? "Chi tiết" : "Phân tích"}</button>
      </nav>
      <MapStatus demo={data.demo} />
    </div>
  );
}
