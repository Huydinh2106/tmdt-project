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
  DemographicsIcon,
  DotsIcon,
  ExpandWidthIcon,
  FocusIcon,
  HistoryIcon,
  InfoIcon,
  ListIcon,
  LoginIcon,
  MapViewIcon,
  PanelLeftCloseIcon,
  PanelLeftOpenIcon,
  PanelRightCloseIcon,
  PanelRightOpenIcon,
  SearchIcon,
  ShrinkWidthIcon,
  WebgisAiIcon,
} from "@/components/icons";
import { AppLogo } from "@/components/layout/app-logo";
import "@/components/workspace-panel/workspace-panel.css";
import { AdminUnitPanel } from "@/features/admin-units/admin-unit-panel";
import { buildAdminSelection, selectedAdminUnitFromFeature } from "@/features/admin-units/repository";
import { useAdminExplorerStore } from "@/features/admin-units/store";
import { AiPanel } from "@/features/ai-assistant/ai-panel";
import { AnalyticsPanel } from "@/features/analytics/analytics-panel";
import { BufferPanel } from "@/features/buffer/buffer-panel";
import {
  computeBufferBounds,
  DEFAULT_SINGLE_BUFFER_RADIUS,
  maxZoomForBufferRadius,
} from "@/features/buffer/types";
import { CustomLayersPanel } from "@/features/custom-layers/custom-layers-panel";
import { DemographicsPanel } from "@/features/demographics/demographics-panel";
import { H3Panel } from "@/features/h3/h3-panel";
import { H3_FOCUS_ZOOM } from "@/features/h3/types";
import {
  featureBoundsTuple,
  featureCenter,
  featureName,
  formatFeatureSubtitle,
  searchText,
} from "@/features/layers/geojson";
import { LayerPopover } from "@/features/layers/layer-popover";
import { PoiPanel } from "@/features/poi/poi-panel";
import { useFilterStore } from "@/stores/filter-store";
import { defaultLayerSetting, useMapStore } from "@/stores/map-store";
import {
  BOTTOM_LEFT_MODULES,
  getLeftModuleMeta,
  OVERFLOW_LEFT_MODULES,
  PRIMARY_LEFT_MODULES,
  type LeftWorkspaceModuleMeta,
} from "../left-panel-registry";
import type { MapPickedPoint, MapSelection } from "../types/map-provider";
import type { MapLaunchParams } from "../launch-params";
import { useMapLaunchParams } from "../use-map-launch-params";
import {
  adminFocusMaxZoom,
  adminLevelLabel,
  formatViDate,
  HISTORICAL_PRESET_DATE,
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
const OBJECT_LIST_INITIAL_LIMIT = 60;
const LEFT_PANEL_MIN_WIDTH = 240;
const LEFT_PANEL_WIDE_WIDTH = 520;
const LEFT_PANEL_MAX_WIDTH = 680;
const LEFT_PANEL_WIDE_THRESHOLD = 400;
const RIGHT_PANEL_MIN_WIDTH = 276;
const RIGHT_PANEL_WIDE_WIDTH = 520;
const RIGHT_PANEL_MAX_WIDTH = 680;
const RIGHT_PANEL_WIDE_THRESHOLD = 400;
const MIN_MAP_CENTER_WIDTH = 260;
const RESIZE_DRAG_THRESHOLD_PX = 3;
const RESIZE_KEYBOARD_STEP_PX = 28;

type ResizablePanelSide = "left" | "right";

function WorkspaceBrand({ size, title }: { size: number; title?: string }) {
  return (
    <Link
      href="/?hub=1"
      className="gis-brand gis-brand-link"
      title={title ?? "Quay về Trang chủ WebGIS Thị trường Việt Nam"}
      aria-label="Quay về Trang chủ"
    >
      <span className="gis-brand-mark">
        <AppLogo size={size} tone="brand" />
      </span>
      <div className="gis-brand-text">
        <strong>WebGIS</strong>
        <small>Thị trường Việt Nam</small>
      </div>
    </Link>
  );
}

type RightPanelView = "detail" | "overview" | "objects";

function isCompactDesktop(): boolean {
  return typeof window !== "undefined" && window.matchMedia("(min-width: 991px) and (max-width: 1279px)").matches;
}

function isMobileViewport(): boolean {
  return typeof window !== "undefined" && window.matchMedia("(max-width: 990px)").matches;
}

export function MapWorkspace({
  mapEnabled,
  userId,
  userEmail,
  configured,
  authAction,
  initialLaunchParams,
}: {
  mapEnabled: boolean;
  userId: string | null;
  userEmail: string | null;
  configured: boolean;
  authAction: ReactNode;
  initialLaunchParams?: MapLaunchParams | null;
}) {
  const previousUserId = useRef<string | null | undefined>(undefined);
  useEffect(() => {
    if (previousUserId.current !== undefined && previousUserId.current !== userId) {
      useMapStore.getState().resetSessionState();
      useFilterStore.getState().resetAllFilters();
      useAdminExplorerStore.getState().resetAdminExplorerState();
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
  const autoAdminLevel = useMapStore((state) => state.autoAdminLevel);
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
  const bufferPickMode = useMapStore((state) => state.bufferPickMode);
  const setBufferPickMode = useMapStore((state) => state.setBufferPickMode);
  const setAiPendingPrompt = useMapStore((state) => state.setAiPendingPrompt);
  const leftPanelWidth = useMapStore((state) => state.leftPanelWidth);
  const setLeftPanelWidth = useMapStore((state) => state.setLeftPanelWidth);
  const rightPanelWidth = useMapStore((state) => state.rightPanelWidth);
  const setRightPanelWidth = useMapStore((state) => state.setRightPanelWidth);
  const leftPanelOpen = useMapStore((state) => state.leftPanelOpen);
  const rightPanelOpen = useMapStore((state) => state.rightPanelOpen);
  const setLeftPanelOpen = useMapStore((state) => state.setLeftPanelOpen);
  const setRightPanelOpen = useMapStore((state) => state.setRightPanelOpen);
  const layerSettings = useMapStore((state) => state.layerSettings);
  const h3ZoomActive = useMapStore((state) => state.h3ZoomActive);
  const poiFilter = useFilterStore((state) => state.poi);
  const demographicsFilter = useFilterStore((state) => state.demographics);
  const h3Filter = useFilterStore((state) => state.h3);
  const compareUnitsCount = useAdminExplorerStore((state) => state.compareUnits.length);
  const adminChoroplethMode = useAdminExplorerStore((state) => state.choroplethMode);

  const [mobilePanel, setMobilePanel] = useState<"map" | "layers" | "analytics">("map");
  const [layersOpen, setLayersOpen] = useState(false);
  const [railOverflowOpen, setRailOverflowOpen] = useState(false);
  const [aiStreaming, setAiStreaming] = useState(false);
  const [requestedRightView, setRequestedRightView] = useState<RightPanelView>("overview");
  const [objectQuery, setObjectQuery] = useState("");
  const [expandedObjectGroups, setExpandedObjectGroups] = useState<Record<string, boolean>>({});
  const [expanded, setExpanded] = useState(false);
  const [resizingSide, setResizingSide] = useState<ResizablePanelSide | null>(null);
  const leftDockRef = useRef<HTMLDivElement>(null);
  const navRailRef = useRef<HTMLElement>(null);
  const railOverflowRef = useRef<HTMLDivElement>(null);
  const sidebarRef = useRef<HTMLElement>(null);
  const rightPanelRef = useRef<HTMLElement>(null);
  const panelResizeRef = useRef<{
    side: ResizablePanelSide;
    startX: number;
    startWidth: number;
    pointerId: number;
    moved: boolean;
  } | null>(null);
  const overviewHeading = useRef<HTMLHeadingElement>(null);
  const demographicsCardRef = useRef<HTMLElement>(null);

  const isLeftWide = leftPanelWidth !== null && leftPanelWidth >= LEFT_PANEL_WIDE_THRESHOLD;
  const isRightWide = rightPanelWidth !== null && rightPanelWidth >= RIGHT_PANEL_WIDE_THRESHOLD;

  const measureLayoutMetrics = useCallback(() => {
    const viewportWidth = typeof window === "undefined" ? 1440 : window.innerWidth;
    const dockLeft = leftDockRef.current?.getBoundingClientRect().left;
    const gutter = dockLeft && dockLeft > 0 ? Math.round(dockLeft) : 10;
    const railMeasured = navRailRef.current?.getBoundingClientRect().width;
    const railWidth = railMeasured && railMeasured > 0 ? Math.round(railMeasured) + 2 : 80;
    const sidebarMeasured = sidebarRef.current?.getBoundingClientRect().width;
    const rightMeasured = rightPanelRef.current?.getBoundingClientRect().width;
    const defaultLeftWidth = isCompactDesktop()
      ? 288
      : Math.round(Math.min(328, Math.max(296, viewportWidth * 0.196)));
    const defaultRightWidth = isCompactDesktop()
      ? 301
      : Math.round(Math.min(336, Math.max(301, viewportWidth * 0.21)));
    return {
      viewportWidth,
      gutter,
      railWidth,
      measuredLeftWidth: sidebarMeasured && sidebarMeasured > 0 ? Math.round(sidebarMeasured) : defaultLeftWidth,
      measuredRightWidth: rightMeasured && rightMeasured > 0 ? Math.round(rightMeasured) : defaultRightWidth,
    };
  }, []);

  const computeMaxPanelWidth = useCallback(
    (
      side: ResizablePanelSide,
      overrides?: {
        leftOpen?: boolean;
        rightOpen?: boolean;
        leftWidth?: number | null;
        rightWidth?: number | null;
      },
    ): number => {
      const state = useMapStore.getState();
      const isLeftOpen = overrides?.leftOpen ?? state.leftPanelOpen;
      const isRightOpen = overrides?.rightOpen ?? state.rightPanelOpen;
      const currentLeftW = overrides?.leftWidth !== undefined ? overrides.leftWidth : state.leftPanelWidth;
      const currentRightW = overrides?.rightWidth !== undefined ? overrides.rightWidth : state.rightPanelWidth;

      const { viewportWidth, gutter, railWidth, measuredLeftWidth, measuredRightWidth } = measureLayoutMetrics();
      const reopenReserve = 46;

      if (side === "left") {
        const rightOccupied = isRightOpen ? (currentRightW ?? measuredRightWidth) + gutter : gutter + reopenReserve;
        const available = viewportWidth - gutter - railWidth - rightOccupied - MIN_MAP_CENTER_WIDTH;
        return Math.max(LEFT_PANEL_MIN_WIDTH, Math.min(LEFT_PANEL_MAX_WIDTH, Math.floor(available)));
      }

      const leftOccupied = isLeftOpen
        ? gutter + railWidth + (currentLeftW ?? measuredLeftWidth)
        : gutter + railWidth + reopenReserve;
      const available = viewportWidth - leftOccupied - gutter - MIN_MAP_CENTER_WIDTH;
      return Math.max(RIGHT_PANEL_MIN_WIDTH, Math.min(RIGHT_PANEL_MAX_WIDTH, Math.floor(available)));
    },
    [measureLayoutMetrics],
  );

  const reconcilePanelWidths = useCallback(
    (targetLeftOpen: boolean, targetRightOpen: boolean, prioritySide?: ResizablePanelSide) => {
      if (isMobileViewport()) return;
      const { leftPanelWidth: currentLeft, rightPanelWidth: currentRight } = useMapStore.getState();
      if (currentLeft === null && currentRight === null) return;

      if (targetLeftOpen && !targetRightOpen) {
        if (currentLeft !== null) {
          const maxLeft = computeMaxPanelWidth("left", { leftOpen: true, rightOpen: false });
          if (currentLeft > maxLeft) setLeftPanelWidth(maxLeft);
        }
        return;
      }

      if (targetRightOpen && !targetLeftOpen) {
        if (currentRight !== null) {
          const maxRight = computeMaxPanelWidth("right", { leftOpen: false, rightOpen: true });
          if (currentRight > maxRight) setRightPanelWidth(maxRight);
        }
        return;
      }

      if (!targetLeftOpen && !targetRightOpen) return;

      if (prioritySide === "left") {
        let nextRight = currentRight;
        if (nextRight !== null) {
          const maxRight = computeMaxPanelWidth("right", {
            leftOpen: true,
            rightOpen: true,
            leftWidth: currentLeft,
          });
          if (nextRight > maxRight) {
            nextRight = maxRight;
            setRightPanelWidth(maxRight);
          }
        }
        if (currentLeft !== null) {
          const maxLeft = computeMaxPanelWidth("left", {
            leftOpen: true,
            rightOpen: true,
            rightWidth: nextRight,
          });
          if (currentLeft > maxLeft) setLeftPanelWidth(maxLeft);
        }
        return;
      }

      if (prioritySide === "right") {
        let nextLeft = currentLeft;
        if (nextLeft !== null) {
          const maxLeft = computeMaxPanelWidth("left", {
            leftOpen: true,
            rightOpen: true,
            rightWidth: currentRight,
          });
          if (nextLeft > maxLeft) {
            nextLeft = maxLeft;
            setLeftPanelWidth(maxLeft);
          }
        }
        if (currentRight !== null) {
          const maxRight = computeMaxPanelWidth("right", {
            leftOpen: true,
            rightOpen: true,
            leftWidth: nextLeft,
          });
          if (currentRight > maxRight) setRightPanelWidth(maxRight);
        }
        return;
      }

      const { viewportWidth, gutter, railWidth, measuredLeftWidth, measuredRightWidth } = measureLayoutMetrics();
      const totalBudget = viewportWidth - gutter * 2 - railWidth - MIN_MAP_CENTER_WIDTH;
      const effLeft = currentLeft ?? measuredLeftWidth;
      const effRight = currentRight ?? measuredRightWidth;
      const overflow = effLeft + effRight - totalBudget;
      if (overflow <= 0) return;

      if (currentLeft !== null && currentRight !== null) {
        const slackLeft = Math.max(0, currentLeft - LEFT_PANEL_MIN_WIDTH);
        const slackRight = Math.max(0, currentRight - RIGHT_PANEL_MIN_WIDTH);
        const totalSlack = slackLeft + slackRight;
        if (totalSlack <= 0) {
          if (currentLeft !== LEFT_PANEL_MIN_WIDTH) setLeftPanelWidth(LEFT_PANEL_MIN_WIDTH);
          if (currentRight !== RIGHT_PANEL_MIN_WIDTH) setRightPanelWidth(RIGHT_PANEL_MIN_WIDTH);
          return;
        }
        const reduceLeft = Math.min(slackLeft, Math.round(overflow * (slackLeft / totalSlack)));
        const reduceRight = Math.min(slackRight, overflow - reduceLeft);
        const nextLeft = Math.max(LEFT_PANEL_MIN_WIDTH, currentLeft - reduceLeft);
        const nextRight = Math.max(RIGHT_PANEL_MIN_WIDTH, currentRight - reduceRight);
        if (nextLeft !== currentLeft) setLeftPanelWidth(nextLeft);
        if (nextRight !== currentRight) setRightPanelWidth(nextRight);
      } else if (currentLeft !== null) {
        const nextLeft = Math.max(LEFT_PANEL_MIN_WIDTH, Math.min(LEFT_PANEL_MAX_WIDTH, Math.floor(totalBudget - effRight)));
        if (nextLeft < currentLeft) setLeftPanelWidth(nextLeft);
      } else if (currentRight !== null) {
        const nextRight = Math.max(RIGHT_PANEL_MIN_WIDTH, Math.min(RIGHT_PANEL_MAX_WIDTH, Math.floor(totalBudget - effLeft)));
        if (nextRight < currentRight) setRightPanelWidth(nextRight);
      }
    },
    [computeMaxPanelWidth, measureLayoutMetrics, setLeftPanelWidth, setRightPanelWidth],
  );

  const openLeftPanel = useCallback(() => {
    setLeftPanelOpen(true);
    if (isCompactDesktop()) {
      setRightPanelOpen(false);
      reconcilePanelWidths(true, false, "left");
      return;
    }
    reconcilePanelWidths(true, useMapStore.getState().rightPanelOpen, "left");
  }, [reconcilePanelWidths, setLeftPanelOpen, setRightPanelOpen]);

  const openRightPanel = useCallback(() => {
    setRightPanelOpen(true);
    if (isCompactDesktop()) {
      setLeftPanelOpen(false);
      reconcilePanelWidths(false, true, "right");
      return;
    }
    reconcilePanelWidths(useMapStore.getState().leftPanelOpen, true, "right");
  }, [reconcilePanelWidths, setLeftPanelOpen, setRightPanelOpen]);

  const handleToggleAiWide = useCallback(() => {
    if (leftPanelWidth !== null && leftPanelWidth >= LEFT_PANEL_WIDE_THRESHOLD) {
      setLeftPanelWidth(null);
      return;
    }
    const maxWidth = computeMaxPanelWidth("left");
    setLeftPanelWidth(Math.min(LEFT_PANEL_WIDE_WIDTH, maxWidth));
  }, [computeMaxPanelWidth, leftPanelWidth, setLeftPanelWidth]);

  const handleToggleRightWide = useCallback(() => {
    if (rightPanelWidth !== null && rightPanelWidth >= RIGHT_PANEL_WIDE_THRESHOLD) {
      setRightPanelWidth(null);
      return;
    }
    const maxWidth = computeMaxPanelWidth("right");
    setRightPanelWidth(Math.min(RIGHT_PANEL_WIDE_WIDTH, maxWidth));
  }, [computeMaxPanelWidth, rightPanelWidth, setRightPanelWidth]);

  const handleTogglePanelWidth = useCallback(
    (side: ResizablePanelSide) => {
      const state = useMapStore.getState();
      if (side === "left") {
        if (state.leftPanelWidth !== null) {
          setLeftPanelWidth(null);
          return;
        }
        const maxWidth = computeMaxPanelWidth("left");
        setLeftPanelWidth(Math.min(LEFT_PANEL_WIDE_WIDTH, maxWidth));
        return;
      }
      if (state.rightPanelWidth !== null) {
        setRightPanelWidth(null);
        return;
      }
      const maxWidth = computeMaxPanelWidth("right");
      setRightPanelWidth(Math.min(RIGHT_PANEL_WIDE_WIDTH, maxWidth));
    },
    [computeMaxPanelWidth, setLeftPanelWidth, setRightPanelWidth],
  );

  const handlePanelResizeStart = useCallback(
    (side: ResizablePanelSide, event: ReactPointerEvent<HTMLDivElement>) => {
      if (event.button !== 0 || isMobileViewport()) return;
      event.preventDefault();
      const element = side === "left" ? sidebarRef.current : rightPanelRef.current;
      const minWidth = side === "left" ? LEFT_PANEL_MIN_WIDTH : RIGHT_PANEL_MIN_WIDTH;
      const currentWidth = element?.getBoundingClientRect().width ?? minWidth;
      panelResizeRef.current = {
        side,
        startX: event.clientX,
        startWidth: currentWidth,
        pointerId: event.pointerId,
        moved: false,
      };
      event.currentTarget.setPointerCapture(event.pointerId);
      setResizingSide(side);
    },
    [],
  );

  const handlePanelResizeMove = useCallback(
    (event: ReactPointerEvent<HTMLDivElement>) => {
      const drag = panelResizeRef.current;
      if (!drag || drag.pointerId !== event.pointerId) return;
      const rawDelta = event.clientX - drag.startX;
      if (!drag.moved) {
        if (Math.abs(rawDelta) < RESIZE_DRAG_THRESHOLD_PX) return;
        drag.moved = true;
      }
      const signedDelta = drag.side === "left" ? rawDelta : -rawDelta;
      const minWidth = drag.side === "left" ? LEFT_PANEL_MIN_WIDTH : RIGHT_PANEL_MIN_WIDTH;
      const maxWidth = computeMaxPanelWidth(drag.side);
      const nextWidth = Math.round(Math.min(maxWidth, Math.max(minWidth, drag.startWidth + signedDelta)));
      if (drag.side === "left") {
        setLeftPanelWidth(nextWidth);
      } else {
        setRightPanelWidth(nextWidth);
      }
    },
    [computeMaxPanelWidth, setLeftPanelWidth, setRightPanelWidth],
  );

  const handlePanelResizeEnd = useCallback((event: ReactPointerEvent<HTMLDivElement>) => {
    const drag = panelResizeRef.current;
    if (!drag || drag.pointerId !== event.pointerId) return;
    panelResizeRef.current = null;
    if (event.currentTarget.hasPointerCapture(event.pointerId)) {
      event.currentTarget.releasePointerCapture(event.pointerId);
    }
    setResizingSide(null);
  }, []);

  const handlePanelResizeKeyDown = useCallback(
    (side: ResizablePanelSide, event: ReactKeyboardEvent<HTMLDivElement>) => {
      const minWidth = side === "left" ? LEFT_PANEL_MIN_WIDTH : RIGHT_PANEL_MIN_WIDTH;
      const maxWidth = computeMaxPanelWidth(side);
      const storedWidth = side === "left" ? leftPanelWidth : rightPanelWidth;
      const element = side === "left" ? sidebarRef.current : rightPanelRef.current;
      const currentWidth = storedWidth ?? Math.round(element?.getBoundingClientRect().width ?? minWidth);
      const setWidth = side === "left" ? setLeftPanelWidth : setRightPanelWidth;
      const expandKey = side === "left" ? "ArrowRight" : "ArrowLeft";
      const shrinkKey = side === "left" ? "ArrowLeft" : "ArrowRight";

      if (event.key === expandKey) {
        event.preventDefault();
        setWidth(Math.min(maxWidth, currentWidth + RESIZE_KEYBOARD_STEP_PX));
      } else if (event.key === shrinkKey) {
        event.preventDefault();
        setWidth(Math.max(minWidth, currentWidth - RESIZE_KEYBOARD_STEP_PX));
      } else if (event.key === "Home") {
        event.preventDefault();
        setWidth(null);
      } else if (event.key === "Enter" || event.key === " ") {
        event.preventDefault();
        handleTogglePanelWidth(side);
      }
    },
    [computeMaxPanelWidth, handleTogglePanelWidth, leftPanelWidth, rightPanelWidth, setLeftPanelWidth, setRightPanelWidth],
  );

  useEffect(() => {
    function onWindowResize() {
      const state = useMapStore.getState();
      reconcilePanelWidths(state.leftPanelOpen, state.rightPanelOpen);
    }
    window.addEventListener("resize", onWindowResize);
    return () => window.removeEventListener("resize", onWindowResize);
  }, [reconcilePanelWidths]);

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
      if (useAdminScope && selectedAdminUnit) {
        if (
          selectedAdminUnit.level === "commune" &&
          typeof props.adminUnitId === "string" &&
          props.adminUnitId !== selectedAdminUnit.id
        ) {
          return null;
        }
        if (selectedAdminUnit.level !== "commune" && selectedAdminUnit.bounds) {
          const [west, south, east, north] = selectedAdminUnit.bounds;
          const [lng, lat] = rawSelection.at;
          if (lng < west || lng > east || lat < south || lat > north) {
            return null;
          }
        }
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
          ? autoAdminLevel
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

  const handleClearAdminScope = useCallback(() => {
    setSelectedAdminUnit(null);
    const currentSelection = useMapStore.getState().selection;
    if (currentSelection) {
      const currentLayer = data.layers.find(({ slug }) => slug === currentSelection.layerId);
      if (currentLayer?.kind === "admin" || currentLayer?.kind === "demographics") {
        setSelection(null);
        setRequestedRightView("overview");
      }
    } else {
      setRequestedRightView("overview");
    }
  }, [data.layers, setSelectedAdminUnit, setSelection]);

  // Zooming out only exits commune drilldown so nationwide provinces appear again
  // without wiping the user's active admin unit, demographics, or POI scope.
  const handleExitProvinceScope = useCallback(() => {
    setProvinceDrilldownActive(false);
  }, [setProvinceDrilldownActive]);

  const closeSelection = useCallback(() => {
    const state = useMapStore.getState();
    const currentSelection = state.selection;
    const currentUnit = state.selectedAdminUnit;
    const currentLayer = currentSelection
      ? data.layers.find(({ slug }) => slug === currentSelection.layerId)
      : undefined;
    const closingActiveAdminUnit = Boolean(
      currentSelection &&
        currentUnit &&
        (currentLayer?.kind === "admin" || currentLayer?.kind === "demographics") &&
        selectedAdminUnitFromFeature(currentSelection.feature)?.id === currentUnit.id,
    );

    setSelection(null);
    if (closingActiveAdminUnit) {
      setSelectedAdminUnit(null);
      setRequestedRightView("overview");
    } else if (!currentUnit) {
      setRequestedRightView("overview");
    }
    requestAnimationFrame(() => overviewHeading.current?.focus({ preventScroll: true }));
  }, [data.layers, setSelectedAdminUnit, setSelection]);

  useEffect(() => {
    function onGlobalKeyDown(event: KeyboardEvent) {
      if (event.defaultPrevented) return;
      if (event.key === "Escape") {
        if (bufferPickMode) setBufferPickMode(false);
        else if (railOverflowOpen) setRailOverflowOpen(false);
        else if (expanded) setExpanded(false);
        else if (selection) closeSelection();
        else if (mobilePanel !== "map") setMobilePanel("map");
        return;
      }
      if (event.metaKey || event.ctrlKey || event.altKey || isMobileViewport()) return;
      const target = event.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === "INPUT" ||
          target.tagName === "TEXTAREA" ||
          target.tagName === "SELECT" ||
          target.isContentEditable)
      ) {
        return;
      }
      if (event.key === "[") {
        event.preventDefault();
        handleToggleLeftPanel();
      } else if (event.key === "]") {
        event.preventDefault();
        handleToggleRightPanel();
      }
    }
    window.addEventListener("keydown", onGlobalKeyDown);
    return () => window.removeEventListener("keydown", onGlobalKeyDown);
  }, [
    bufferPickMode,
    closeSelection,
    expanded,
    handleToggleLeftPanel,
    handleToggleRightPanel,
    mobilePanel,
    railOverflowOpen,
    selection,
    setBufferPickMode,
  ]);

  useEffect(() => {
    if (!railOverflowOpen) return;
    function onPointerDown(event: PointerEvent) {
      if (railOverflowRef.current && !railOverflowRef.current.contains(event.target as Node)) {
        setRailOverflowOpen(false);
      }
    }
    document.addEventListener("pointerdown", onPointerDown);
    return () => document.removeEventListener("pointerdown", onPointerDown);
  }, [railOverflowOpen]);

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
      if (
        tab === "admin" ||
        tab === "poi" ||
        tab === "h3" ||
        tab === "buffer" ||
        tab === "custom-layers" ||
        tab === "ai"
      ) {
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

  useMapLaunchParams(initialLaunchParams, {
    userId,
    configured,
    onSelectAdminUnit: handleSelectAdminUnit,
  });

  const openAdminHistory = useCallback(() => {
    if (!selectedAdminUnit) return;
    setLayerSetting("dia-gioi", { visible: true });
    setProvinceDrilldownActive(true);
    handleSelectFeature(buildAdminSelection(selectedAdminUnit));
  }, [handleSelectFeature, selectedAdminUnit, setLayerSetting, setProvinceDrilldownActive]);

  const handlePickBufferPoint = useCallback(
    (picked: MapPickedPoint) => {
      const currentZone = useMapStore.getState().bufferZone;
      const keepMulti =
        currentZone?.radiiMeters && currentZone.radiiMeters.length >= 2
          ? [...currentZone.radiiMeters].sort((a, b) => a - b)
          : undefined;
      const radiusMeters = keepMulti
        ? keepMulti[keepMulti.length - 1]!
        : (currentZone?.radiusMeters ?? DEFAULT_SINGLE_BUFFER_RADIUS);

      setBufferPickMode(false);
      setBufferZone({
        lng: picked.at[0],
        lat: picked.at[1],
        radiusMeters,
        ...(keepMulti ? { radiiMeters: keepMulti } : {}),
        label: picked.suggestedLabel ?? "Điểm khảo sát",
        categoryFilter: currentZone?.categoryFilter ?? null,
      });
      focusBounds(computeBufferBounds(picked.at[0], picked.at[1], radiusMeters), {
        maxZoom: maxZoomForBufferRadius(radiusMeters),
      });
      setLeftTab("buffer");
      openLeftPanel();
    },
    [focusBounds, openLeftPanel, setBufferPickMode, setBufferZone, setLeftTab],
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

  const activeLeftTabMeta = getLeftModuleMeta(leftTab);
  const isCurrentPeriod = referenceDate >= "2025-07-01";
  const isHistorical2024 = referenceDate === HISTORICAL_PRESET_DATE;
  const isCustomHistoricalDate = !isCurrentPeriod && !isHistorical2024;

  const activeLinkedSlug = activeLeftTabMeta.linkedLayerSlug;
  const activeLinkedVisible = activeLinkedSlug
    ? (layerSettings[activeLinkedSlug] ?? defaultLayerSetting(activeLinkedSlug)).visible
    : false;

  const visibleCustomLayerCount = useMemo(() => {
    if (!data.authenticated) return 0;
    return data.layers.filter(
      (layer) => layer.kind === "custom" && (layerSettings[layer.slug] ?? defaultLayerSetting(layer.slug)).visible,
    ).length;
  }, [data.authenticated, data.layers, layerSettings]);

  const getRailIndicator = useCallback(
    (id: LeftWorkspaceTab): { badge?: number; dot?: boolean; pulse?: boolean } => {
      if (!data.authenticated) return {};
      if (id === "admin") {
        if (compareUnitsCount > 0) return { badge: compareUnitsCount };
        if (adminChoroplethMode !== "none" || !isCurrentPeriod) return { dot: true };
        return {};
      }
      if (id === "poi") {
        if (poiFilter.query.trim() || poiFilter.category) return { dot: true };
        return {};
      }
      if (id === "h3") {
        const h3Vis = (layerSettings.h3 ?? defaultLayerSetting("h3")).visible;
        return h3Vis ? { dot: true } : {};
      }
      if (id === "buffer") {
        if (bufferPickMode) return { dot: true, pulse: true };
        if (bufferZone) {
          if (bufferZone.radiiMeters && bufferZone.radiiMeters.length >= 2) {
            return { badge: bufferZone.radiiMeters.length };
          }
          return { dot: true };
        }
        return {};
      }
      if (id === "custom-layers") {
        return visibleCustomLayerCount > 0 ? { badge: visibleCustomLayerCount } : {};
      }
      if (id === "ai") {
        return aiStreaming ? { dot: true, pulse: true } : {};
      }
      return {};
    },
    [
      adminChoroplethMode,
      aiStreaming,
      bufferPickMode,
      bufferZone,
      compareUnitsCount,
      data.authenticated,
      isCurrentPeriod,
      layerSettings,
      poiFilter.category,
      poiFilter.query,
      visibleCustomLayerCount,
    ],
  );

  function handleToggleActiveLinkedLayer() {
    if (!activeLinkedSlug) return;
    const nextVisible = !activeLinkedVisible;
    setLayerSetting(activeLinkedSlug, { visible: nextVisible });
    if (nextVisible && activeLinkedSlug === "h3" && viewport && !h3ZoomActive) {
      focusPoint(viewport.center, H3_FOCUS_ZOOM);
    }
  }

  const renderRailButton = (mod: LeftWorkspaceModuleMeta) => {
    const Icon = mod.icon;
    const indicator = getRailIndicator(mod.id);
    const pressed = leftPanelOpen && leftTab === mod.id;
    return (
      <button
        key={mod.id}
        type="button"
        className="gis-rail-item"
        data-copilot={mod.isCopilot || undefined}
        title={mod.tooltip}
        aria-label={mod.tooltip}
        aria-pressed={pressed}
        onClick={() => {
          setRailOverflowOpen(false);
          handleSelectRailTab(mod.id);
        }}
      >
        <span className="gis-rail-icon-wrap">
          <Icon size={20} />
          {indicator.badge !== undefined ? (
            <span className="gis-rail-badge" aria-hidden="true">
              {indicator.badge}
            </span>
          ) : indicator.dot ? (
            <span className="gis-rail-dot" data-pulse={indicator.pulse || undefined} aria-hidden="true" />
          ) : null}
        </span>
        <span className="gis-rail-label">{mod.shortLabel}</span>
      </button>
    );
  };

  const hasContextDetail = Boolean(selection || selectedAdminUnit);
  const effectiveRightView: RightPanelView =
    requestedRightView === "detail" && !hasContextDetail ? "overview" : requestedRightView;

  const selectionShowsSameAdmin = Boolean(
    selection &&
      (selectedLayer?.kind === "admin" || selectedLayer?.kind === "demographics") &&
      selectedAdminUnit &&
      selectedAdminUnitFromFeature(selection.feature)?.id === selectedAdminUnit.id,
  );
  const detailAlreadyShowsDemographics = Boolean(
    selection && selectedLayer?.kind === "demographics" && selectionShowsSameAdmin,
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
          const subtitle = formatFeatureSubtitle(overlay.kind, feature, { includeAdminLevel: true });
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

  const workspaceStyle = useMemo<CSSProperties | undefined>(() => {
    if (leftPanelWidth === null && rightPanelWidth === null) return undefined;
    const style: Record<string, string> = {};
    if (leftPanelWidth !== null) style["--gis-left-w"] = `${leftPanelWidth}px`;
    if (rightPanelWidth !== null) style["--gis-right-w"] = `${rightPanelWidth}px`;
    return style as CSSProperties;
  }, [leftPanelWidth, rightPanelWidth]);

  return (
    <div
      className="gis-workspace"
      data-expanded={expanded}
      data-left-open={leftPanelOpen}
      data-right-open={rightPanelOpen}
      data-resizing={resizingSide ?? undefined}
      style={workspaceStyle}
    >
      <a href="#gis-main" className="gis-skip">
        Đến không gian bản đồ
      </a>
      <h1 className="sr-only">Bản đồ thị trường Việt Nam</h1>

      <header className="gis-header">
        <div className="gis-header-left">
          <WorkspaceBrand size={28} />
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
        data-left-tab={leftTab}
        data-right-open={rightPanelOpen}
        data-resizing={resizingSide ?? undefined}
        id="gis-main"
        tabIndex={-1}
      >
        <div ref={leftDockRef} className="gis-left-dock" id="gis-left-dock">
          <div className="gis-dock-header">
            <WorkspaceBrand size={32} title="WebGIS — Thị trường Việt Nam" />
            <button
              type="button"
              className="gis-icon gis-neutral-button gis-panel-toggle gis-dock-collapse"
              title="Thu gọn bảng điều khiển (Phím tắt: [)"
              aria-label="Thu gọn bảng điều khiển"
              tabIndex={leftPanelOpen ? 0 : -1}
              aria-hidden={!leftPanelOpen}
              onClick={handleToggleLeftPanel}
            >
              <PanelLeftCloseIcon size={16} />
            </button>
          </div>

          <div className="gis-dock-body">
            <nav ref={navRailRef} className="gis-nav-rail" id="gis-nav-rail" aria-label="Nhóm công cụ và tài khoản">
              <div className="gis-nav-rail-tabs" role="group" aria-label="Nhóm công cụ khám phá bản đồ">
                {PRIMARY_LEFT_MODULES.map(renderRailButton)}

                {OVERFLOW_LEFT_MODULES.length > 0 && (
                  <div className="gis-rail-overflow-wrap" ref={railOverflowRef}>
                    <button
                      type="button"
                      className="gis-rail-item"
                      title="Công cụ mở rộng khác"
                      aria-label="Công cụ mở rộng khác"
                      aria-expanded={railOverflowOpen}
                      aria-pressed={
                        railOverflowOpen ||
                        (leftPanelOpen && OVERFLOW_LEFT_MODULES.some((m) => m.id === leftTab))
                      }
                      onClick={() => setRailOverflowOpen((prev) => !prev)}
                    >
                      <DotsIcon size={20} />
                      <span className="gis-rail-label">Khác</span>
                    </button>

                    {railOverflowOpen && (
                      <div className="gis-rail-overflow-popover" role="group" aria-label="Công cụ mở rộng">
                        {OVERFLOW_LEFT_MODULES.map((mod) => {
                          const Icon = mod.icon;
                          return (
                            <button
                              key={mod.id}
                              type="button"
                              className="gis-rail-overflow-item"
                              aria-pressed={leftPanelOpen && leftTab === mod.id}
                              onClick={() => {
                                setRailOverflowOpen(false);
                                handleSelectRailTab(mod.id);
                              }}
                            >
                              <Icon size={16} />
                              <span>{mod.label}</span>
                            </button>
                          );
                        })}
                      </div>
                    )}
                  </div>
                )}
              </div>

              <div className="gis-nav-rail-bottom">
                {BOTTOM_LEFT_MODULES.map(renderRailButton)}

                <div className="gis-nav-rail-footer">
                  {userId ? <AccountMenu userEmail={userEmail} authAction={authAction} placement="rail" /> : authAction}
                </div>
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
                {!activeLeftTabMeta.customHeader && (
                  <div className="gis-section-heading gis-card-heading">
                    <activeLeftTabMeta.icon size={16} />
                    <h2 id="left-panel-heading">{activeLeftTabMeta.label}</h2>

                    <div className="gis-panel-header-tools">
                      {data.authenticated && activeLinkedSlug && (
                        <div
                          className="gis-header-layer-toggle"
                          data-visible={activeLinkedVisible}
                          title={
                            activeLinkedVisible
                              ? `Đang hiển thị lớp ${activeLeftTabMeta.label.toLowerCase()} trên bản đồ`
                              : `Hiện lớp ${activeLeftTabMeta.label.toLowerCase()} trên bản đồ`
                          }
                          onClick={handleToggleActiveLinkedLayer}
                        >
                          <span className="gis-header-layer-label" aria-hidden="true">
                            {activeLinkedVisible ? "Hiện lớp" : "Ẩn lớp"}
                          </span>
                          <button
                            type="button"
                            role="switch"
                            className="gis-switch"
                            aria-checked={activeLinkedVisible}
                            aria-label={`Hiển thị lớp ${activeLeftTabMeta.label} trên bản đồ`}
                            onClick={(event) => {
                              event.stopPropagation();
                              handleToggleActiveLinkedLayer();
                            }}
                          >
                            <span aria-hidden="true" />
                          </button>
                        </div>
                      )}

                      <button
                        type="button"
                        className="gis-icon gis-neutral-button gis-panel-toggle gis-left-width-toggle"
                        aria-pressed={isLeftWide}
                        title={isLeftWide ? "Thu hẹp bảng điều khiển" : "Mở rộng bảng điều khiển theo chiều ngang"}
                        aria-label={isLeftWide ? "Thu hẹp bảng điều khiển" : "Mở rộng bảng điều khiển theo chiều ngang"}
                        onClick={handleToggleAiWide}
                      >
                        {isLeftWide ? <ShrinkWidthIcon size={15} /> : <ExpandWidthIcon size={15} />}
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
                  </div>
                )}

                <div className="gis-sidebar-scroll">
                  {leftTab === "admin" ? (
                    <AdminUnitPanel {...sharedPanelProps} />
                  ) : leftTab === "poi" ? (
                    <PoiPanel {...sharedPanelProps} />
                  ) : leftTab === "h3" ? (
                    <H3Panel {...sharedPanelProps} />
                  ) : leftTab === "buffer" ? (
                    <BufferPanel
                      {...sharedPanelProps}
                      onStartMobilePick={() => {
                        if (isMobileViewport()) setMobilePanel("map");
                      }}
                    />
                  ) : leftTab === "custom-layers" ? (
                    <CustomLayersPanel {...sharedPanelProps} />
                  ) : null}
                  <div className="gis-ai-tab-host" hidden={leftTab !== "ai"}>
                    <AiPanel
                      key={userId ?? "guest"}
                      {...sharedPanelProps}
                      isActiveTab={leftTab === "ai"}
                      isWide={isLeftWide}
                      onToggleWide={handleToggleAiWide}
                      onMobileClose={() => setMobilePanel("map")}
                      onStreamingChange={setAiStreaming}
                    />
                  </div>
                </div>
              </section>
            </aside>
          </div>

          {leftPanelOpen && (
            <div
              role="separator"
              aria-orientation="vertical"
              aria-controls="gis-sidebar"
              aria-label="Kéo để chỉnh chiều rộng bảng điều khiển trái"
              aria-valuemin={LEFT_PANEL_MIN_WIDTH}
              aria-valuemax={LEFT_PANEL_MAX_WIDTH}
              aria-valuenow={leftPanelWidth ?? undefined}
              tabIndex={0}
              className="gis-resize-handle"
              data-side="left"
              title="Kéo để chỉnh chiều rộng · Nhấp đúp để đặt lại hoặc mở rộng"
              onPointerDown={(event) => handlePanelResizeStart("left", event)}
              onPointerMove={handlePanelResizeMove}
              onPointerUp={handlePanelResizeEnd}
              onPointerCancel={handlePanelResizeEnd}
              onLostPointerCapture={handlePanelResizeEnd}
              onDoubleClick={() => handleTogglePanelWidth("left")}
              onKeyDown={(event) => handlePanelResizeKeyDown("left", event)}
            />
          )}
        </div>

        {!leftPanelOpen && (
          <button
            type="button"
            className="gis-icon gis-map-glass gis-edge-reopen gis-panel-toggle"
            data-side="left"
            title="Mở bảng điều khiển (Phím tắt: [)"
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
            title="Mở bảng phân tích (Phím tắt: ])"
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
          bufferPickMode={bufferPickMode}
          isBufferPanelActive={leftPanelOpen && leftTab === "buffer"}
          onPickBufferPoint={handlePickBufferPoint}
          onCancelBufferPick={() => setBufferPickMode(false)}
          onOpenBufferPanel={() => handleNavigateTab("buffer")}
          onClearBuffer={() => {
            setBufferPickMode(false);
            setBufferZone(null);
          }}
          selection={selection}
          focusCommand={focusCommand}
          scopedProvince={data.scopedProvince}
          provinceScopeId={data.provinceScopeId}
          provinceScopeActive={data.provinceScopeActive}
          onSelect={handleSelectFeature}
          onExitProvinceScope={handleExitProvinceScope}
          onClearScope={handleClearAdminScope}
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
                    Trước 07/2025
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

        <aside ref={rightPanelRef} className="gis-right" id="gis-inspector" aria-label="Tổng quan và chi tiết phân tích">
          {rightPanelOpen && (
            <div
              role="separator"
              aria-orientation="vertical"
              aria-controls="gis-inspector"
              aria-label="Kéo để chỉnh chiều rộng bảng phân tích phải"
              aria-valuemin={RIGHT_PANEL_MIN_WIDTH}
              aria-valuemax={RIGHT_PANEL_MAX_WIDTH}
              aria-valuenow={rightPanelWidth ?? undefined}
              tabIndex={0}
              className="gis-resize-handle"
              data-side="right"
              title="Kéo để chỉnh chiều rộng · Nhấp đúp để đặt lại hoặc mở rộng"
              onPointerDown={(event) => handlePanelResizeStart("right", event)}
              onPointerMove={handlePanelResizeMove}
              onPointerUp={handlePanelResizeEnd}
              onPointerCancel={handlePanelResizeEnd}
              onLostPointerCapture={handlePanelResizeEnd}
              onDoubleClick={() => handleTogglePanelWidth("right")}
              onKeyDown={(event) => handlePanelResizeKeyDown("right", event)}
            />
          )}

          <div className="gis-right-dock-header">
            <div className="gis-right-dock-title">
              <ChartBarIcon size={15} />
              <span>Phân tích thị trường</span>
            </div>

            <div className="gis-right-dock-actions">
              <button
                type="button"
                className="gis-icon gis-neutral-button gis-panel-toggle gis-right-width-toggle"
                aria-pressed={isRightWide}
                title={isRightWide ? "Thu hẹp bảng phân tích" : "Mở rộng bảng phân tích theo chiều ngang"}
                aria-label={isRightWide ? "Thu hẹp bảng phân tích" : "Mở rộng bảng phân tích theo chiều ngang"}
                onClick={handleToggleRightWide}
              >
                {isRightWide ? <ExpandWidthIcon size={16} /> : <ShrinkWidthIcon size={16} />}
              </button>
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
          </div>

          {/* Sticky View Switcher Row for Right Dock (Fixed tab positions to prevent layout shift) */}
          <div className="gis-right-bar">
            <div className="gis-right-tabs" role="tablist" aria-label="Chế độ xem phân tích">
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
                      configured={configured}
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
                            Không có hiệu lực vào ngày <strong>{formatViDate(referenceDate)}</strong>.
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

                  {selectedAdminUnit && !detailAlreadyShowsDemographics && (
                    <section
                      ref={demographicsCardRef}
                      className="gis-right-section"
                      aria-labelledby="demographics-card-heading"
                    >
                      <div className="gis-section-heading gis-card-heading">
                        <DemographicsIcon size={16} />
                        <h2 id="demographics-card-heading">Dân số &amp; Thu nhập</h2>
                        {!selectionShowsSameAdmin && <span className="gis-badge">{selectedAdminUnit.name}</span>}
                        {userId && (
                          <button
                            type="button"
                            className="gis-inline-ai-chip"
                            title={`Phân tích xu hướng nhân khẩu học tại ${selectedAdminUnit.name} bằng WebGIS AI`}
                            onClick={() => {
                              setAiPendingPrompt(
                                `Phân tích xu hướng dân số, số hộ, thu nhập bình quân qua các năm và đánh giá tiềm năng thị trường tại ${selectedAdminUnit.name}`,
                              );
                              handleNavigateTab("ai");
                            }}
                          >
                            <WebgisAiIcon size={13} />
                            <span>Hỏi AI</span>
                          </button>
                        )}
                      </div>
                      <DemographicsPanel
                        userId={userId}
                        configured={configured}
                        selectedAdminUnit={selectedAdminUnit}
                        hideAiCta
                      />
                    </section>
                  )}
                </>
              )}

              {/* Mode 2: Overview View */}
              {effectiveRightView === "overview" && (
                <>
                  <section className="gis-right-section" aria-labelledby="analysis-heading">
                    <h2 id="analysis-heading" className="sr-only" tabIndex={-1} ref={overviewHeading}>
                      Tổng quan thị trường
                    </h2>
                    <AnalyticsPanel
                      userId={userId}
                      configured={configured}
                      selectedAdminUnit={selectedAdminUnit}
                      onOpenAdminDetail={openAdminHistory}
                      onNavigateTab={handleNavigateTab}
                    />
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
                  <h2 id="objects-heading" className="sr-only" tabIndex={-1} ref={overviewHeading}>
                    Đối tượng trong khung nhìn
                  </h2>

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
