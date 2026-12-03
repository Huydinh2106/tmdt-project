"use client";

import { useQueries, useQuery, type UseQueryResult } from "@tanstack/react-query";
import type { FeatureCollection } from "geojson";
import { useMemo } from "react";
import { useShallow } from "zustand/react/shallow";
import { defaultCatalog, layerColors, type LayerDefinition } from "@/features/layers/catalog";
import type { LayerStatus } from "@/features/layers/layer-panel";
import { getLayerGeoJson, listLayers, type LayerQueryOptions } from "@/features/layers/repository";
import { useFilterStore } from "@/stores/filter-store";
import { defaultLayerSetting, useMapStore } from "@/stores/map-store";
import type { MapOverlay, MapViewport } from "./types/map-provider";

const noLayers: LayerDefinition[] = [];
const H3_MIN_ZOOM = 8;

function roundCoord(value: number) {
  return Math.round(value * 10_000) / 10_000;
}

function roundViewport(viewport: MapViewport | null): MapViewport | null {
  if (!viewport) return null;
  return {
    west: roundCoord(viewport.west),
    south: roundCoord(viewport.south),
    east: roundCoord(viewport.east),
    north: roundCoord(viewport.north),
    zoom: Math.round(viewport.zoom * 100) / 100,
    center: [roundCoord(viewport.center[0]), roundCoord(viewport.center[1])],
  };
}

function combine(queries: UseQueryResult<FeatureCollection>[]) {
  return {
    data: queries.map((query) => query.data),
    pending: queries.some((query) => query.isPending),
    error: queries.some((query) => query.isError),
    errors: queries.map((query) => query.isError),
    refetchers: queries.map((query) => () => {
      void query.refetch();
    }),
    retry: () => {
      for (const query of queries) if (query.isError) void query.refetch();
    },
  };
}

