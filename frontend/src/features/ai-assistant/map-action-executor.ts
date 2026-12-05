import { getAdminUnitDetail } from "@/features/admin-units/repository";
import type { LngLatBoundsTuple } from "@/features/map/types/map-provider";
import { adminFocusMaxZoom, type SelectedAdminUnit } from "@/features/map/types/workspace-contracts";
import { useFilterStore } from "@/stores/filter-store";
import { useMapStore } from "@/stores/map-store";
import type { MapAiAction } from "./types";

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

  const hasExplicitFocus = actions.some(
    (action) => action.type === "flyToBounds" || action.type === "flyToPoint",
  );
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
      case "setPoiFilter":
        filterStore.setPoiFilter({
          category: action.category ?? "",
          query: action.query ?? "",
          scope: action.scope ?? "auto",
        });
        mapStore.setLayerSetting("poi", { visible: true });
        appliedCount += 1;
        break;
      case "drawBuffer":
        mapStore.setBufferZone({
          lng: action.lng,
          lat: action.lat,
          radiusMeters: action.radiusMeters,
          label: action.label,
        });
        pendingBufferBounds = bufferBounds(action.lng, action.lat, action.radiusMeters);
        appliedCount += 1;
        break;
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
