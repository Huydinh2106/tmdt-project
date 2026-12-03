"use client";

import type { Feature } from "geojson";
import {
  Activity,
  BarChart3,
  Database,
  FolderPlus,
  Hexagon,
  Layers3,
  List,
  Map as MapIcon,
  MapPin,
  MapPinned,
  Moon,
  Sun,
  Users,
  X,
} from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { AdminUnitPanel } from "@/features/admin-units/admin-unit-panel";
import { selectedAdminUnitFromFeature } from "@/features/admin-units/repository";
import { AnalyticsPanel } from "@/features/analytics/analytics-panel";
import { CustomLayersPanel } from "@/features/custom-layers/custom-layers-panel";
import { DemographicsPanel } from "@/features/demographics/demographics-panel";
import { H3Panel } from "@/features/h3/h3-panel";
import { featureCenter, featureName } from "@/features/layers/geojson";
import { LayerPanel } from "@/features/layers/layer-panel";
import { PoiPanel } from "@/features/poi/poi-panel";
import { useFilterStore } from "@/stores/filter-store";
import { defaultLayerSetting, useMapStore } from "@/stores/map-store";
import type { MapSelection } from "../types/map-provider";
import {
  adminLevelLabel,
  type FeaturePanelProps,
  type SelectedAdminUnit,
  type WorkspaceTab,
} from "../types/workspace-contracts";
import { useWorkspaceData } from "../use-workspace-data";
import { DetailDrawer } from "./detail-drawer";
import { MapCanvas } from "./map-canvas";
import "./map-workspace.css";

const number = new Intl.NumberFormat("vi-VN");

const workspaceTabs: { id: WorkspaceTab; label: string; icon: typeof BarChart3 }[] = [
  { id: "overview", label: "Tổng quan", icon: BarChart3 },
  { id: "admin", label: "Địa giới", icon: MapPinned },
  { id: "demographics", label: "Dân số", icon: Users },
  { id: "poi", label: "POI", icon: MapPin },
  { id: "h3", label: "H3", icon: Hexagon },
  { id: "custom-layers", label: "Lớp riêng", icon: FolderPlus },
];

function coordinate(value: number, positive: string, negative: string) {
  return `${Math.abs(value).toFixed(4)}° ${value < 0 ? negative : positive}`;
}

function MapStatus({ authenticated, configured }: { authenticated: boolean; configured: boolean }) {
  const viewport = useMapStore((state) => state.viewport);
  const label = !configured
    ? "Chưa cấu hình Supabase"
    : authenticated
      ? "Phiên Supabase · RLS"
      : "Chế độ khách · Bản đồ nền";
  return (
    <footer className="gis-status">
      <span>
        <Activity size={13} aria-hidden="true" />
        {label}
      </span>
      <div>
        <span>EPSG:4326</span>
        <span aria-label="Tọa độ tâm bản đồ">
          {viewport ? `${coordinate(viewport.center[1], "N", "S")} · ${coordinate(viewport.center[0], "E", "W")}` : "—"}
        </span>
        <span className="gis-status-zoom">Zoom {viewport?.zoom.toFixed(2) ?? "—"}</span>
      </div>
    </footer>
  );
}