export function useWorkspaceData(userId: string | null, configured: boolean) {
  const authenticated = Boolean(userId && configured);
  const rawViewport = useMapStore((state) => state.viewport);
  const viewport = useMemo(() => roundViewport(rawViewport), [rawViewport]);
  const settings = useMapStore((state) => state.layerSettings);
  const ordering = useMapStore((state) => state.layerOrder);
  const choropleths = useMapStore((state) => state.layerChoropleths);
  const referenceDate = useMapStore((state) => state.referenceDate);
  const adminLevelFilter = useMapStore((state) => state.adminLevelFilter);
  const selectedAdminUnit = useMapStore((state) => state.selectedAdminUnit);

  const poiFilter = useFilterStore((state) => state.poi);
  const demographicsFilter = useFilterStore((state) => state.demographics);
  const h3Filter = useFilterStore((state) => state.h3);

  const catalog = useQuery({
    queryKey: ["layers", userId],
    queryFn: ({ signal }) => listLayers(signal),
    enabled: authenticated,
  });

  const available = authenticated ? catalog.data ?? noLayers : defaultCatalog;
  const layers = useMemo(() => {
    const position = new Map(ordering.map((slug, index) => [slug, index]));
    return [...available].sort((a, b) => (position.get(a.slug) ?? Infinity) - (position.get(b.slug) ?? Infinity));
  }, [available, ordering]);

  const activeLayers = useMapStore(
    useShallow((state) =>
      available.filter(({ slug }) => {
        const setting = state.layerSettings[slug] ?? defaultLayerSetting(slug);
        return setting.visible && setting.opacity > 0;
      }),
    ),
  );

  const queriedLayers = useMemo(
    () =>
      activeLayers.filter(({ kind }) => {
        if (kind === "h3" && (!viewport || viewport.zoom < H3_MIN_ZOOM)) return false;
        return true;
      }),
    [activeLayers, viewport],
  );

  function optionsForLayer(layer: LayerDefinition): LayerQueryOptions {
    if (layer.kind === "admin") {
      return { asOfDate: referenceDate, adminLevel: adminLevelFilter };
    }
    if (layer.kind === "demographics") {
      return {
        asOfDate: referenceDate,
        adminLevel: adminLevelFilter,
        filters: {
          periodStart: demographicsFilter.periodStart,
          source: demographicsFilter.source,
        },
      };
    }
    if (layer.kind === "poi") {
      const useAdminScope =
        poiFilter.scope === "admin" || (poiFilter.scope === "auto" && Boolean(selectedAdminUnit));
      return {
        filters: {
          category: poiFilter.category || undefined,
          query: poiFilter.query.trim() || undefined,
          adminUnitId: useAdminScope ? selectedAdminUnit?.id : undefined,
        },
      };
    }
    if (layer.kind === "h3") {
      return {
        filters: {
          periodStart: h3Filter.periodStart,
          resolution: h3Filter.resolution,
          source: h3Filter.source,
          metric: h3Filter.metric || undefined,
        },
      };
    }
    return {};
  }

  const queries = useQueries({
    queries:
      authenticated && viewport
        ? queriedLayers.map((layer) => {
            const options = optionsForLayer(layer);
            return {
              queryKey: ["layer-geojson", userId, layer.slug, viewport, options],
              queryFn: ({ signal }: { signal: AbortSignal }) => getLayerGeoJson(layer.slug, viewport, options, signal),
            };
          })
        : [],
    combine,
  });

  const layerMetrics = useMemo(() => {
    const statuses = new Map<string, LayerStatus>();
    const results = new Map<string, FeatureCollection>();
    let anyLimited = false;

    const queriedIndex = new Map(queriedLayers.map((layer, index) => [layer.slug, index]));

    for (const layer of layers) {
      if (!configured) {
        statuses.set(layer.slug, { state: "unconfigured" });
        continue;
      }
      if (!userId) {
        statuses.set(layer.slug, { state: "guest" });
        continue;
      }

      const setting = settings[layer.slug] ?? defaultLayerSetting(layer.slug);
      if (!setting.visible || setting.opacity <= 0) {
        statuses.set(layer.slug, { state: "hidden" });
        continue;
      }

      if (layer.kind === "h3" && (!viewport || viewport.zoom < H3_MIN_ZOOM)) {
        statuses.set(layer.slug, { state: "zoom-required", minZoom: H3_MIN_ZOOM });
        continue;
      }

      const idx = queriedIndex.get(layer.slug);
      if (idx === undefined) {
        statuses.set(layer.slug, { state: "pending" });
        continue;
      }

      const collection = queries.data[idx];
      if (!collection) {
        statuses.set(
          layer.slug,
          queries.errors[idx] ? { state: "error", retry: queries.refetchers[idx] } : { state: "pending" },
        );
        continue;
      }

      const limited = collection.features.length >= 250;
      if (limited) anyLimited = true;
      statuses.set(layer.slug, { state: "ready", count: collection.features.length, limited });
      results.set(layer.slug, collection);
    }

    return { statuses, results, limited: anyLimited };
  }, [configured, layers, queriedLayers, queries.data, queries.errors, queries.refetchers, settings, userId, viewport]);

  const overlays = useMemo(() => {
    const next: MapOverlay[] = [];
    for (const layer of [...layers].reverse()) {
      const { slug, kind } = layer;
      const setting = settings[slug] ?? defaultLayerSetting(slug);
      const entry = layerMetrics.results.get(slug);
      if (setting.visible && setting.opacity > 0 && entry?.features.length) {
        next.push({
          id: slug,
          kind,
          data: entry,
          color: layerColors[kind],
          opacity: setting.opacity,
          choropleth: choropleths[slug],
        });
      }
    }
    return next;
  }, [choropleths, layerMetrics.results, layers, settings]);

  const h3Visible = activeLayers.some(({ kind }) => kind === "h3");
  const h3ZoomHint = authenticated && h3Visible && Boolean(viewport && viewport.zoom < H3_MIN_ZOOM);

  const adminVisible = activeLayers.some(({ kind }) => kind === "admin");
  const adminLevelHint =
    authenticated && adminVisible && viewport
      ? adminLevelFilter === "province"
        ? "Địa giới: Cấp Tỉnh/TP"
        : adminLevelFilter === "commune"
          ? "Địa giới: Cấp Phường/Xã"
          : adminLevelFilter === "district"
            ? "Địa giới: Cấp Quận/Huyện (lịch sử)"
            : viewport.zoom >= 8
              ? "Địa giới: Cấp Phường/Xã (tự động)"
              : "Địa giới: Cấp Tỉnh/TP (tự động)"
      : null;

  const h3Layer = layers.find(({ kind }) => kind === "h3");
  const activeChoropleth = h3Layer ? choropleths[h3Layer.slug] ?? null : null;

  return {
    authenticated,
    layers,
    overlays,
    statuses: layerMetrics.statuses,
    limited: layerMetrics.limited,
    h3ZoomHint,
    adminLevelHint,
    activeChoropleth,
    catalogPending: authenticated && catalog.isPending,
    catalogError: authenticated && catalog.isError,
    retryCatalog: () => {
      void catalog.refetch();
    },
    retryLayers: queries.retry,
  };
}
