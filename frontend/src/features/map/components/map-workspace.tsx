"use client";

import type { Feature } from "geojson";
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import {
  AdminBoundaryIcon,
  AlertIcon,
  ChartBarIcon,
  CloseIcon,
  CustomLayerIcon,
  DemographicsIcon,
  FocusIcon,
  H3GridIcon,
  HistoryIcon,
  InfoIcon,
  LayersIcon,
  ListIcon,
  MapViewIcon,
  PanelLeftCloseIcon,
  PanelLeftOpenIcon,
  PanelRightCloseIcon,
  PanelRightOpenIcon,
  PoiMarkerIcon,
  UserIcon,
  type AppIconComponent,
} from "@/components/icons";
import { AppLogo } from "@/components/layout/app-logo";
import { AdminUnitPanel } from "@/features/admin-units/admin-unit-panel";
import { selectedAdminUnitFromFeature } from "@/features/admin-units/repository";
import { AnalyticsPanel } from "@/features/analytics/analytics-panel";
import { CustomLayersPanel } from "@/features/custom-layers/custom-layers-panel";
import { DemographicsPanel } from "@/features/demographics/demographics-panel";
import { H3Panel } from "@/features/h3/h3-panel";
import { layerColors } from "@/features/layers/catalog";
import { featureBoundsTuple, featureCenter, featureName, searchText } from "@/features/layers/geojson";
import { layerIcons, LayerPanel } from "@/features/layers/layer-panel";
import { PoiPanel } from "@/features/poi/poi-panel";
import { useFilterStore } from "@/stores/filter-store";
import { defaultLayerSetting, useMapStore } from "@/stores/map-store";
import type { MapSelection } from "../types/map-provider";
import {
  adminFocusMaxZoom,
  adminLevelLabel,
  isUnitValidOnDate,
  todayIsoDate,
  type FeaturePanelProps,
  type LeftWorkspaceTab,
  type SelectedAdminUnit,
  type WorkspaceTab,
} from "../types/workspace-contracts";
import { useWorkspaceData } from "../use-workspace-data";
import { DetailDrawer } from "./detail-drawer";
import { GlobalSearch } from "./global-search";
import { MapCanvas } from "./map-canvas";
import "./map-workspace.css";

const number = new Intl.NumberFormat("vi-VN");
const HISTORICAL_PRESET_DATE = "2024-06-01";

const leftWorkspaceTabs: { id: LeftWorkspaceTab; label: string; shortLabel: string; icon: AppIconComponent }[] = [
  { id: "layers", label: "Lớp bản đồ", shortLabel: "Lớp", icon: LayersIcon },
  { id: "admin", label: "Địa bàn", shortLabel: "Địa bàn", icon: AdminBoundaryIcon },
  { id: "poi", label: "Điểm quan tâm", shortLabel: "POI", icon: PoiMarkerIcon },
  { id: "h3", label: "Lưới thị trường H3", shortLabel: "H3", icon: H3GridIcon },
  { id: "custom-layers", label: "Lớp cá nhân", shortLabel: "Lớp riêng", icon: CustomLayerIcon },
];

function userDisplayName(email: string | null): string {
  if (!email) return "Tài khoản";
  const local = email.split("@")[0] ?? email;
  return local.length > 18 ? `${local.slice(0, 17)}…` : local;
}

function userInitial(email: string | null): string | null {
  if (!email) return null;
  const trimmed = email.trim();
  return trimmed ? trimmed[0]!.toUpperCase() : null;
}

function formatAdminValidity(validFrom: string | null, validTo: string | null): string {
  if (!validFrom) return "—";
  return validTo ? `${validFrom} → ${validTo}` : `Từ ${validFrom} (hiện hành)`;
}

