import { useResearch } from "@/features/market-research/store";
import { getAdminUnitDetail } from "@/features/admin-units/repository";
import {
  choroplethForH3Metric,
  H3_FOCUS_ZOOM,
  H3_MIN_ZOOM,
  recommendedH3ResolutionForZoom,
} from "@/features/h3/types";
import type { LngLatBoundsTuple } from "@/features/map/types/map-provider";
import { adminFocusMaxZoom, type SelectedAdminUnit } from "@/features/map/types/workspace-contracts";
import { useFilterStore } from "@/stores/filter-store";
import { useMapStore } from "@/stores/map-store";
import { parseMapAiActions, type MapAiAction } from "./types";

function bufferBounds(lng: number, lat: number, radiusMeters: number): LngLatBoundsTuple {
  const latDelta = radiusMeters / 111_320;
  const lngDelta = radiusMeters / (111_320 * Math.max(0.15, Math.cos((lat * Math.PI) / 180)));
  return [lng - lngDelta, lat - latDelta, lng + lngDelta, lat + latDelta];
}

export async function executeMapAiActions(
  actions: MapAiAction[],
  handlers: {
    onSelectAdminUnit: (unit: SelectedAdminUnit | null) => void;
  },
): Promise<number> {
  if (!actions.length) return 0;

  const mapStore = useMapStore.getState();
  const filterStore = useFilterStore.getState();
  let appliedCount = 0;
  const sites = parseMapAiActions(actions.filter((a) => a.type === "markSite"))
    .flatMap((a) => (a.type === "markSite" ? [[a.lng, a.lat] as [number, number]] : []));
  if (sites.length) {
    useResearch.setState({ aiSites: sites, focusedAiSite: null });
    const x = sites.map((p) => p[0]),
      y = sites.map((p) => p[1]);
    mapStore.focusBounds(
      [Math.min(...x) - 0.003, Math.min(...y) - 0.003, Math.max(...x) + 0.003, Math.max(...y) + 0.003],
      { maxZoom: 14 },
    );
    appliedCount += sites.length;
  }

  const hasExplicitFocus = actions.some((action) => action.type === "flyToBounds" || action.type === "flyToPoint");
  let pendingUnitId: string | null = null;
  let pendingBufferBounds: LngLatBoundsTuple | null = null;

  for (const action of actions) {
    switch (action.type) {
      case "setReferenceDate":
        mapStore.setReferenceDate(action.date);
        appliedCount += 1;
        break;
      case "toggleLayer":
        mapStore.setLayerSetting(action.slug, { visible: action.visible });
        appliedCount += 1;
        break;
      case "setTransportFilter":
        mapStore.setTransportCategory(action.category);
        mapStore.setLayerSetting("diem-giao-thong", { visible: true });
        appliedCount += 1;
        break;
      case "setPoiFilter":
        filterStore.setPoiFilter({
          sector: action.sector ?? "",
          category: action.category ?? "",
          query: action.query ?? "",
          scope: action.scope ?? "auto",
        });
        if (action.displayMode) {
          mapStore.setPoiDisplayMode(action.displayMode);
        }
        mapStore.setLayerSetting("poi", { visible: true });
        appliedCount += 1;
        break;
      case "setDemographicsFilter":
        filterStore.setDemographicsFilter({
          ...(action.periodStart !== undefined ? { periodStart: action.periodStart } : {}),
          ...(action.metric !== undefined ? { metric: action.metric } : {}),
          ...(action.source !== undefined ? { source: action.source } : {}),
        });
        mapStore.setLayerSetting("dan-so", { visible: true });
        appliedCount += 1;
        break;
      case "setH3Filter": {
        const currentH3 = useFilterStore.getState().h3;
        const nextResolution =
          action.resolution !== undefined
            ? action.resolution
            : (currentH3.resolution ?? recommendedH3ResolutionForZoom(mapStore.viewport?.zoom));
        const nextPeriod = action.periodStart ?? currentH3.periodStart;
        const nextMetric = action.metric ?? currentH3.metric;
        filterStore.setH3Filter({
          resolution: nextResolution,
          ...(action.periodStart ? { periodStart: action.periodStart } : {}),
          ...(action.metric ? { metric: action.metric } : {}),
        });
        mapStore.setLayerChoropleth(
          "h3",
          choroplethForH3Metric(nextMetric, nextResolution, { periodStart: nextPeriod }),
        );
        mapStore.setLayerSetting("h3", { visible: true });
        if (!hasExplicitFocus && mapStore.viewport && mapStore.viewport.zoom < H3_MIN_ZOOM) {
          mapStore.focusPoint(mapStore.viewport.center, H3_FOCUS_ZOOM);
        }
        appliedCount += 1;
        break;
      }
      case "drawBuffer": {
        const outerRadius =
          action.radiiMeters && action.radiiMeters.length >= 2
            ? Math.max(action.radiusMeters, ...action.radiiMeters)
            : action.radiusMeters;
        mapStore.setBufferZone({
          lng: action.lng,
          lat: action.lat,
          radiusMeters: outerRadius,
          ...(action.radiiMeters && action.radiiMeters.length >= 2 ? { radiiMeters: action.radiiMeters } : {}),
          label: action.label,
        });
        pendingBufferBounds = bufferBounds(action.lng, action.lat, outerRadius * 1.15);
        appliedCount += 1;
        break;
      }
      case "clearBuffer":
        mapStore.setBufferZone(null);
        appliedCount += 1;
        break;
      case "selectAdminUnit":
        pendingUnitId = action.unitId;
        appliedCount += 1;
        break;
      case "flyToBounds":
        mapStore.focusBounds(action.bounds, { maxZoom: action.maxZoom });
        appliedCount += 1;
        break;
      case "flyToPoint":
        mapStore.focusPoint([action.lng, action.lat], action.zoom ?? 13.5);
        appliedCount += 1;
        break;
    }
  }

  if (pendingUnitId) {
    try {
      const controller = new AbortController();
      const detail = await getAdminUnitDetail(pendingUnitId, controller.signal);
      if (detail) {
        mapStore.setLayerSetting("dia-gioi", { visible: true });
        mapStore.setProvinceDrilldownActive(true);
        handlers.onSelectAdminUnit(detail);
        if (!hasExplicitFocus && detail.bounds) {
          mapStore.focusBounds(detail.bounds, { maxZoom: adminFocusMaxZoom(detail.level) });
        }
      }
    } catch {
      // Keep other actions already applied cleanly.
    }
  } else if (!hasExplicitFocus && pendingBufferBounds) {
    mapStore.focusBounds(pendingBufferBounds, { maxZoom: 14 });
  }

  return appliedCount;
}
