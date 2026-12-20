"use client";

import { useCallback, useMemo, useSyncExternalStore } from "react";
import { create } from "zustand";
import type { AdminLevel } from "@/features/map/types/workspace-contracts";
import type { LngLatBoundsTuple } from "@/features/map/types/map-provider";
import { isHanoiUnit } from "./hanoi";
import type { AdminChoroplethMode, AdminExplorerView, AdminSearchItem } from "./types";

export const MAX_COMPARE_UNITS = 4;

type AdminExplorerState = {
  view: AdminExplorerView;
  previousView: "browse" | "rank";
  choroplethMode: AdminChoroplethMode;
  drilledProvince: AdminSearchItem | null;
  compareUnits: AdminSearchItem[];
  setView: (view: AdminExplorerView) => void;
  openCompareView: () => void;
  setChoroplethMode: (mode: AdminChoroplethMode) => void;
  setDrilledProvince: (province: AdminSearchItem | null) => void;
  toggleCompareUnit: (unit: AdminSearchItem) => "added" | "removed" | "limit";
  removeCompareUnit: (unitId: string) => void;
  clearCompareUnits: () => void;
  resetAdminExplorerState: () => void;
};

export const useAdminExplorerStore = create<AdminExplorerState>((set, get) => ({
  view: "browse",
  previousView: "browse",
  choroplethMode: "none",
  drilledProvince: null,
  compareUnits: [],
  setView: (view) =>
    set((state) => ({
      view,
      previousView: view === "compare" ? state.previousView : view,
    })),
  openCompareView: () =>
    set((state) => ({
      view: state.compareUnits.length >= 2 ? "compare" : state.view,
    })),
  setChoroplethMode: (choroplethMode) => set({ choroplethMode }),
  setDrilledProvince: (drilledProvince) => set({ drilledProvince }),
  toggleCompareUnit: (unit) => {
    const current = get().compareUnits;
    const exists = current.some((item) => item.id === unit.id);
    if (exists) {
      const next = current.filter((item) => item.id !== unit.id);
      set((state) => ({
        compareUnits: next,
        view: state.view === "compare" && next.length === 0 ? state.previousView : state.view,
      }));
      return "removed";
    }
    if (current.length >= MAX_COMPARE_UNITS) {
      return "limit";
    }
    set({ compareUnits: [...current, unit] });
    return "added";
  },
  removeCompareUnit: (unitId) =>
    set((state) => {
      const next = state.compareUnits.filter((item) => item.id !== unitId);
      return {
        compareUnits: next,
        view: state.view === "compare" && next.length === 0 ? state.previousView : state.view,
      };
    }),
  clearCompareUnits: () =>
    set((state) => ({
      compareUnits: [],
      view: state.view === "compare" ? state.previousView : state.view,
    })),
  resetAdminExplorerState: () =>
    set({
      view: "browse",
      previousView: "browse",
      choroplethMode: "none",
      drilledProvince: null,
      compareUnits: [],
    }),
}));

const PINNED_STORAGE_PREFIX = "webgis:pinned-admin-units:";
const EMPTY_PINNED: AdminSearchItem[] = [];
const pinnedListeners = new Set<() => void>();
const pinnedSnapshotCache = new Map<string, { raw: string | null; parsed: AdminSearchItem[] }>();

function notifyPinnedListeners() {
  for (const listener of pinnedListeners) listener();
}

function subscribePinned(listener: () => void) {
  pinnedListeners.add(listener);
  if (typeof window !== "undefined") {
    const onStorage = (event: StorageEvent) => {
      if (!event.key || event.key.startsWith(PINNED_STORAGE_PREFIX)) {
        listener();
      }
    };
    window.addEventListener("storage", onStorage);
    return () => {
      pinnedListeners.delete(listener);
      window.removeEventListener("storage", onStorage);
    };
  }
  return () => {
    pinnedListeners.delete(listener);
  };
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value && typeof value === "object" && !Array.isArray(value));
}

function parseStoredItem(raw: unknown): AdminSearchItem | null {
  if (!isRecord(raw)) return null;
  const id = typeof raw.id === "string" ? raw.id : null;
  const code = typeof raw.code === "string" ? raw.code : null;
  const name = typeof raw.name === "string" ? raw.name : null;
  const level: AdminLevel | null =
    raw.level === "province" || raw.level === "district" || raw.level === "commune" ? raw.level : null;
  if (!id || !code || !name || !level) return null;

  const bounds: LngLatBoundsTuple | null =
    Array.isArray(raw.bounds) &&
    raw.bounds.length === 4 &&
    raw.bounds.every((n) => typeof n === "number" && Number.isFinite(n))
      ? (raw.bounds as LngLatBoundsTuple)
      : null;

  return {
    id,
    code,
    name,
    level,
    validFrom: typeof raw.validFrom === "string" ? raw.validFrom : null,
    validTo: typeof raw.validTo === "string" ? raw.validTo : null,
    parentId: typeof raw.parentId === "string" ? raw.parentId : null,
    parentName: typeof raw.parentName === "string" ? raw.parentName : null,
    regionName: typeof raw.regionName === "string" ? raw.regionName : null,
    source: typeof raw.source === "string" ? raw.source : null,
    bounds,
  };
}

function readPinnedSnapshot(userId: string | null): AdminSearchItem[] {
  if (!userId || typeof window === "undefined") return EMPTY_PINNED;
  const key = `${PINNED_STORAGE_PREFIX}${userId}`;
  let raw: string | null = null;
  try {
    raw = window.localStorage.getItem(key);
  } catch {
    return EMPTY_PINNED;
  }
  const cached = pinnedSnapshotCache.get(key);
  if (cached && cached.raw === raw) return cached.parsed;

  if (!raw) {
    pinnedSnapshotCache.set(key, { raw: null, parsed: EMPTY_PINNED });
    return EMPTY_PINNED;
  }

  try {
    const json: unknown = JSON.parse(raw);
    const parsed = Array.isArray(json)
      ? json.map(parseStoredItem).filter((item): item is AdminSearchItem => item !== null)
      : EMPTY_PINNED;
    pinnedSnapshotCache.set(key, { raw, parsed });
    return parsed;
  } catch {
    pinnedSnapshotCache.set(key, { raw, parsed: EMPTY_PINNED });
    return EMPTY_PINNED;
  }
}

export function usePinnedAdminUnits(userId: string | null) {
  const getSnapshot = useCallback(() => readPinnedSnapshot(userId), [userId]);
  const getServerSnapshot = useCallback(() => EMPTY_PINNED, []);
  const allPinned = useSyncExternalStore(subscribePinned, getSnapshot, getServerSnapshot);
  const pinnedUnits = useMemo(() => allPinned.filter(isHanoiUnit), [allPinned]);

  const togglePinnedUnit = useCallback(
    (unit: AdminSearchItem) => {
      if (!userId || typeof window === "undefined") return;
      const key = `${PINNED_STORAGE_PREFIX}${userId}`;
      const current = readPinnedSnapshot(userId);
      const exists = current.some((item) => item.id === unit.id);
      const next = exists ? current.filter((item) => item.id !== unit.id) : [unit, ...current].slice(0, 40);
      try {
        const serialized = JSON.stringify(next);
        window.localStorage.setItem(key, serialized);
        pinnedSnapshotCache.set(key, { raw: serialized, parsed: next });
        notifyPinnedListeners();
      } catch {
        // Ignore storage quota errors cleanly
      }
    },
    [userId],
  );

  return { pinnedUnits, togglePinnedUnit };
}