export function MapWorkspace({
  mapEnabled,
  userId,
  configured,
  authAction,
}: {
  mapEnabled: boolean;
  userId: string | null;
  configured: boolean;
  authAction: ReactNode;
}) {
  const previousUserId = useRef<string | null | undefined>(undefined);
  useEffect(() => {
    if (previousUserId.current !== undefined && previousUserId.current !== userId) {
      useMapStore.getState().resetSessionState();
      useFilterStore.getState().resetAllFilters();
    }
    previousUserId.current = userId;
  }, [userId]);

  const data = useWorkspaceData(userId, configured);
  const viewport = useMapStore((state) => state.viewport);
  const rawSelection = useMapStore((state) => state.selection);
  const selectionSetting = useMapStore((state) => (rawSelection ? state.layerSettings[rawSelection.layerId] : undefined));
  const setSelection = useMapStore((state) => state.setSelection);
  const selectedAdminUnit = useMapStore((state) => state.selectedAdminUnit);
  const setSelectedAdminUnit = useMapStore((state) => state.setSelectedAdminUnit);
  const referenceDate = useMapStore((state) => state.referenceDate);
  const activeTab = useMapStore((state) => state.activeTab);
  const setActiveTab = useMapStore((state) => state.setActiveTab);
  const focusCommand = useMapStore((state) => state.focusCommand);

  const [dark, setDark] = useState(true);
  const [mobilePanel, setMobilePanel] = useState<"map" | "layers" | "analytics">("map");
  const [showObjectList, setShowObjectList] = useState(false);
  const [expanded, setExpanded] = useState(false);
  const inspectorHeading = useRef<HTMLHeadingElement>(null);

  const selectedLayer = rawSelection && data.layers.find(({ slug }) => slug === rawSelection.layerId);
  const setting = selectionSetting ?? (rawSelection && defaultLayerSetting(rawSelection.layerId));
  const selection =
    rawSelection && selectedLayer && setting?.visible && setting.opacity > 0 ? rawSelection : null;
  const activeOverlays = data.overlays.filter(({ opacity }) => opacity > 0);

  useEffect(() => {
    if (rawSelection && !selection) setSelection(null);
  }, [rawSelection, selection, setSelection]);

  const highlightFeature = useMemo<Feature | null>(() => {
    if (selectedAdminUnit?.geometry) {
      return {
        type: "Feature",
        id: selectedAdminUnit.id,
        geometry: selectedAdminUnit.geometry,
        properties: { name: selectedAdminUnit.name, code: selectedAdminUnit.code },
      };
    }
    if (selection && selection.feature.geometry && selection.feature.geometry.type !== "Point") {
      return selection.feature;
    }
    return null;
  }, [selectedAdminUnit, selection]);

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

  const handleSelectFeature = useCallback(
    (next: MapSelection | null) => {
      setSelection(next);
      if (next) {
        const layer = data.layers.find(({ slug }) => slug === next.layerId);
        if (layer?.kind === "admin") {
          const parsedUnit = selectedAdminUnitFromFeature(next.feature);
          if (parsedUnit) setSelectedAdminUnit(parsedUnit);
        }
        setShowObjectList(false);
        setMobilePanel("analytics");
        if (expanded) setExpanded(false);
      }
    },
    [data.layers, expanded, setSelectedAdminUnit, setSelection],
  );

  const handleNavigateTab = useCallback(
    (tab: WorkspaceTab) => {
      setSelection(null);
      setShowObjectList(false);
      setActiveTab(tab);
      setMobilePanel("analytics");
    },
    [setActiveTab, setSelection],
  );

  const handleSelectAdminUnit = useCallback(
    (unit: SelectedAdminUnit | null) => {
      setSelectedAdminUnit(unit);
    },
    [setSelectedAdminUnit],
  );

  const sharedPanelProps: FeaturePanelProps = {
    userId,
    configured,
    viewport,
    selectedAdminUnit,
    referenceDate,
    onSelectFeature: handleSelectFeature,
    onSelectAdminUnit: handleSelectAdminUnit,
    onNavigateTab: handleNavigateTab,
  };

  const activeTabMeta = workspaceTabs.find((tab) => tab.id === activeTab) ?? workspaceTabs[0];

  return (
    <div className="gis-workspace" data-theme={dark ? "dark" : "light"} data-expanded={expanded}>
      <a href="#gis-main" className="gis-skip">
        Đến không gian phân tích
      </a>

      <header className="gis-header">
        <div className="gis-brand">
          <span>
            <Layers3 size={23} strokeWidth={1.9} aria-hidden="true" />
          </span>
          <div>
            <strong>WebGIS</strong>
            <small>Thị trường Việt Nam</small>
          </div>
        </div>
        <div className="gis-page-heading">
          <MapIcon size={16} aria-hidden="true" />
          <h1>Bản đồ thị trường Việt Nam</h1>
        </div>
        <div className="gis-header-actions">
          <span className="gis-mode" data-demo={!data.authenticated}>
            <i />
            {data.authenticated ? "Dữ liệu Supabase" : configured ? "Chế độ khách" : "Thiếu Supabase"}
          </span>
          <button
            type="button"
            className="gis-icon gis-neutral-button"
            aria-label={dark ? "Bật chế độ sáng" : "Bật chế độ tối"}
            title={dark ? "Bật chế độ sáng" : "Bật chế độ tối"}
            onClick={() => setDark((value) => !value)}
          >
            {dark ? <Sun size={18} aria-hidden="true" /> : <Moon size={18} aria-hidden="true" />}
          </button>
          {authAction}
        </div>
      </header>

      <main className="gis-body" data-panel={mobilePanel} id="gis-main" tabIndex={-1}>
        <aside className="gis-sidebar" id="gis-sidebar" aria-label="Danh mục lớp dữ liệu">
          <div className="gis-sidebar-scroll">
            <LayerPanel
              layers={data.layers}
              statuses={data.statuses}
              pending={data.catalogPending}
              error={data.catalogError}
              retry={data.retryCatalog}
              onOpenCustomLayers={() => handleNavigateTab("custom-layers")}
            />
          </div>
          <div className="gis-source">
            <Database size={16} aria-hidden="true" />
            <div>
              <strong>{data.authenticated ? "Supabase · PostGIS" : "Bản đồ nền Việt Nam"}</strong>
              <small>
                {!configured
                  ? "Supabase chưa cấu hình · chỉ xem bản đồ nền"
                  : data.authenticated
                    ? `Ngày tham chiếu ${referenceDate}`
                    : "Đăng nhập để mở dữ liệu theo RLS"}
              </small>
              {!mapEnabled && <small>Thiếu WEMAP_WEB_TOKEN · đang dùng nền dự phòng.</small>}
            </div>
          </div>
        </aside>

        <MapCanvas
          mapEnabled={mapEnabled}
          dark={dark}
          overlays={data.overlays}
          highlightFeature={highlightFeature}
          selection={selection}
          focusCommand={focusCommand}
          onSelect={handleSelectFeature}
          expanded={expanded}
          onExpand={() => setExpanded((value) => !value)}
          h3ZoomHint={data.h3ZoomHint}
          adminLevelHint={data.adminLevelHint}
          activeChoropleth={data.activeChoropleth}
        />

        <div className="gis-right" id="gis-inspector">
          {!selection && (
            <aside aria-labelledby="analysis-heading" className="gis-inspector">
              <div className="gis-section-heading gis-side-heading">
                <activeTabMeta.icon size={18} aria-hidden="true" />
                <h2 id="analysis-heading" tabIndex={-1} ref={inspectorHeading}>
                  {showObjectList ? "Đối tượng đang hiển thị" : activeTabMeta.label}
                </h2>
                <button
                  type="button"
                  className="gis-icon gis-neutral-button"
                  title="Danh sách đối tượng trên bản đồ"
                  aria-label="Danh sách đối tượng trên bản đồ"
                  aria-pressed={showObjectList}
                  onClick={() => setShowObjectList((value) => !value)}
                >
                  <List size={17} aria-hidden="true" />
                </button>
              </div>

              <nav className="gis-module-tabs" aria-label="Chức năng phân tích">
                {workspaceTabs.map(({ id, label, icon: Icon }) => (
                  <button
                    key={id}
                    type="button"
                    aria-pressed={!showObjectList && activeTab === id}
                    onClick={() => {
                      setShowObjectList(false);
                      setActiveTab(id);
                    }}
                  >
                    <Icon size={14} aria-hidden="true" />
                    <span>{label}</span>
                  </button>
                ))}
              </nav>

              {selectedAdminUnit && !showObjectList && activeTab !== "admin" && (
                <div className="gis-context-banner">
                  <div>
                    <small>{adminLevelLabel(selectedAdminUnit.level)}</small>
                    <strong>{selectedAdminUnit.name}</strong>
                  </div>
                  <button
                    type="button"
                    className="gis-icon"
                    title="Xóa địa bàn đang chọn"
                    aria-label="Xóa địa bàn đang chọn"
                    onClick={() => setSelectedAdminUnit(null)}
                  >
                    <X size={15} aria-hidden="true" />
                  </button>
                </div>
              )}

              {showObjectList ? (
                <div className="gis-feature-list">
                  <h3>Đối tượng trên các lớp đang bật</h3>
                  {activeOverlays.length ? (
                    [...activeOverlays].reverse().map((overlay) => (
                      <details key={overlay.id} open={overlay.kind === "admin" || overlay.kind === "poi"}>
                        <summary>
                          {data.layers.find(({ slug }) => slug === overlay.id)?.name}
                          <span>{number.format(overlay.data.features.length)}</span>
                        </summary>
                        <ul>
                          {overlay.data.features.map((feature, index) => {
                            const at = featureCenter(feature);
                            if (!at) return null;
                            return (
                              <li key={feature.id ?? index}>
                                <button
                                  type="button"
                                  onClick={() => handleSelectFeature({ layerId: overlay.id, feature, at })}
                                >
                                  {featureName(feature)}
                                </button>
                              </li>
                            );
                          })}
                        </ul>
                      </details>
                    ))
                  ) : (
                    <p className="gis-small-note">Chưa có đối tượng trên các lớp đang bật trong khung nhìn này.</p>
                  )}
                </div>
              ) : activeTab === "overview" ? (
                <AnalyticsPanel
                  userId={userId}
                  configured={configured}
                  limited={data.limited}
                  onNavigateTab={handleNavigateTab}
                />
              ) : activeTab === "admin" ? (
                <AdminUnitPanel {...sharedPanelProps} />
              ) : activeTab === "demographics" ? (
                <DemographicsPanel {...sharedPanelProps} />
              ) : activeTab === "poi" ? (
                <PoiPanel {...sharedPanelProps} />
              ) : activeTab === "h3" ? (
                <H3Panel {...sharedPanelProps} />
              ) : (
                <CustomLayersPanel {...sharedPanelProps} />
              )}
            </aside>
          )}

          {selection && (
            <DetailDrawer
              selection={selection}
              layer={selectedLayer ?? undefined}
              userId={userId}
              selectedAdminUnit={selectedAdminUnit}
              referenceDate={referenceDate}
              onSelectAdminUnit={handleSelectAdminUnit}
              onNavigateTab={handleNavigateTab}
              onClose={closeSelection}
            />
          )}
        </div>
      </main>

      <nav className="gis-mobile-nav" aria-label="Bảng công cụ">
        <button
          type="button"
          aria-controls="ban-do"
          aria-pressed={mobilePanel === "map"}
          onClick={() => setMobilePanel("map")}
        >
          <MapIcon size={18} aria-hidden="true" /> Bản đồ
        </button>
        <button
          type="button"
          aria-controls="gis-sidebar"
          aria-pressed={mobilePanel === "layers"}
          onClick={() => setMobilePanel("layers")}
        >
          <Layers3 size={18} aria-hidden="true" /> Lớp
        </button>
        <button
          type="button"
          aria-controls="gis-inspector"
          aria-pressed={mobilePanel === "analytics"}
          onClick={() => setMobilePanel("analytics")}
        >
          <BarChart3 size={18} aria-hidden="true" /> {selection ? "Chi tiết" : activeTabMeta.label}
        </button>
      </nav>

      <MapStatus authenticated={data.authenticated} configured={configured} />
    </div>
  );
}
