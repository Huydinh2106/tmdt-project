"use client";

import { useEffect, useRef } from "react";
import { getAdminUnitDetail } from "@/features/admin-units/repository";
import { useFilterStore } from "@/stores/filter-store";
import { useMapStore } from "@/stores/map-store";
import type { MapLaunchParams } from "./launch-params";
import {
  adminFocusMaxZoom,
  HISTORICAL_PRESET_DATE,
  type SelectedAdminUnit,
} from "./types/workspace-contracts";

export function useMapLaunchParams(
  launchParams: MapLaunchParams | null | undefined,
  options: {
    userId: string | null;
    configured: boolean;
    onSelectAdminUnit: (unit: SelectedAdminUnit | null) => void;
  },
) {
  const { userId, configured, onSelectAdminUnit } = options;
  const launchKey = launchParams ? JSON.stringify(launchParams) : null;
  const appliedSyncKeyRef = useRef<string | null>(null);
  const loadedUnitRef = useRef<string | null>(null);

  useEffect(() => {
    if (!launchParams || !launchKey || appliedSyncKeyRef.current === launchKey) return;
    appliedSyncKeyRef.current = launchKey;

    const store = useMapStore.getState();

    if (launchParams.date) {
      store.setReferenceDate(launchParams.date);
    }

    if (launchParams.preset === "hanoi-fnb") {
      if (userId) {
        store.setLayerSetting("dia-gioi", { visible: true });
        store.setLayerSetting("poi", { visible: true });
      }
      store.setLeftTab("poi");
      store.setLeftPanelOpen(true);
      store.focusPoint([105.845, 21.0285], 12.6);
    } else if (launchParams.preset === "admin-lineage") {
      if (userId) {
        store.setLayerSetting("dia-gioi", { visible: true });
      }
      store.setReferenceDate(HISTORICAL_PRESET_DATE);
      store.setLeftTab("admin");
      store.setLeftPanelOpen(true);
    } else if (launchParams.preset === "h3-hotspot") {
      if (userId) {
        store.setLayerSetting("dia-gioi", { visible: true });
        store.setLayerSetting("h3", { visible: true });
      }
      store.setLeftTab("h3");
      store.setLeftPanelOpen(true);
      store.focusPoint([105.835, 21.028], 10.6);
    } else if (launchParams.preset === "buffer-site") {
      if (userId) {
        store.setLayerSetting("dia-gioi", { visible: true });
        store.setLayerSetting("poi", { visible: true });
      }
      store.setLeftTab("buffer");
      store.setLeftPanelOpen(true);
      store.focusPoint([105.845, 21.0285], 13.2);
    }

    if (launchParams.tab) {
      store.setLeftTab(launchParams.tab);
      store.setLeftPanelOpen(true);
    }

    if (launchParams.layer && userId) {
      store.setLayerSetting(launchParams.layer, { visible: true });
    }

    if (launchParams.poiCategory) {
      useFilterStore.getState().setPoiFilter({ category: launchParams.poiCategory });
      if (userId) {
        store.setLayerSetting("dia-gioi", { visible: true });
        store.setLayerSetting("poi", { visible: true });
      }
      if (!launchParams.tab) {
        store.setLeftTab("poi");
        store.setLeftPanelOpen(true);
      }
      if (
        !launchParams.preset &&
        !launchParams.unit &&
        launchParams.lat === undefined &&
        launchParams.lng === undefined
      ) {
        store.focusPoint([105.845, 21.0285], 12.6);
      }
    }

    if (launchParams.lat !== undefined && launchParams.lng !== undefined) {
      store.focusPoint([launchParams.lng, launchParams.lat], launchParams.zoom ?? 12);
    }

    if (userId) {
      if (launchParams.chat) {
        store.setLeftTab("ai");
        store.setLeftPanelOpen(true);
        store.setRequestedAiConversationId(launchParams.chat);
      }

      if (launchParams.prompt) {
        store.setLeftTab("ai");
        store.setLeftPanelOpen(true);
        if (!launchParams.chat) {
          store.setRequestedAiConversationId("__new__");
        }
        store.setAiPendingPrompt(launchParams.prompt);
      }
    }

    if (typeof window !== "undefined") {
      window.history.replaceState(null, "", "/map");
    }
  }, [launchKey, launchParams, userId]);

  useEffect(() => {
    const unitId = launchParams?.unit;
    if (!unitId || !userId || !configured) return;
    if (loadedUnitRef.current === unitId) return;

    const controller = new AbortController();
    void getAdminUnitDetail(unitId, controller.signal)
      .then((detail) => {
        if (controller.signal.aborted || !detail) return;
        loadedUnitRef.current = unitId;
        const store = useMapStore.getState();
        store.setLayerSetting("dia-gioi", { visible: true });
        store.setProvinceDrilldownActive(true);
        onSelectAdminUnit(detail);
        if (detail.bounds) {
          store.focusBounds(detail.bounds, { maxZoom: adminFocusMaxZoom(detail.level) });
        }
      })
      .catch(() => {
        // Ignore aborted or unavailable unit details during launch
      });

    return () => {
      controller.abort();
    };
  }, [configured, launchParams?.unit, onSelectAdminUnit, userId]);
}
