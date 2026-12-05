"use client";

import type { Feature } from "geojson";
import Link from "next/link";
import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type KeyboardEvent as ReactKeyboardEvent,
  type PointerEvent as ReactPointerEvent,
  type ReactNode,
} from "react";
import {
  AdminBoundaryIcon,
  AlertIcon,
  ChartBarIcon,
  CloseIcon,
  CustomLayerIcon,
  DemographicsIcon,
  ExpandWidthIcon,
  FocusIcon,
  H3GridIcon,
  HistoryIcon,
  InfoIcon,
  LayersIcon,
  ListIcon,
  LoginIcon,
  MapViewIcon,
  PanelLeftCloseIcon,
  PanelLeftOpenIcon,
  PanelRightCloseIcon,
  PanelRightOpenIcon,
  PoiMarkerIcon,
  SearchIcon,
  ShrinkWidthIcon,
  WebgisAiIcon,
  type AppIconComponent,
} from "@/components/icons";
import { AppLogo } from "@/components/layout/app-logo";
import { AdminUnitPanel } from "@/features/admin-units/admin-unit-panel";
import { selectedAdminUnitFromFeature } from "@/features/admin-units/repository";
import { AiPanel } from "@/features/ai-assistant/ai-panel";
import { AnalyticsPanel } from "@/features/analytics/analytics-panel";
import { CustomLayersPanel } from "@/features/custom-layers/custom-layers-panel";
import { DemographicsPanel } from "@/features/demographics/demographics-panel";
import { H3Panel } from "@/features/h3/h3-panel";
import { defaultH3Metrics } from "@/features/h3/types";
import { layerColors, type LayerDefinition } from "@/features/layers/catalog";
import { featureBoundsTuple, featureCenter, featureName, searchText } from "@/features/layers/geojson";
import { layerIcons } from "@/features/layers/layer-panel";
import { LayerPopover } from "@/features/layers/layer-popover";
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
import { AccountMenu } from "./account-menu";
import { DetailDrawer } from "./detail-drawer";
import { GlobalSearch } from "./global-search";
import { MapCanvas } from "./map-canvas";
import "./map-workspace.css";

const number = new Intl.NumberFormat("vi-VN");
const HISTORICAL_PRESET_DATE = "2024-06-01";
const OBJECT_LIST_INITIAL_LIMIT = 60;
const AI_PANEL_MIN_WIDTH = 280;
const AI_PANEL_WIDE_WIDTH = 520;
const AI_PANEL_MAX_WIDTH = 680;
const AI_PANEL_WIDE_THRESHOLD = 400;

function computeMaxAiPanelWidth(rightPanelOpen: boolean): number {
  if (typeof window === "undefined") return AI_PANEL_MAX_WIDTH;
  const railReserved = 96;
  const rightReserved = rightPanelOpen ? 356 : 76;
  const minMapSpace = 220;
  const available = window.innerWidth - railReserved - rightReserved - minMapSpace;
  return Math.max(AI_PANEL_MIN_WIDTH + 60, Math.min(AI_PANEL_MAX_WIDTH, Math.floor(available)));
}

type RightPanelView = "detail" | "overview" | "objects";

const leftWorkspaceTabs: { id: LeftWorkspaceTab; label: string; shortLabel: string; icon: AppIconComponent }[] = [
  { id: "admin", label: "Địa bàn", shortLabel: "Địa bàn", icon: AdminBoundaryIcon },
  { id: "poi", label: "Điểm quan tâm", shortLabel: "POI", icon: PoiMarkerIcon },
  { id: "h3", label: "Lưới thị trường H3", shortLabel: "H3", icon: H3GridIcon },
  { id: "custom-layers", label: "Lớp cá nhân", shortLabel: "Lớp riêng", icon: CustomLayerIcon },
  { id: "ai", label: "WebGIS AI", shortLabel: "Hỏi AI", icon: WebgisAiIcon },
];

function isCompactDesktop(): boolean {
  return typeof window !== "undefined" && window.matchMedia("(min-width: 991px) and (max-width: 1279px)").matches;
}

function isMobileViewport(): boolean {
  return typeof window !== "undefined" && window.matchMedia("(max-width: 990px)").matches;
}

function buildAdminSelection(unit: SelectedAdminUnit): MapSelection {
  const center: [number, number] = unit.bounds
    ? [(unit.bounds[0] + unit.bounds[2]) / 2, (unit.bounds[1] + unit.bounds[3]) / 2]
    : [106.7, 10.78];

  return {
    layerId: "dia-gioi",
    at: center,
    feature: {
      type: "Feature",
      id: unit.id,
      geometry: unit.geometry ?? { type: "Point", coordinates: center },
      properties: {
        id: unit.id,
        name: unit.name,
        code: unit.code,
        level: unit.level,
        parentId: unit.parentId,
        parentName: unit.parentName,
        region: unit.regionName,
        validFrom: unit.validFrom,
        validTo: unit.validTo,
        source: unit.source,
      },
    },
  };
}

