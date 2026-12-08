"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { adminFocusMaxZoom, type SelectedAdminUnit } from "@/features/map/types/workspace-contracts";
import { useMapStore } from "@/stores/map-store";
import { getAdminUnitDetail, sameBounds } from "./repository";
import type { AdminSearchItem } from "./types";

export function usePickAdminUnit(onSelectAdminUnit: (unit: SelectedAdminUnit) => void) {
  const [pickingId, setPickingId] = useState<string | null>(null);
  const [pickError, setPickError] = useState<string | null>(null);
  const pickAbortRef = useRef<AbortController | null>(null);

  const setLayerSetting = useMapStore((state) => state.setLayerSetting);
  const setProvinceDrilldownActive = useMapStore((state) => state.setProvinceDrilldownActive);
  const focusBounds = useMapStore((state) => state.focusBounds);

  useEffect(() => {
    return () => {
      pickAbortRef.current?.abort();
    };
  }, []);

  const pickUnit = useCallback(
    async (item: AdminSearchItem, onPicked?: () => void) => {
      pickAbortRef.current?.abort();
      const controller = new AbortController();
      pickAbortRef.current = controller;

      setPickError(null);
      setPickingId(item.id);
      setLayerSetting("dia-gioi", { visible: true });
      setProvinceDrilldownActive(true);
      onSelectAdminUnit({ ...item, geometry: null });
      if (item.bounds) {
        focusBounds(item.bounds, { maxZoom: adminFocusMaxZoom(item.level) });
      }
      onPicked?.();

      try {
        const detail = await getAdminUnitDetail(item.id, controller.signal);
        if (controller.signal.aborted || useMapStore.getState().selectedAdminUnit?.id !== item.id) return;
        if (detail) {
          onSelectAdminUnit(detail);
          if (detail.bounds && !sameBounds(item.bounds, detail.bounds)) {
            focusBounds(detail.bounds, { maxZoom: adminFocusMaxZoom(detail.level) });
          }
        }
      } catch {
        if (!controller.signal.aborted) {
          setPickError("Đã chọn địa bàn nhưng chưa tải được ranh giới chi tiết.");
        }
      } finally {
        if (pickAbortRef.current === controller) {
          pickAbortRef.current = null;
          setPickingId(null);
        }
      }
    },
    [focusBounds, onSelectAdminUnit, setLayerSetting, setProvinceDrilldownActive],
  );

  const clearPickError = useCallback(() => setPickError(null), []);

  return { pickingId, pickError, clearPickError, pickUnit };
}