export function MapWorkspace({
  mapEnabled,
  userId,
  userEmail,
  configured,
  authAction,
}: {
  mapEnabled: boolean;
  userId: string | null;
  userEmail: string | null;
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
  const layerSettings = useMapStore((state) => state.layerSettings);
  const rawSelection = useMapStore((state) => state.selection);
  const selectionSetting = useMapStore((state) => (rawSelection ? state.layerSettings[rawSelection.layerId] : undefined));
  const setSelection = useMapStore((state) => state.setSelection);
  const selectedAdminUnit = useMapStore((state) => state.selectedAdminUnit);
  const setSelectedAdminUnit = useMapStore((state) => state.setSelectedAdminUnit);
  const referenceDate = useMapStore((state) => state.referenceDate);
  const setReferenceDate = useMapStore((state) => state.setReferenceDate);
  const adminLevelFilter = useMapStore((state) => state.adminLevelFilter);
  const leftTab = useMapStore((state) => state.leftTab);
  const setLeftTab = useMapStore((state) => state.setLeftTab);
  const setLayerSetting = useMapStore((state) => state.setLayerSetting);
  const focusCommand = useMapStore((state) => state.focusCommand);
  const focusBounds = useMapStore((state) => state.focusBounds);
  const focusPoint = useMapStore((state) => state.focusPoint);
  const leftPanelOpen = useMapStore((state) => state.leftPanelOpen);
  const rightPanelOpen = useMapStore((state) => state.rightPanelOpen);
  const setLeftPanelOpen = useMapStore((state) => state.setLeftPanelOpen);
  const setRightPanelOpen = useMapStore((state) => state.setRightPanelOpen);
  const toggleLeftPanel = useMapStore((state) => state.toggleLeftPanel);
  const toggleRightPanel = useMapStore((state) => state.toggleRightPanel);
  const poiFilter = useFilterStore((state) => state.poi);
  const demographicsFilter = useFilterStore((state) => state.demographics);
  const h3Filter = useFilterStore((state) => state.h3);

  const [mobilePanel, setMobilePanel] = useState<"map" | "layers" | "analytics">("map");
  const [showObjectList, setShowObjectList] = useState(false);
  const [expanded, setExpanded] = useState(false);
  const overviewHeading = useRef<HTMLHeadingElement>(null);
  const demographicsCardRef = useRef<HTMLElement>(null);

  const selectedLayer = rawSelection && data.layers.find(({ slug }) => slug === rawSelection.layerId);
  const setting = selectionSetting ?? (rawSelection && defaultLayerSetting(rawSelection.layerId));
  const selectedOverlay = selectedLayer ? data.overlays.find(({ id }) => id === selectedLayer.slug) : undefined;
  const selectedLayerSettled = Boolean(selectedLayer && data.settledLayers.has(selectedLayer.slug));

  const selection = useMemo<MapSelection | null>(() => {
    if (!rawSelection || !selectedLayer || !setting?.visible || setting.opacity <= 0) return null;
    const props = rawSelection.feature.properties ?? {};

    if (selectedLayer.kind === "h3") {
      if (data.h3ZoomHint) return null;
      if (h3Filter.periodStart && props.periodStart !== h3Filter.periodStart) return null;
      if (h3Filter.resolution !== null && props.resolution !== h3Filter.resolution) return null;
      if (h3Filter.source && props.source !== h3Filter.source) return null;
      if (selectedLayerSettled && selectedOverlay) {
        const h3Index = typeof props.h3Index === "string" ? props.h3Index : null;
        const matched = selectedOverlay.data.features.find(
          (candidate) =>
            (h3Index !== null && candidate.properties?.h3Index === h3Index) ||
            (rawSelection.feature.id !== undefined && candidate.id === rawSelection.feature.id),
        );
        if (matched) return matched === rawSelection.feature ? rawSelection : { ...rawSelection, feature: matched };
        if (h3Filter.metric && props.metricKey !== h3Filter.metric) return null;
      }
      return rawSelection;
    }

    if (selectedLayer.kind === "poi") {
      if (poiFilter.category && props.category !== poiFilter.category) return null;
      const cleanQuery = poiFilter.query.trim();
      if (cleanQuery && !searchText(featureName(rawSelection.feature)).includes(searchText(cleanQuery))) {
        return null;
      }
      const useAdminScope =
        poiFilter.scope === "admin" || (poiFilter.scope === "auto" && Boolean(selectedAdminUnit));
      if (
        useAdminScope &&
        selectedAdminUnit &&
        typeof props.adminUnitId === "string" &&
        props.adminUnitId !== selectedAdminUnit.id
      ) {
        return null;
      }
      return rawSelection;
    }

    if (selectedLayer.kind === "demographics") {
      const filterMismatch =
        (Boolean(demographicsFilter.periodStart) && props.periodStart !== demographicsFilter.periodStart) ||
        (Boolean(demographicsFilter.source) && props.source !== demographicsFilter.source);
      if (selectedLayerSettled && selectedOverlay) {
        const adminUnitId = typeof props.adminUnitId === "string" ? props.adminUnitId : null;
        const matched = selectedOverlay.data.features.find(
          (candidate) =>
            (adminUnitId !== null && candidate.properties?.adminUnitId === adminUnitId) ||
            (rawSelection.feature.id !== undefined && candidate.id === rawSelection.feature.id),
        );
        if (matched) return matched === rawSelection.feature ? rawSelection : { ...rawSelection, feature: matched };
        if (filterMismatch) return null;
      }
      return rawSelection;
    }

    return rawSelection;
  }, [
    data.h3ZoomHint,
    demographicsFilter.periodStart,
    demographicsFilter.source,
    h3Filter.metric,
    h3Filter.periodStart,
    h3Filter.resolution,
    h3Filter.source,
    poiFilter.category,
    poiFilter.query,
    poiFilter.scope,
    rawSelection,
    selectedAdminUnit,
    selectedLayer,
    selectedLayerSettled,
    selectedOverlay,
    setting?.opacity,
    setting?.visible,
  ]);
  const activeOverlays = data.overlays.filter(({ opacity }) => opacity > 0);

  useEffect(() => {
    if (rawSelection && !selection) setSelection(null);
    else if (rawSelection && selection && selection.feature !== rawSelection.feature) {
      setSelection(selection);
    }
  }, [rawSelection, selection, setSelection]);

  const displayedAdminLevel =
    data.adminShowingCommunes === true
      ? "commune"
      : data.adminShowingCommunes === false
        ? "province"
        : adminLevelFilter === "auto"
          ? (viewport?.zoom ?? 5) >= 8
            ? "commune"
            : "province"
          : adminLevelFilter;

  const highlightFeature = useMemo<Feature | null>(() => {
    if (selectedAdminUnit?.geometry) {
      const outlineOnly = displayedAdminLevel === "commune" && selectedAdminUnit.level !== "commune";
      return {
        type: "Feature",
        id: selectedAdminUnit.id,
        geometry: selectedAdminUnit.geometry,
        properties: {
          name: selectedAdminUnit.name,
          code: selectedAdminUnit.code,
          _outlineOnly: outlineOnly,
        },
      };
    }
    if (selection && selection.feature.geometry && selection.feature.geometry.type !== "Point") {
      return selection.feature;
    }
    return null;
  }, [displayedAdminLevel, selectedAdminUnit, selection]);

  const handleResetToVietnam = useCallback(() => {
    setSelection(null);
    setSelectedAdminUnit(null);
  }, [setSelectedAdminUnit, setSelection]);

  const closeSelection = useCallback(() => {
    setSelection(null);
    requestAnimationFrame(() => overviewHeading.current?.focus({ preventScroll: true }));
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
          if (parsedUnit) {
            const currentUnit = useMapStore.getState().selectedAdminUnit;
            const resolvedUnit: SelectedAdminUnit =
              next.feature.geometry?.type === "Point" && currentUnit && currentUnit.id === parsedUnit.id
                ? {
                    ...parsedUnit,
                    bounds: currentUnit.bounds ?? parsedUnit.bounds,
                    geometry: currentUnit.geometry ?? parsedUnit.geometry,
                  }
                : parsedUnit;
            setSelectedAdminUnit(resolvedUnit);
            const maxZoom = adminFocusMaxZoom(resolvedUnit.level);
            if (resolvedUnit.bounds) {
              focusBounds(resolvedUnit.bounds, { maxZoom });
            } else {
              focusPoint(next.at, maxZoom);
            }
          } else {
            const bounds = featureBoundsTuple(next.feature);
            if (bounds) {
              focusBounds(bounds, { maxZoom: adminFocusMaxZoom(undefined) });
            }
          }
        } else if (layer?.kind === "demographics") {
          const parsedUnit = selectedAdminUnitFromFeature(next.feature);
          const bounds = parsedUnit?.bounds ?? featureBoundsTuple(next.feature);
          if (bounds) {
            focusBounds(bounds, { maxZoom: adminFocusMaxZoom(parsedUnit?.level) });
          }
        }
        setShowObjectList(false);
        setRightPanelOpen(true);
        setMobilePanel("analytics");
        if (expanded) setExpanded(false);
      }
    },
    [data.layers, expanded, focusBounds, focusPoint, setRightPanelOpen, setSelectedAdminUnit, setSelection],
  );

  const handleNavigateTab = useCallback(
    (tab: WorkspaceTab) => {
      if (tab === "layers" || tab === "admin" || tab === "poi" || tab === "h3" || tab === "custom-layers") {
        setLeftTab(tab);
        setLeftPanelOpen(true);
        setMobilePanel("layers");
        return;
      }
      setShowObjectList(false);
      setRightPanelOpen(true);
      setMobilePanel("analytics");
      if (tab === "demographics") {
        requestAnimationFrame(() => {
          demographicsCardRef.current?.scrollIntoView({ behavior: "smooth", block: "nearest" });
        });
      } else {
        setSelection(null);
      }
    },
    [setLeftPanelOpen, setLeftTab, setRightPanelOpen, setSelection],
  );

  const handleSelectAdminUnit = useCallback(
    (unit: SelectedAdminUnit | null) => {
      setSelectedAdminUnit(unit);
      if (unit) {
        const currentSelection = useMapStore.getState().selection;
        if (currentSelection) {
          const currentLayer = data.layers.find(({ slug }) => slug === currentSelection.layerId);
          if (
            currentLayer?.kind === "admin" &&
            selectedAdminUnitFromFeature(currentSelection.feature)?.id !== unit.id
          ) {
            setSelection(null);
          }
        }
        setShowObjectList(false);
        setRightPanelOpen(true);
      }
    },
    [data.layers, setRightPanelOpen, setSelectedAdminUnit, setSelection],
  );

  const openAdminHistory = useCallback(() => {
    if (!selectedAdminUnit) return;
    const center: [number, number] = selectedAdminUnit.bounds
      ? [
          (selectedAdminUnit.bounds[0] + selectedAdminUnit.bounds[2]) / 2,
          (selectedAdminUnit.bounds[1] + selectedAdminUnit.bounds[3]) / 2,
        ]
      : [106.7, 10.78];

    setLayerSetting("dia-gioi", { visible: true });
    handleSelectFeature({
      layerId: "dia-gioi",
      at: center,
      feature: {
        type: "Feature",
        id: selectedAdminUnit.id,
        geometry: selectedAdminUnit.geometry ?? { type: "Point", coordinates: center },
        properties: {
          id: selectedAdminUnit.id,
          name: selectedAdminUnit.name,
          code: selectedAdminUnit.code,
          level: selectedAdminUnit.level,
          parentId: selectedAdminUnit.parentId,
          parentName: selectedAdminUnit.parentName,
          region: selectedAdminUnit.regionName,
          validFrom: selectedAdminUnit.validFrom,
          validTo: selectedAdminUnit.validTo,
          source: selectedAdminUnit.source,
        },
      },
    });
  }, [handleSelectFeature, selectedAdminUnit, setLayerSetting]);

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

  const activeLeftTabMeta = leftWorkspaceTabs.find((tab) => tab.id === leftTab) ?? leftWorkspaceTabs[0];
  const visibleLayerCount = data.layers.filter(
    ({ slug }) => (layerSettings[slug] ?? defaultLayerSetting(slug)).visible,
  ).length;
  const isCurrentPeriod = referenceDate >= "2025-07-01";
  const initial = userInitial(userEmail);

  const hasContextDetail = Boolean(selection || selectedAdminUnit);
  const selectionShowsSameAdmin = Boolean(
    selection &&
      selectedLayer?.kind === "admin" &&
      selectedAdminUnit &&
      selectedAdminUnitFromFeature(selection.feature)?.id === selectedAdminUnit.id,
  );

  return (
    <div className="gis-workspace" data-expanded={expanded}>
      <a href="#gis-main" className="gis-skip">
        Đến không gian bản đồ
      </a>

      <header className="gis-header">
        <div className="gis-header-left">
          <div className="gis-brand">
            <span className="gis-brand-mark">
              <AppLogo size={26} tone="brand" />
            </span>
            <div>
              <strong>WebGIS</strong>
              <small>Thị trường Việt Nam</small>
            </div>
          </div>
          <h1 className="sr-only">Bản đồ thị trường Việt Nam</h1>
        </div>

        <div className="gis-header-center">
          <GlobalSearch
            userId={userId}
            configured={configured}
            referenceDate={referenceDate}
            onSelectAdminUnit={handleSelectAdminUnit}
          />

          {data.authenticated && (
            <div className="gis-period-switch" role="group" aria-label="Mốc thời kỳ địa giới" title={`Ngày tham chiếu: ${referenceDate}`}>
              <button
                type="button"
                aria-pressed={isCurrentPeriod}
                onClick={() => setReferenceDate(todayIsoDate())}
              >
                Hiện hành
              </button>
              <button
                type="button"
                aria-pressed={!isCurrentPeriod}
                onClick={() => setReferenceDate(HISTORICAL_PRESET_DATE)}
              >
                2024
              </button>
            </div>
          )}
        </div>

        <div className="gis-header-actions">
          {userId ? (
            <div className="gis-account-pill">
              <span className="gis-avatar" aria-hidden="true">
                {initial ?? <UserIcon size={14} />}
              </span>
              <span className="gis-account-name" title={userEmail ?? undefined}>
                {userDisplayName(userEmail)}
              </span>
              {authAction}
            </div>
          ) : (
            authAction
          )}
        </div>
      </header>

      <main
        className="gis-body"
        data-panel={mobilePanel}
        data-left-open={leftPanelOpen}
        data-right-open={rightPanelOpen}
        id="gis-main"
        tabIndex={-1}
      >
        <aside className="gis-sidebar" id="gis-sidebar" aria-label="Bảng điều khiển lớp và tra cứu">
          <nav className="gis-left-tabs-card" aria-label="Nhóm công cụ bản đồ">
            {leftWorkspaceTabs.map(({ id, label, shortLabel }) => (
              <button
                key={id}
                type="button"
                title={label}
                aria-pressed={leftTab === id}
                onClick={() => setLeftTab(id)}
              >
                {shortLabel}
              </button>
            ))}
          </nav>

          <section className="gis-glass-card gis-left-panel-card" aria-labelledby="left-panel-heading">
            <div className="gis-section-heading gis-card-heading">
              <activeLeftTabMeta.icon size={16} />
              <h2 id="left-panel-heading">{activeLeftTabMeta.label}</h2>
              {leftTab === "layers" && (
                <span className="gis-counter" aria-label={`${visibleLayerCount} trên ${data.layers.length} lớp đang bật`}>
                  {visibleLayerCount}/{data.layers.length}
                </span>
              )}
              <button
                type="button"
                className="gis-icon gis-neutral-button gis-panel-toggle"
                title="Thu gọn bảng điều khiển"
                aria-label="Thu gọn bảng điều khiển"
                onClick={toggleLeftPanel}
              >
                <PanelLeftCloseIcon size={16} />
              </button>
            </div>

            <div className="gis-sidebar-scroll">
              {leftTab === "layers" ? (
                <LayerPanel
                  layers={data.layers}
                  statuses={data.statuses}
                  pending={data.catalogPending}
                  error={data.catalogError}
                  retry={data.retryCatalog}
                  onOpenCustomLayers={() => handleNavigateTab("custom-layers")}
                  hideHeading
                />
              ) : leftTab === "admin" ? (
                <AdminUnitPanel {...sharedPanelProps} />
              ) : leftTab === "poi" ? (
                <PoiPanel {...sharedPanelProps} />
              ) : leftTab === "h3" ? (
                <H3Panel {...sharedPanelProps} />
              ) : (
                <CustomLayersPanel {...sharedPanelProps} />
              )}
            </div>

            {!configured && (
              <div className="gis-sidebar-notice" role="status">
                Dịch vụ dữ liệu chưa kết nối · chỉ hiển thị bản đồ nền.
              </div>
            )}
          </section>
        </aside>

        {!leftPanelOpen && (
          <button
            type="button"
            className="gis-icon gis-map-glass gis-edge-reopen gis-panel-toggle"
            data-side="left"
            title="Mở bảng điều khiển"
            aria-label="Mở bảng điều khiển"
            onClick={toggleLeftPanel}
          >
            <PanelLeftOpenIcon size={18} />
          </button>
        )}

        {!rightPanelOpen && (
          <button
            type="button"
            className="gis-icon gis-map-glass gis-edge-reopen gis-panel-toggle"
            data-side="right"
            title="Mở bảng phân tích"
            aria-label="Mở bảng phân tích"
            onClick={toggleRightPanel}
          >
            <PanelRightOpenIcon size={18} />
          </button>
        )}

        <MapCanvas
          mapEnabled={mapEnabled}
          overlays={data.overlays}
          highlightFeature={highlightFeature}
          selection={selection}
          focusCommand={focusCommand}
          scopedProvince={data.scopedProvince}
          onSelect={handleSelectFeature}
          onResetView={handleResetToVietnam}
          expanded={expanded}
          onExpand={() => setExpanded((value) => !value)}
          h3ZoomHint={data.h3ZoomHint}
          limited={data.limited}
        />

        <aside className="gis-right" id="gis-inspector" aria-label="Tổng quan và chi tiết phân tích">
          <div className="gis-right-stack">
            {/* Card 1: Always-visible Overview KPIs (or Object List when toggled) */}
            <section className="gis-glass-card" aria-labelledby="analysis-heading">
              <div className="gis-section-heading gis-card-heading">
                <ChartBarIcon size={16} />
                <h2 id="analysis-heading" tabIndex={-1} ref={overviewHeading}>
                  {showObjectList ? "Đối tượng đang hiển thị" : "Tổng quan thị trường"}
                </h2>
                <button
                  type="button"
                  className="gis-icon gis-neutral-button"
                  title={showObjectList ? "Quay lại tổng quan" : "Danh sách đối tượng trong khung nhìn"}
                  aria-label={showObjectList ? "Quay lại tổng quan" : "Danh sách đối tượng trong khung nhìn"}
                  aria-pressed={showObjectList}
                  onClick={() => setShowObjectList((value) => !value)}
                >
                  <ListIcon size={16} />
                </button>
                <button
                  type="button"
                  className="gis-icon gis-neutral-button gis-panel-toggle"
                  title="Thu gọn bảng phân tích"
                  aria-label="Thu gọn bảng phân tích"
                  onClick={toggleRightPanel}
                >
                  <PanelRightCloseIcon size={16} />
                </button>
              </div>

              {showObjectList ? (
                <div className="gis-feature-list">
                  {activeOverlays.length ? (
                    [...activeOverlays].reverse().map((overlay) => (
                      <details key={overlay.id} open={overlay.kind === "admin" || overlay.kind === "poi"}>
                        <summary>
                          <span>{data.layers.find(({ slug }) => slug === overlay.id)?.name ?? overlay.id}</span>
                          <b>{number.format(overlay.data.features.length)}</b>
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
                    <div className="gis-empty">
                      <ListIcon size={20} />
                      <p>Chưa có đối tượng hiển thị trong khung nhìn hiện tại.</p>
                    </div>
                  )}
                </div>
              ) : (
                <AnalyticsPanel userId={userId} configured={configured} compact={hasContextDetail} />
              )}
            </section>

            {/* Dynamic Contextual Cards */}
            {!showObjectList && selection && (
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

            {!showObjectList && selectedAdminUnit && !selectionShowsSameAdmin && (
              <section className="gis-glass-card" aria-labelledby="selected-admin-heading">
                <div className="gis-section-heading gis-card-heading">
                  <AdminBoundaryIcon size={16} />
                  <h2 id="selected-admin-heading">Thông tin địa bàn</h2>
                  {selectedAdminUnit.bounds && (
                    <button
                      type="button"
                      className="gis-icon gis-neutral-button"
                      title="Phóng tới ranh giới"
                      aria-label="Phóng tới ranh giới"
                      onClick={() =>
                        focusBounds(selectedAdminUnit.bounds!, {
                          maxZoom: adminFocusMaxZoom(selectedAdminUnit.level),
                        })
                      }
                    >
                      <FocusIcon size={14} />
                    </button>
                  )}
                  <button
                    type="button"
                    className="gis-icon gis-neutral-button"
                    title="Xem lịch sử biến động"
                    aria-label="Xem lịch sử biến động"
                    onClick={openAdminHistory}
                  >
                    <HistoryIcon size={14} />
                  </button>
                  <button
                    type="button"
                    className="gis-icon gis-neutral-button"
                    title="Bỏ chọn địa bàn"
                    aria-label="Bỏ chọn địa bàn"
                    onClick={() => setSelectedAdminUnit(null)}
                  >
                    <CloseIcon size={14} />
                  </button>
                </div>

                <div className="gis-module-content">
                  {!isUnitValidOnDate(selectedAdminUnit.validFrom, selectedAdminUnit.validTo, referenceDate) && (
                    <div className="gis-layer-alert" role="status">
                      <span>
                        <AlertIcon size={14} style={{ display: "inline", marginRight: 4, verticalAlign: "-2px" }} />
                        Không có hiệu lực vào ngày <strong>{referenceDate}</strong>.
                      </span>
                      {selectedAdminUnit.validFrom && (
                        <button
                          type="button"
                          className="gis-text-button"
                          onClick={() => setReferenceDate(selectedAdminUnit.validFrom!)}
                        >
                          Chuyển ngày
                        </button>
                      )}
                    </div>
                  )}
                  <dl className="gis-attributes">
                    <div>
                      <dt>Mã địa bàn</dt>
                      <dd>{selectedAdminUnit.code || "—"}</dd>
                    </div>
                    <div>
                      <dt>Tên đơn vị</dt>
                      <dd>
                        <strong>{selectedAdminUnit.name}</strong>
                      </dd>
                    </div>
                    <div>
                      <dt>Cấp hành chính</dt>
                      <dd>{adminLevelLabel(selectedAdminUnit.level)}</dd>
                    </div>
                    <div>
                      <dt>Hiệu lực</dt>
                      <dd>{formatAdminValidity(selectedAdminUnit.validFrom, selectedAdminUnit.validTo)}</dd>
                    </div>
                    {selectedAdminUnit.parentName && (
                      <div>
                        <dt>Trực thuộc</dt>
                        <dd>{selectedAdminUnit.parentName}</dd>
                      </div>
                    )}
                    {selectedAdminUnit.regionName && (
                      <div>
                        <dt>Vùng kinh tế</dt>
                        <dd>{selectedAdminUnit.regionName}</dd>
                      </div>
                    )}
                  </dl>
                </div>
              </section>
            )}

            {!showObjectList && selectedAdminUnit && (
              <section
                ref={demographicsCardRef}
                className="gis-glass-card"
                aria-labelledby="demographics-card-heading"
              >
                <div className="gis-section-heading gis-card-heading">
                  <DemographicsIcon size={16} />
                  <h2 id="demographics-card-heading">Dân số &amp; Thu nhập</h2>
                  <span className="gis-badge">{selectedAdminUnit.name}</span>
                </div>
                <DemographicsPanel {...sharedPanelProps} embedded />
              </section>
            )}

            {/* Idle State Cards: Layer Guide + No Selection Prompt */}
            {!showObjectList && !hasContextDetail && (
              <>
                <section className="gis-glass-card" aria-labelledby="layer-guide-heading">
                  <div className="gis-section-heading gis-card-heading">
                    <LayersIcon size={16} />
                    <h2 id="layer-guide-heading">Chú giải lớp hiển thị</h2>
                  </div>
                  <ul className="gis-guide-list">
                    {data.layers.map(({ slug, name, kind, description }) => {
                      const Icon = layerIcons[kind];
                      const visible = (layerSettings[slug] ?? defaultLayerSetting(slug)).visible;
                      return (
                        <li key={slug} className="gis-guide-item" data-visible={visible}>
                          <span className="gis-layer-icon">
                            <Icon size={16} />
                            <i className="gis-layer-swatch" style={{ backgroundColor: layerColors[kind] }} aria-hidden="true" />
                          </span>
                          <div className="gis-guide-meta">
                            <div className="gis-guide-title-row">
                              <strong>{name}</strong>
                              {visible && <span className="gis-badge">Đang bật</span>}
                            </div>
                            <p>{description || "Lớp dữ liệu địa lý trên bản đồ."}</p>
                          </div>
                        </li>
                      );
                    })}
                  </ul>
                </section>

                <section className="gis-glass-card gis-empty-callout" aria-labelledby="no-selection-heading">
                  <div className="gis-callout-head">
                    <span className="gis-callout-icon" aria-hidden="true">
                      <InfoIcon size={16} />
                    </span>
                    <h2 id="no-selection-heading">Chưa chọn đối tượng</h2>
                  </div>
                  <p>
                    Vui lòng chọn một địa bàn, điểm quan tâm hoặc ô H3 trên bản đồ để xem thông tin chi tiết và chỉ
                    tiêu phân tích.
                  </p>
                </section>
              </>
            )}
          </div>
        </aside>
      </main>

      <nav className="gis-mobile-nav" aria-label="Bảng công cụ">
        <button
          type="button"
          aria-controls="ban-do"
          aria-pressed={mobilePanel === "map"}
          onClick={() => setMobilePanel("map")}
        >
          <MapViewIcon size={18} /> Bản đồ
        </button>
        <button
          type="button"
          aria-controls="gis-sidebar"
          aria-pressed={mobilePanel === "layers"}
          onClick={() => setMobilePanel("layers")}
        >
          <LayersIcon size={18} /> {activeLeftTabMeta.shortLabel}
        </button>
        <button
          type="button"
          aria-controls="gis-inspector"
          aria-pressed={mobilePanel === "analytics"}
          onClick={() => setMobilePanel("analytics")}
        >
          <ChartBarIcon size={18} /> {selection ? "Chi tiết" : "Tổng quan"}
        </button>
      </nav>
    </div>
  );
}