function formatObjectSubtitle(kind: LayerDefinition["kind"], feature: Feature): string {
  const props = feature.properties ?? {};
  if (kind === "admin") {
    const level = typeof props.level === "string" ? adminLevelLabel(props.level) : "";
    const code = typeof props.code === "string" && props.code ? `Mã ${props.code}` : "";
    const parent = typeof props.parentName === "string" ? props.parentName : "";
    return [level, code, parent].filter(Boolean).join(" · ");
  }
  if (kind === "poi") {
    const category = typeof props.category === "string" ? props.category : "";
    const adminName = typeof props.adminUnitName === "string" ? props.adminUnitName : "";
    return [category, adminName].filter(Boolean).join(" · ");
  }
  if (kind === "h3") {
    const metricVal =
      typeof props.metricValue === "number" && Number.isFinite(props.metricValue) ? props.metricValue : null;
    const metricKey = typeof props.metricKey === "string" ? props.metricKey : "poiCount";
    const metricDef = defaultH3Metrics.find(({ key }) => key === metricKey) ?? defaultH3Metrics[0];
    const valueText =
      metricVal !== null ? `${number.format(metricVal)} ${metricDef.unit}` : "Chưa có dữ liệu";
    const res = typeof props.resolution === "number" ? `Cấp ${props.resolution}` : "";
    return [valueText, res].filter(Boolean).join(" · ");
  }
  if (kind === "demographics") {
    const pop = typeof props.population === "number" && Number.isFinite(props.population) ? props.population : null;
    const code = typeof props.code === "string" && props.code ? `Mã ${props.code}` : "";
    return [pop !== null ? `Dân số ${number.format(pop)}` : "", code].filter(Boolean).join(" · ");
  }
  return "";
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

  useEffect(() => {
    if (isCompactDesktop()) {
      useMapStore.getState().setRightPanelOpen(false);
    }
  }, []);

  const data = useWorkspaceData(userId, configured);
  const viewport = useMapStore((state) => state.viewport);
  const layerSettings = useMapStore((state) => state.layerSettings);
  const rawSelection = useMapStore((state) => state.selection);
  const selectionSetting = useMapStore((state) => (rawSelection ? state.layerSettings[rawSelection.layerId] : undefined));
  const setSelection = useMapStore((state) => state.setSelection);
  const selectedAdminUnit = useMapStore((state) => state.selectedAdminUnit);
  const setSelectedAdminUnit = useMapStore((state) => state.setSelectedAdminUnit);
  const setProvinceDrilldownActive = useMapStore((state) => state.setProvinceDrilldownActive);
  const referenceDate = useMapStore((state) => state.referenceDate);
  const setReferenceDate = useMapStore((state) => state.setReferenceDate);
  const adminLevelFilter = useMapStore((state) => state.adminLevelFilter);
  const leftTab = useMapStore((state) => state.leftTab);
  const setLeftTab = useMapStore((state) => state.setLeftTab);
  const setLayerSetting = useMapStore((state) => state.setLayerSetting);
  const focusCommand = useMapStore((state) => state.focusCommand);
  const focusBounds = useMapStore((state) => state.focusBounds);
  const focusPoint = useMapStore((state) => state.focusPoint);
  const bufferZone = useMapStore((state) => state.bufferZone);
  const setBufferZone = useMapStore((state) => state.setBufferZone);
  const aiPanelWidth = useMapStore((state) => state.aiPanelWidth);
  const setAiPanelWidth = useMapStore((state) => state.setAiPanelWidth);
  const leftPanelOpen = useMapStore((state) => state.leftPanelOpen);
  const rightPanelOpen = useMapStore((state) => state.rightPanelOpen);
  const setLeftPanelOpen = useMapStore((state) => state.setLeftPanelOpen);
  const setRightPanelOpen = useMapStore((state) => state.setRightPanelOpen);
  const poiFilter = useFilterStore((state) => state.poi);
  const demographicsFilter = useFilterStore((state) => state.demographics);
  const h3Filter = useFilterStore((state) => state.h3);

  const [mobilePanel, setMobilePanel] = useState<"map" | "layers" | "analytics">("map");
  const [layersOpen, setLayersOpen] = useState(false);
  const [requestedRightView, setRequestedRightView] = useState<RightPanelView>("overview");
  const [objectQuery, setObjectQuery] = useState("");
  const [expandedObjectGroups, setExpandedObjectGroups] = useState<Record<string, boolean>>({});
  const [expanded, setExpanded] = useState(false);
  const [resizingAi, setResizingAi] = useState(false);
  const sidebarRef = useRef<HTMLElement>(null);
  const aiResizeRef = useRef<{ startX: number; startWidth: number; pointerId: number } | null>(null);
  const overviewHeading = useRef<HTMLHeadingElement>(null);
  const demographicsCardRef = useRef<HTMLElement>(null);

  const isAiWide = aiPanelWidth !== null && aiPanelWidth >= AI_PANEL_WIDE_THRESHOLD;

  const openLeftPanel = useCallback(() => {
    setLeftPanelOpen(true);
    if (isCompactDesktop()) setRightPanelOpen(false);
  }, [setLeftPanelOpen, setRightPanelOpen]);

  const openRightPanel = useCallback(() => {
    setRightPanelOpen(true);
    if (isCompactDesktop()) {
      setLeftPanelOpen(false);
      return;
    }
    const currentAiWidth = useMapStore.getState().aiPanelWidth;
    if (currentAiWidth !== null) {
      const maxWidth = computeMaxAiPanelWidth(true);
      if (currentAiWidth > maxWidth) setAiPanelWidth(maxWidth);
    }
  }, [setAiPanelWidth, setLeftPanelOpen, setRightPanelOpen]);

  const handleToggleAiWide = useCallback(() => {
    if (aiPanelWidth !== null && aiPanelWidth >= AI_PANEL_WIDE_THRESHOLD) {
      setAiPanelWidth(null);
      return;
    }
    const maxWidth = computeMaxAiPanelWidth(rightPanelOpen);
    setAiPanelWidth(Math.min(AI_PANEL_WIDE_WIDTH, maxWidth));
  }, [aiPanelWidth, rightPanelOpen, setAiPanelWidth]);

  const handleAiResizeStart = useCallback((event: ReactPointerEvent<HTMLDivElement>) => {
    if (event.button !== 0 || isMobileViewport()) return;
    const currentWidth = sidebarRef.current?.getBoundingClientRect().width ?? AI_PANEL_MIN_WIDTH;
    aiResizeRef.current = {
      startX: event.clientX,
      startWidth: currentWidth,
      pointerId: event.pointerId,
    };
    event.currentTarget.setPointerCapture(event.pointerId);
    setResizingAi(true);
  }, []);

  const handleAiResizeMove = useCallback(
    (event: ReactPointerEvent<HTMLDivElement>) => {
      const drag = aiResizeRef.current;
      if (!drag || drag.pointerId !== event.pointerId) return;
      const maxWidth = computeMaxAiPanelWidth(rightPanelOpen);
      const nextWidth = Math.round(
        Math.min(maxWidth, Math.max(AI_PANEL_MIN_WIDTH, drag.startWidth + (event.clientX - drag.startX))),
      );
      setAiPanelWidth(nextWidth);
    },
    [rightPanelOpen, setAiPanelWidth],
  );

  const handleAiResizeEnd = useCallback((event: ReactPointerEvent<HTMLDivElement>) => {
    const drag = aiResizeRef.current;
    if (!drag || drag.pointerId !== event.pointerId) return;
    aiResizeRef.current = null;
    if (event.currentTarget.hasPointerCapture(event.pointerId)) {
      event.currentTarget.releasePointerCapture(event.pointerId);
    }
    setResizingAi(false);
  }, []);

  const handleAiResizeKeyDown = useCallback(
    (event: ReactKeyboardEvent<HTMLDivElement>) => {
      const maxWidth = computeMaxAiPanelWidth(rightPanelOpen);
      const currentWidth =
        aiPanelWidth ?? Math.round(sidebarRef.current?.getBoundingClientRect().width ?? AI_PANEL_MIN_WIDTH);
      if (event.key === "ArrowRight") {
        event.preventDefault();
        setAiPanelWidth(Math.min(maxWidth, currentWidth + 28));
      } else if (event.key === "ArrowLeft") {
        event.preventDefault();
        setAiPanelWidth(Math.max(AI_PANEL_MIN_WIDTH, currentWidth - 28));
      } else if (event.key === "Home") {
        event.preventDefault();
        setAiPanelWidth(null);
      } else if (event.key === "Enter" || event.key === " ") {
        event.preventDefault();
        handleToggleAiWide();
      }
    },
    [aiPanelWidth, handleToggleAiWide, rightPanelOpen, setAiPanelWidth],
  );

  useEffect(() => {
    function onWindowResize() {
      const current = useMapStore.getState().aiPanelWidth;
      if (current === null || isMobileViewport()) return;
      const maxWidth = computeMaxAiPanelWidth(useMapStore.getState().rightPanelOpen);
      if (current > maxWidth) setAiPanelWidth(maxWidth);
    }
    window.addEventListener("resize", onWindowResize);
    return () => window.removeEventListener("resize", onWindowResize);
  }, [setAiPanelWidth]);

  const handleToggleLeftPanel = useCallback(() => {
    if (leftPanelOpen) setLeftPanelOpen(false);
    else openLeftPanel();
  }, [leftPanelOpen, openLeftPanel, setLeftPanelOpen]);

  const handleToggleRightPanel = useCallback(() => {
    if (rightPanelOpen) setRightPanelOpen(false);
    else openRightPanel();
  }, [openRightPanel, rightPanelOpen, setRightPanelOpen]);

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
  const totalVisibleObjects = useMemo(
    () => activeOverlays.reduce((sum, overlay) => sum + overlay.data.features.length, 0),
    [activeOverlays],
  );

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
    setBufferZone(null);
    setRequestedRightView("overview");
  }, [setBufferZone, setSelectedAdminUnit, setSelection]);

  // Zooming out only exits commune drilldown so nationwide provinces appear again
  // without wiping the user's active admin unit, demographics, or POI scope.
  const handleExitProvinceScope = useCallback(() => {
    setProvinceDrilldownActive(false);
  }, [setProvinceDrilldownActive]);

  const closeSelection = useCallback(() => {
    setSelection(null);
    if (!useMapStore.getState().selectedAdminUnit) {
      setRequestedRightView("overview");
    }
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
        if (layer?.kind === "admin" || layer?.kind === "demographics") {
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
            setProvinceDrilldownActive(true);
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
        }
        setRequestedRightView("detail");
        openRightPanel();
        setMobilePanel("analytics");
        if (expanded) setExpanded(false);
      }
    },
    [
      data.layers,
      expanded,
      focusBounds,
      focusPoint,
      openRightPanel,
      setProvinceDrilldownActive,
      setSelectedAdminUnit,
      setSelection,
    ],
  );

  const handleSelectRailTab = useCallback(
    (tab: LeftWorkspaceTab) => {
      if (leftTab === tab && leftPanelOpen) {
        if (typeof window !== "undefined" && window.matchMedia("(min-width: 991px)").matches) {
          setLeftPanelOpen(false);
        }
        return;
      }
      setLeftTab(tab);
      openLeftPanel();
    },
    [leftPanelOpen, leftTab, openLeftPanel, setLeftPanelOpen, setLeftTab],
  );

  const handleNavigateTab = useCallback(
    (tab: WorkspaceTab) => {
      if (tab === "layers") {
        setLayersOpen(true);
        setMobilePanel("map");
        return;
      }
      if (tab === "admin" || tab === "poi" || tab === "h3" || tab === "custom-layers" || tab === "ai") {
        setLayersOpen(false);
        setExpanded(false);
        setLeftTab(tab);
        openLeftPanel();
        setMobilePanel("layers");
        return;
      }
      setLayersOpen(false);
      openRightPanel();
      setMobilePanel("analytics");
      if (tab === "demographics") {
        setRequestedRightView("detail");
        requestAnimationFrame(() => {
          demographicsCardRef.current?.scrollIntoView({ behavior: "smooth", block: "nearest" });
        });
      } else {
        setRequestedRightView("overview");
        setSelection(null);
      }
    },
    [openLeftPanel, openRightPanel, setLeftTab, setSelection],
  );

  const handleSelectAdminUnit = useCallback(
    (unit: SelectedAdminUnit | null) => {
      const prevUnit = useMapStore.getState().selectedAdminUnit;
      const isNewUnit = Boolean(unit && unit.id !== prevUnit?.id);
      setSelectedAdminUnit(unit);

      if (!unit) {
        const currentSelection = useMapStore.getState().selection;
        if (currentSelection) {
          const currentLayer = data.layers.find(({ slug }) => slug === currentSelection.layerId);
          if (currentLayer?.kind === "admin") {
            setSelection(null);
          }
        }
        return;
      }

      const currentSelection = useMapStore.getState().selection;
      const currentLayer = currentSelection
        ? data.layers.find(({ slug }) => slug === currentSelection.layerId)
        : undefined;
      const currentSelectionUnitId = currentSelection
        ? selectedAdminUnitFromFeature(currentSelection.feature)?.id
        : null;

      if (isNewUnit) {
        const keepDemographicsSelection = Boolean(
          currentSelection && currentLayer?.kind === "demographics" && currentSelectionUnitId === unit.id,
        );
        if (!keepDemographicsSelection) {
          setSelection(buildAdminSelection(unit));
        }
        setRequestedRightView("detail");
        openRightPanel();
        if (isMobileViewport() && mobilePanel !== "analytics") {
          setMobilePanel("map");
        }
      } else if (
        currentSelection &&
        currentLayer?.kind === "admin" &&
        currentSelectionUnitId === unit.id &&
        unit.geometry &&
        currentSelection.feature.geometry?.type === "Point"
      ) {
        // Hydrate full geometry into the existing admin selection without shifting UI panels.
        setSelection(buildAdminSelection(unit));
      }
    },
    [data.layers, mobilePanel, openRightPanel, setSelectedAdminUnit, setSelection],
  );

  const openAdminHistory = useCallback(() => {
    if (!selectedAdminUnit) return;
    setLayerSetting("dia-gioi", { visible: true });
    setProvinceDrilldownActive(true);
    handleSelectFeature(buildAdminSelection(selectedAdminUnit));
  }, [handleSelectFeature, selectedAdminUnit, setLayerSetting, setProvinceDrilldownActive]);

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
  const isCurrentPeriod = referenceDate >= "2025-07-01";
  const isHistorical2024 = referenceDate === HISTORICAL_PRESET_DATE;
  const isCustomHistoricalDate = !isCurrentPeriod && !isHistorical2024;

  const hasContextDetail = Boolean(selection || selectedAdminUnit);
  const effectiveRightView: RightPanelView =
    requestedRightView === "detail" && !hasContextDetail ? "overview" : requestedRightView;

  const selectionShowsSameAdmin = Boolean(
    selection &&
      selectedLayer?.kind === "admin" &&
      selectedAdminUnit &&
      selectedAdminUnitFromFeature(selection.feature)?.id === selectedAdminUnit.id,
  );

  const normalizedObjectQuery = searchText(objectQuery.trim());
  const filteredObjectGroups = useMemo(() => {
    return [...activeOverlays].reverse().map((overlay) => {
      const layerName = data.layers.find(({ slug }) => slug === overlay.id)?.name ?? overlay.id;
      const items = overlay.data.features
        .map((feature, index) => {
          const at = featureCenter(feature);
          if (!at) return null;
          const name = featureName(feature);
          const subtitle = formatObjectSubtitle(overlay.kind, feature);
          if (
            normalizedObjectQuery &&
            !searchText(name).includes(normalizedObjectQuery) &&
            !searchText(subtitle).includes(normalizedObjectQuery)
          ) {
            return null;
          }
          return { key: String(feature.id ?? index), feature, at, name, subtitle };
        })
        .filter((entry): entry is NonNullable<typeof entry> => entry !== null);

      return { overlay, layerName, items };
    });
  }, [activeOverlays, data.layers, normalizedObjectQuery]);

  return (
    <div
      className="gis-workspace"
      data-expanded={expanded}
      data-left-open={leftPanelOpen}
      data-right-open={rightPanelOpen}
      data-resizing={resizingAi ? "true" : undefined}
      style={
        leftTab === "ai" && aiPanelWidth !== null
          ? ({ "--gis-left-w": `${aiPanelWidth}px` } as CSSProperties)
          : undefined
      }
    >
      <a href="#gis-main" className="gis-skip">
        Đến không gian bản đồ
      </a>
      <h1 className="sr-only">Bản đồ thị trường Việt Nam</h1>

      <header className="gis-header">
        <div className="gis-header-left">
          <div className="gis-brand">
            <span className="gis-brand-mark">
              <AppLogo size={26} tone="brand" />
            </span>
            <div className="gis-brand-text">
              <strong>WebGIS</strong>
              <small>Thị trường Việt Nam</small>
            </div>
          </div>
        </div>

        <div className="gis-header-center">
          <GlobalSearch
            userId={userId}
            configured={configured}
            referenceDate={referenceDate}
            onSelectAdminUnit={handleSelectAdminUnit}
          />
        </div>

        <div className="gis-header-right">
          <div className="gis-mobile-auth">
            {userId ? (
              <AccountMenu userEmail={userEmail} authAction={authAction} placement="header" />
            ) : (
              <Link
                href="/login"
                className="gis-mobile-login"
                aria-label="Đăng nhập"
                title="Đăng nhập"
              >
                <LoginIcon size={17} />
                <span>Đăng nhập</span>
              </Link>
            )}
          </div>
        </div>
      </header>

      <main
        className="gis-body"
        data-panel={mobilePanel}
        data-left-open={leftPanelOpen}
        data-right-open={rightPanelOpen}
        data-resizing={resizingAi ? "true" : undefined}
        id="gis-main"
        tabIndex={-1}
      >
        <div className="gis-left-dock" id="gis-left-dock">
          <div className="gis-dock-header">
            <div className="gis-brand" title="WebGIS — Thị trường Việt Nam">
              <span className="gis-brand-mark">
                <AppLogo size={28} tone="brand" />
              </span>
              <div className="gis-brand-text">
                <strong>WebGIS</strong>
                <small>Thị trường Việt Nam</small>
              </div>
            </div>
            <button
              type="button"
              className="gis-icon gis-neutral-button gis-panel-toggle gis-dock-collapse"
              title="Thu gọn bảng điều khiển"
              aria-label="Thu gọn bảng điều khiển"
              tabIndex={leftPanelOpen ? 0 : -1}
              aria-hidden={!leftPanelOpen}
              onClick={handleToggleLeftPanel}
            >
              <PanelLeftCloseIcon size={16} />
            </button>
          </div>

          <div className="gis-dock-body">
            <nav className="gis-nav-rail" id="gis-nav-rail" aria-label="Nhóm công cụ và tài khoản">
              <div className="gis-nav-rail-tabs" role="group" aria-label="Nhóm công cụ bản đồ">
                {leftWorkspaceTabs.map(({ id, label, shortLabel, icon: Icon }) => (
                  <button
                    key={id}
                    type="button"
                    className="gis-rail-item"
                    title={label}
                    aria-label={label}
                    aria-pressed={leftPanelOpen && leftTab === id}
                    onClick={() => handleSelectRailTab(id)}
                  >
                    <Icon size={20} />
                    <span className="gis-rail-label">{shortLabel}</span>
                  </button>
                ))}
              </div>

              <div className="gis-nav-rail-footer">
                {userId ? <AccountMenu userEmail={userEmail} authAction={authAction} placement="rail" /> : authAction}
              </div>
            </nav>

            <aside
              ref={sidebarRef}
              className="gis-sidebar"
              id="gis-sidebar"
              aria-label="Bảng tra cứu và bộ lọc dữ liệu"
            >
              <section
                className="gis-left-panel-card"
                data-tab={leftTab}
                aria-labelledby="left-panel-heading"
              >
                <div className="gis-section-heading gis-card-heading">
                  <activeLeftTabMeta.icon size={16} />
                  <h2 id="left-panel-heading">{activeLeftTabMeta.label}</h2>
                  {leftTab === "ai" && (
                    <button
                      type="button"
                      className="gis-icon gis-neutral-button gis-panel-toggle gis-ai-width-toggle"
                      aria-pressed={isAiWide}
                      title={isAiWide ? "Thu hẹp khung chat" : "Mở rộng khung chat theo chiều ngang"}
                      aria-label={isAiWide ? "Thu hẹp khung chat" : "Mở rộng khung chat theo chiều ngang"}
                      onClick={handleToggleAiWide}
                    >
                      {isAiWide ? <ShrinkWidthIcon size={16} /> : <ExpandWidthIcon size={16} />}
                    </button>
                  )}
                  <button
                    type="button"
                    className="gis-icon gis-neutral-button gis-mobile-close"
                    title="Đóng bảng và quay lại bản đồ"
                    aria-label="Đóng bảng và quay lại bản đồ"
                    onClick={() => setMobilePanel("map")}
                  >
                    <CloseIcon size={16} />
                  </button>
                </div>

                <div className="gis-sidebar-scroll">
                  {leftTab === "admin" ? (
                    <AdminUnitPanel {...sharedPanelProps} />
                  ) : leftTab === "poi" ? (
                    <PoiPanel {...sharedPanelProps} />
                  ) : leftTab === "h3" ? (
                    <H3Panel {...sharedPanelProps} />
                  ) : leftTab === "custom-layers" ? (
                    <CustomLayersPanel {...sharedPanelProps} />
                  ) : null}
                  <div className="gis-ai-tab-host" hidden={leftTab !== "ai"}>
                    <AiPanel key={userId ?? "guest"} {...sharedPanelProps} />
                  </div>
                </div>

                {!configured && (
                  <div className="gis-sidebar-notice" role="status">
                    Dịch vụ dữ liệu chưa kết nối · chỉ hiển thị bản đồ nền.
                  </div>
                )}

                {leftTab === "ai" && leftPanelOpen && (
                  <div
                    role="separator"
                    aria-orientation="vertical"
                    aria-label="Kéo để thay đổi chiều rộng khung chat WebGIS AI"
                    tabIndex={0}
                    className="gis-ai-resize-handle"
                    title="Kéo để điều chỉnh chiều rộng · Nhấp đúp để mở rộng/thu hẹp"
                    onPointerDown={handleAiResizeStart}
                    onPointerMove={handleAiResizeMove}
                    onPointerUp={handleAiResizeEnd}
                    onPointerCancel={handleAiResizeEnd}
                    onDoubleClick={handleToggleAiWide}
                    onKeyDown={handleAiResizeKeyDown}
                  />
                )}
              </section>
            </aside>
          </div>
        </div>

        {!leftPanelOpen && (
          <button
            type="button"
            className="gis-icon gis-map-glass gis-edge-reopen gis-panel-toggle"
            data-side="left"
            title="Mở bảng điều khiển"
            aria-label="Mở bảng điều khiển"
            onClick={openLeftPanel}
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
            onClick={openRightPanel}
          >
            <PanelRightOpenIcon size={18} />
          </button>
        )}

        <MapCanvas
          mapEnabled={mapEnabled}
          authenticated={data.authenticated}
          overlays={data.overlays}
          legendLayers={data.visibleLegendLayers}
          activeChoropleth={data.activeChoropleth}
          anyLayerFetching={data.anyLayerFetching}
          highlightFeature={highlightFeature}
          bufferZone={bufferZone}
          onClearBuffer={() => setBufferZone(null)}
          selection={selection}
          focusCommand={focusCommand}
          scopedProvince={data.scopedProvince}
          provinceScopeId={data.provinceScopeId}
          provinceScopeActive={data.provinceScopeActive}
          onSelect={handleSelectFeature}
          onExitProvinceScope={handleExitProvinceScope}
          onResetView={handleResetToVietnam}
          expanded={expanded}
          onExpand={() => setExpanded((value) => !value)}
          h3ZoomHint={data.h3ZoomHint}
          limited={data.limited}
          periodControl={
            data.authenticated ? (
              <div
                className="gis-map-period-control gis-map-glass"
                data-historical={!isCurrentPeriod}
                title={`Mốc thời kỳ địa giới · Ngày tham chiếu: ${referenceDate}`}
              >
                <span className="gis-map-period-label" aria-hidden="true">
                  <HistoryIcon size={14} />
                  {!isCustomHistoricalDate && <span>Địa giới</span>}
                </span>
                <div className="gis-period-switch" role="group" aria-label="Mốc thời kỳ địa giới">
                  <button
                    type="button"
                    aria-pressed={isCurrentPeriod}
                    onClick={() => setReferenceDate(todayIsoDate())}
                  >
                    Hiện hành
                  </button>
                  <button
                    type="button"
                    aria-pressed={isHistorical2024}
                    onClick={() => setReferenceDate(HISTORICAL_PRESET_DATE)}
                  >
                    2024
                  </button>
                  {isCustomHistoricalDate && (
                    <button
                      type="button"
                      aria-pressed="true"
                      title={`Đang xem mốc ${referenceDate} · Bấm để mở bộ lọc ngày`}
                      onClick={() => handleNavigateTab("admin")}
                    >
                      {referenceDate}
                    </button>
                  )}
                </div>
              </div>
            ) : null
          }
          layerControl={
            <LayerPopover
              open={layersOpen}
              onOpenChange={setLayersOpen}
              layers={data.layers}
              statuses={data.statuses}
              pending={data.catalogPending}
              error={data.catalogError}
              retry={data.retryCatalog}
              configured={configured}
              authenticated={data.authenticated}
              onOpenCustomLayers={() => handleNavigateTab("custom-layers")}
            />
          }
        />

        <aside className="gis-right" id="gis-inspector" aria-label="Tổng quan và chi tiết phân tích">
          <div className="gis-right-dock-header">
            <div className="gis-right-dock-title">
              <ChartBarIcon size={15} />
              <span>Phân tích thị trường</span>
            </div>

            <button
              type="button"
              className="gis-icon gis-neutral-button gis-panel-toggle gis-dock-collapse"
              title="Thu gọn bảng phân tích"
              aria-label="Thu gọn bảng phân tích"
              onClick={handleToggleRightPanel}
            >
              <PanelRightCloseIcon size={16} />
            </button>
            <button
              type="button"
              className="gis-icon gis-neutral-button gis-mobile-close"
              title="Đóng bảng và quay lại bản đồ"
              aria-label="Đóng bảng và quay lại bản đồ"
              onClick={() => setMobilePanel("map")}
            >
              <CloseIcon size={16} />
            </button>
          </div>

          {/* Sticky View Switcher Row for Right Dock */}
          <div className="gis-right-bar">
            <div className="gis-right-tabs" role="tablist" aria-label="Chế độ xem phân tích">
              {hasContextDetail && (
                <button
                  type="button"
                  role="tab"
                  aria-selected={effectiveRightView === "detail"}
                  onClick={() => setRequestedRightView("detail")}
                >
                  Chi tiết
                </button>
              )}
              <button
                type="button"
                role="tab"
                aria-selected={effectiveRightView === "overview"}
                onClick={() => setRequestedRightView("overview")}
              >
                Tổng quan
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={effectiveRightView === "objects"}
                onClick={() => setRequestedRightView("objects")}
              >
                Trong khung
                {data.authenticated && totalVisibleObjects > 0 && (
                  <span className="gis-tab-count">{number.format(totalVisibleObjects)}</span>
                )}
              </button>
            </div>
          </div>

          <div className="gis-right-scroll">
            <div className="gis-right-stack">
              {/* Mode 1: Contextual Detail View */}
              {effectiveRightView === "detail" && (
                <>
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

                  {selectedAdminUnit && !selectionShowsSameAdmin && (
                    <section className="gis-right-section gis-pinned-scope-card" aria-labelledby="selected-admin-heading">
                      <div className="gis-pinned-scope-row">
                        <span className="gis-layer-icon" aria-hidden="true">
                          <AdminBoundaryIcon size={16} />
                        </span>
                        <div className="gis-context-info">
                          <small id="selected-admin-heading">
                            Phạm vi địa bàn · {adminLevelLabel(selectedAdminUnit.level)}
                          </small>
                          <strong title={selectedAdminUnit.name}>
                            {selectedAdminUnit.name}
                            {selectedAdminUnit.code ? ` (${selectedAdminUnit.code})` : ""}
                          </strong>
                        </div>
                        <div className="gis-context-actions">
                          {selectedAdminUnit.bounds && (
                            <button
                              type="button"
                              className="gis-icon gis-neutral-button"
                              title="Phóng tới ranh giới"
                              aria-label="Phóng tới ranh giới"
                              onClick={() => {
                                setProvinceDrilldownActive(true);
                                focusBounds(selectedAdminUnit.bounds!, {
                                  maxZoom: adminFocusMaxZoom(selectedAdminUnit.level),
                                });
                              }}
                            >
                              <FocusIcon size={14} />
                            </button>
                          )}
                          <button
                            type="button"
                            className="gis-icon gis-neutral-button"
                            title="Xem chi tiết và lịch sử biến động"
                            aria-label="Xem chi tiết và lịch sử biến động"
                            onClick={openAdminHistory}
                          >
                            <HistoryIcon size={14} />
                          </button>
                          <button
                            type="button"
                            className="gis-icon gis-neutral-button"
                            title="Bỏ chọn phạm vi địa bàn"
                            aria-label="Bỏ chọn phạm vi địa bàn"
                            onClick={() => setSelectedAdminUnit(null)}
                          >
                            <CloseIcon size={14} />
                          </button>
                        </div>
                      </div>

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
                    </section>
                  )}

                  {selectedAdminUnit && (
                    <section
                      ref={demographicsCardRef}
                      className="gis-right-section"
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
                </>
              )}

              {/* Mode 2: Overview View */}
              {effectiveRightView === "overview" && (
                <>
                  <section className="gis-right-section" aria-labelledby="analysis-heading">
                    <div className="gis-section-heading gis-card-heading">
                      <ChartBarIcon size={16} />
                      <h2 id="analysis-heading" tabIndex={-1} ref={overviewHeading}>
                        Tổng quan thị trường
                      </h2>
                    </div>
                    <AnalyticsPanel userId={userId} configured={configured} />
                  </section>

                  <section className="gis-right-section" aria-labelledby="layer-guide-heading">
                    <div className="gis-section-heading gis-card-heading">
                      <LayersIcon size={16} />
                      <h2 id="layer-guide-heading">Lớp dữ liệu bản đồ</h2>
                      {data.authenticated && (
                        <button
                          type="button"
                          className="gis-text-button gis-card-action-link"
                          onClick={() => handleNavigateTab("layers")}
                        >
                          Tùy chỉnh
                        </button>
                      )}
                    </div>
                    <ul className="gis-guide-list">
                      {data.layers.map(({ slug, name, kind, description }) => {
                        const Icon = layerIcons[kind];
                        const visible =
                          data.authenticated && (layerSettings[slug] ?? defaultLayerSetting(slug)).visible;
                        if (data.authenticated) {
                          return (
                            <li key={slug}>
                              <button
                                type="button"
                                className="gis-guide-item gis-guide-toggle"
                                data-visible={visible}
                                aria-pressed={visible}
                                onClick={() => setLayerSetting(slug, { visible: !visible })}
                              >
                                <span className="gis-layer-icon">
                                  <Icon size={16} />
                                  <i
                                    className="gis-layer-swatch"
                                    style={{ backgroundColor: layerColors[kind] }}
                                    aria-hidden="true"
                                  />
                                </span>
                                <div className="gis-guide-meta">
                                  <div className="gis-guide-title-row">
                                    <strong>{name}</strong>
                                    <span className="gis-guide-state" data-active={visible}>
                                      {visible ? "Đang bật" : "Đang tắt"}
                                    </span>
                                  </div>
                                  <p>{description || "Lớp dữ liệu địa lý trên bản đồ."}</p>
                                </div>
                              </button>
                            </li>
                          );
                        }
                        return (
                          <li key={slug} className="gis-guide-item" data-visible="false">
                            <span className="gis-layer-icon">
                              <Icon size={16} />
                              <i
                                className="gis-layer-swatch"
                                style={{ backgroundColor: layerColors[kind] }}
                                aria-hidden="true"
                              />
                            </span>
                            <div className="gis-guide-meta">
                              <div className="gis-guide-title-row">
                                <strong>{name}</strong>
                              </div>
                              <p>{description || "Lớp dữ liệu địa lý trên bản đồ."}</p>
                            </div>
                          </li>
                        );
                      })}
                    </ul>
                  </section>

                  {data.authenticated && !hasContextDetail && (
                    <section className="gis-right-section gis-empty-callout" aria-labelledby="no-selection-heading">
                      <div className="gis-callout-head">
                        <span className="gis-callout-icon" aria-hidden="true">
                          <InfoIcon size={16} />
                        </span>
                        <h2 id="no-selection-heading">Chưa chọn đối tượng</h2>
                      </div>
                      <p>
                        Chọn một địa bàn, điểm quan tâm hoặc ô H3 trên bản đồ để xem chi tiết, lịch sử biến động và dữ
                        liệu nhân khẩu học.
                      </p>
                    </section>
                  )}
                </>
              )}

              {/* Mode 3: Objects in Current Viewport */}
              {effectiveRightView === "objects" && (
                <section className="gis-right-section" aria-labelledby="objects-heading">
                  <div className="gis-section-heading gis-card-heading">
                    <ListIcon size={16} />
                    <h2 id="objects-heading" tabIndex={-1} ref={overviewHeading}>
                      Đối tượng trong khung nhìn
                    </h2>
                    {data.authenticated && (
                      <span className="gis-counter">{number.format(totalVisibleObjects)}</span>
                    )}
                  </div>

                  <div className="gis-feature-list">
                    {activeOverlays.length > 0 && totalVisibleObjects > 0 ? (
                      <>
                        <label className="gis-object-filter">
                          <span className="sr-only">Lọc đối tượng trong khung nhìn</span>
                          <span className="gis-field">
                            <SearchIcon size={14} />
                            <input
                              type="search"
                              name="viewport-object-filter"
                              autoComplete="off"
                              placeholder="Lọc theo tên, mã, nhóm…"
                              value={objectQuery}
                              onChange={(event) => setObjectQuery(event.target.value)}
                            />
                          </span>
                        </label>

                        {filteredObjectGroups.every(({ items }) => items.length === 0) ? (
                          <div className="gis-empty">
                            <SearchIcon size={20} />
                            <p>Không tìm thấy đối tượng phù hợp với &ldquo;{objectQuery.trim()}&rdquo;.</p>
                          </div>
                        ) : (
                          filteredObjectGroups.map(({ overlay, layerName, items }) => {
                            if (normalizedObjectQuery && items.length === 0) return null;
                            const isExpanded = Boolean(expandedObjectGroups[overlay.id]);
                            const visibleItems = isExpanded ? items : items.slice(0, OBJECT_LIST_INITIAL_LIMIT);
                            const remaining = items.length - visibleItems.length;
                            return (
                              <details key={overlay.id} open={overlay.kind === "admin" || overlay.kind === "poi" || Boolean(normalizedObjectQuery)}>
                                <summary>
                                  <span>{layerName}</span>
                                  <b>{number.format(items.length)}</b>
                                </summary>
                                <ul>
                                  {visibleItems.map((item) => (
                                    <li key={item.key}>
                                      <button
                                        type="button"
                                        onClick={() =>
                                          handleSelectFeature({
                                            layerId: overlay.id,
                                            feature: item.feature,
                                            at: item.at,
                                          })
                                        }
                                      >
                                        <strong>{item.name}</strong>
                                        {item.subtitle && <small>{item.subtitle}</small>}
                                      </button>
                                    </li>
                                  ))}
                                </ul>
                                {remaining > 0 && (
                                  <button
                                    type="button"
                                    className="gis-load-more-btn"
                                    onClick={() =>
                                      setExpandedObjectGroups((prev) => ({ ...prev, [overlay.id]: true }))
                                    }
                                  >
                                    Xem thêm {number.format(remaining)} đối tượng
                                  </button>
                                )}
                              </details>
                            );
                          })
                        )}
                      </>
                    ) : (
                      <div className="gis-empty">
                        <ListIcon size={20} />
                        <p>
                          {data.authenticated
                            ? "Chưa có đối tượng hiển thị trong khung nhìn hiện tại. Hãy bật lớp dữ liệu hoặc phóng to bản đồ."
                            : "Đăng nhập để xem danh sách địa bàn, điểm quan tâm và ô H3 trong khung nhìn."}
                        </p>
                      </div>
                    )}
                  </div>
                </section>
              )}
            </div>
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
          onClick={() => {
            setLayersOpen(false);
            setLeftPanelOpen(true);
            setMobilePanel("layers");
          }}
        >
          <SearchIcon size={18} /> Tra cứu
        </button>
        <button
          type="button"
          aria-controls="gis-inspector"
          aria-pressed={mobilePanel === "analytics"}
          onClick={() => {
            setLayersOpen(false);
            setMobilePanel("analytics");
          }}
        >
          <ChartBarIcon size={18} /> {hasContextDetail ? "Chi tiết" : "Tổng quan"}
        </button>
      </nav>
    </div>
  );
}
