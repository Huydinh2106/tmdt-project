"use client";

import { useCallback, useSyncExternalStore } from "react";

const DIRECT_MAP_STORAGE_PREFIX = "webgis:prefer-direct-map:";
const listeners = new Set<() => void>();

function notifyListeners() {
  for (const listener of listeners) listener();
}

function subscribeDirectMap(listener: () => void) {
  listeners.add(listener);
  if (typeof window !== "undefined") {
    const onStorage = (event: StorageEvent) => {
      if (!event.key || event.key.startsWith(DIRECT_MAP_STORAGE_PREFIX)) {
        listener();
      }
    };
    window.addEventListener("storage", onStorage);
    return () => {
      listeners.delete(listener);
      window.removeEventListener("storage", onStorage);
    };
  }
  return () => {
    listeners.delete(listener);
  };
}

function readDirectMapPreference(userId: string | null): boolean {
  if (!userId || typeof window === "undefined") return false;
  try {
    return window.localStorage.getItem(`${DIRECT_MAP_STORAGE_PREFIX}${userId}`) === "1";
  } catch {
    return false;
  }
}

export function useDirectMapPreference(userId: string | null) {
  const getSnapshot = useCallback(() => readDirectMapPreference(userId), [userId]);
  const getServerSnapshot = useCallback(() => false, []);
  const preferDirectMap = useSyncExternalStore(subscribeDirectMap, getSnapshot, getServerSnapshot);

  const setPreferDirectMap = useCallback(
    (next: boolean) => {
      if (!userId || typeof window === "undefined") return;
      const key = `${DIRECT_MAP_STORAGE_PREFIX}${userId}`;
      try {
        if (next) {
          window.localStorage.setItem(key, "1");
        } else {
          window.localStorage.removeItem(key);
        }
        notifyListeners();
      } catch {
        // Ignore storage quota / private browsing errors cleanly
      }
    },
    [userId],
  );

  return { preferDirectMap, setPreferDirectMap };
}
