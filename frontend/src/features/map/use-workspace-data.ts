"use client";

import { keepPreviousData, useQueries, useQuery, type UseQueryResult } from "@tanstack/react-query";
import type { FeatureCollection } from "geojson";
import { useMemo } from "react";
import { useShallow } from "zustand/react/shallow";
import { choroplethForH3Metric } from "@/features/h3/types";
import { defaultCatalog, layerColors, type LayerDefinition } from "@/features/layers/catalog";
import type { LayerStatus } from "@/features/layers/layer-panel";
import { getLayerGeoJson, listLayers, type LayerQueryOptions } from "@/features/layers/repository";
import { useFilterStore } from "@/stores/filter-store";
import { defaultLayerSetting, useMapStore } from "@/stores/map-store";
import type { MapOverlay, MapViewport } from "./types/map-provider";

const noLayers: LayerDefinition[] = [];
const EMPTY_COLLECTION: FeatureCollection = { type: "FeatureCollection", features: [] };
const H3_MIN_ZOOM = 8;
const ADMIN_LAYER_LIMIT = 1500;
const DEFAULT_LAYER_LIMIT = 250;

const VIETNAM_PROVINCE_VIEWPORT: MapViewport = {
  west: 101.0,
  south: 6.5,
  east: 118.5,
  north: 24.5,
  zoom: 5,
  center: [109.5, 15.5],
};

function snapCoord(value: number, step: number) {
  return Math.round(value / step) * step;
}

function stabilizeViewport(viewport: MapViewport | null): MapViewport | null {
  if (!viewport) return null;
  // Slightly buffer & snap viewport so minor pans reuse cache and avoid flickering refetches.
  // Keep buffer tighter at commune/H3 zoom (>= 8) to avoid pulling excessive off-screen features.
  const lonSpan = Math.max(viewport.east - viewport.west, 0.01);
  const latSpan = Math.max(viewport.north - viewport.south, 0.01);
  const bufferRatio = viewport.zoom >= 8 ? 0.06 : 0.15;
  const padLon = lonSpan * bufferRatio;
  const padLat = latSpan * bufferRatio;
  const step = viewport.zoom >= 11 ? 0.005 : viewport.zoom >= 8 ? 0.02 : 0.1;
  return {
    west: Math.max(-180, Number(snapCoord(viewport.west - padLon, step).toFixed(4))),
    south: Math.max(-90, Number(snapCoord(viewport.south - padLat, step).toFixed(4))),
    east: Math.min(180, Number(snapCoord(viewport.east + padLon, step).toFixed(4))),
    north: Math.min(90, Number(snapCoord(viewport.north + padLat, step).toFixed(4))),
    zoom: Math.floor(viewport.zoom * 2) / 2,
    center: [Number(viewport.center[0].toFixed(3)), Number(viewport.center[1].toFixed(3))],
  };
}

function hashTint(input: string): number {
  let hash = 0;
  for (let i = 0; i < input.length; i += 1) {
    hash = (hash * 31 + input.charCodeAt(i)) >>> 0;
  }
  return hash % 8;
}

function decorateAdminCollection(collection: FeatureCollection): FeatureCollection {
  return {
    type: "FeatureCollection",
    features: collection.features.map((feature, index) => {
      const code = typeof feature.properties?.code === "string" ? feature.properties.code : String(feature.id ?? index);
      return {
        ...feature,
        properties: {
          ...feature.properties,
          _tint: hashTint(code),
        },
      };
    }),
  };
}

function combine(queries: UseQueryResult<FeatureCollection>[]) {
  return {
    data: queries.map((query) => query.data),
    pending: queries.some((query) => query.isPending),
    fetching: queries.map((query) => query.isFetching),
    placeholder: queries.map((query) => query.isPlaceholderData),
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
  const viewport = useMemo(() => stabilizeViewport(rawViewport), [rawViewport]);
  const settings = useMapStore((state) => state.layerSettings);
  const ordering = useMapStore((state) => state.layerOrder);
  const choropleths = useMapStore((state) => state.layerChoropleths);
  const referenceDate = useMapStore((state) => state.referenceDate);
  const adminLevelFilter = useMapStore((state) => state.adminLevelFilter);
  const selectedAdminUnit = useMapStore((state) => state.selectedAdminUnit);
  const provinceDrilldownActive = useMapStore((state) => state.provinceDrilldownActive);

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
        if (kind === "h3" && (!rawViewport || rawViewport.zoom < H3_MIN_ZOOM)) return false;
        return true;
      }),
    [activeLayers, rawViewport],
  );

  const scopedProvinceId =
    provinceDrilldownActive && adminLevelFilter !== "province" && adminLevelFilter !== "district"
      ? selectedAdminUnit?.level === "province"
        ? selectedAdminUnit.id
        : selectedAdminUnit?.level === "commune"
          ? selectedAdminUnit.parentId
          : null
      : null;

  function optionsForLayer(layer: LayerDefinition): LayerQueryOptions {
    if (layer.kind === "admin") {
      return {
        asOfDate: referenceDate,
        adminLevel: adminLevelFilter,
        filters: scopedProvinceId ? { parentId: scopedProvinceId } : undefined,
      };
    }
    if (layer.kind === "demographics") {
      return {
        asOfDate: referenceDate,
        adminLevel: adminLevelFilter,
        filters: {
          periodStart: demographicsFilter.periodStart,
          source: demographicsFilter.source,
          parentId: scopedProvinceId ?? undefined,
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

  function queryViewportForLayer(layer: LayerDefinition, currentViewport: MapViewport): MapViewport {
    // Only 34/63 provinces exist nationwide, and any single province has at most ~170 communes:
    // fetch them once at full-Vietnam bounds so panning/zooming never flickers or refetches unnecessarily.
    if (
      layer.kind === "admin" &&
      (Boolean(scopedProvinceId) ||
        adminLevelFilter === "province" ||
        (adminLevelFilter === "auto" && (rawViewport?.zoom ?? 5) < 8))
    ) {
      return VIETNAM_PROVINCE_VIEWPORT;
    }
    return currentViewport;
  }

  const queries = useQueries({
    queries:
      authenticated && viewport
        ? queriedLayers.map((layer) => {
            const options = optionsForLayer(layer);
            const targetViewport = queryViewportForLayer(layer, viewport);
            const isFullProvinceFetch = targetViewport === VIETNAM_PROVINCE_VIEWPORT;
            return {
              queryKey: ["layer-geojson", userId, layer.slug, targetViewport, options],
              queryFn: async ({ signal }: { signal: AbortSignal }) => {
                const raw = await getLayerGeoJson(layer.slug, targetViewport, options, signal);
                return layer.kind === "admin" ? decorateAdminCollection(raw) : raw;
              },
              // Keep previous GeoJSON on screen while new viewport loads -> ZERO blue flash!
              placeholderData: keepPreviousData,
              staleTime: isFullProvinceFetch ? 5 * 60_000 : 60_000,
            };
          })
        : [],
    combine,
  });

  const layerMetrics = useMemo(() => {
    const statuses = new Map<string, LayerStatus>();
    const results = new Map<string, FeatureCollection>();
    const settledLayers = new Set<string>();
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

      if (layer.kind === "h3" && (!rawViewport || rawViewport.zoom < H3_MIN_ZOOM)) {
        statuses.set(layer.slug, { state: "zoom-required", minZoom: H3_MIN_ZOOM });
        continue;
      }

      const idx = queriedIndex.get(layer.slug);
      if (idx === undefined) {
        statuses.set(layer.slug, { state: "pending" });
        continue;
      }

      const collection = queries.data[idx];
      if (queries.errors[idx]) {
        statuses.set(layer.slug, { state: "error", retry: queries.refetchers[idx] });
        if (collection && !queries.placeholder[idx]) {
          results.set(layer.slug, collection);
        }
        continue;
      }

      if (!collection) {
        statuses.set(layer.slug, { state: "pending" });
        continue;
      }

      if (!queries.fetching[idx] && !queries.placeholder[idx]) {
        settledLayers.add(layer.slug);
      }

      const layerLimit =
        layer.kind === "admin" || layer.kind === "demographics" ? ADMIN_LAYER_LIMIT : DEFAULT_LAYER_LIMIT;
      const limited = collection.features.length >= layerLimit;
      if (limited) anyLimited = true;
      statuses.set(layer.slug, { state: "ready", count: collection.features.length, limited });
      results.set(layer.slug, collection);
    }

    return { statuses, results, settledLayers, limited: anyLimited };
  }, [
    configured,
    layers,
    queriedLayers,
    queries.data,
    queries.errors,
    queries.fetching,
    queries.placeholder,
    queries.refetchers,
    rawViewport,
    settings,
    userId,
  ]);

  const defaultH3Choropleth = useMemo(() => choroplethForH3Metric(h3Filter.metric), [h3Filter.metric]);

  const overlays = useMemo(() => {
    const next: MapOverlay[] = [];
    for (const layer of [...layers].reverse()) {
      const { slug, kind } = layer;
      const setting = settings[slug] ?? defaultLayerSetting(slug);
      if (!setting.visible || setting.opacity <= 0) continue;
      if (kind === "h3" && (!rawViewport || rawViewport.zoom < H3_MIN_ZOOM)) continue;
      const entry = layerMetrics.results.get(slug);
      // Keep the WebGL source alive with EMPTY_COLLECTION rather than tearing down layers between updates.
      if (!entry && !authenticated) continue;
      next.push({
        id: slug,
        kind,
        data: entry ?? EMPTY_COLLECTION,
        color: layerColors[kind],
        opacity: setting.opacity,
        choropleth: kind === "h3" ? (choropleths[slug] ?? defaultH3Choropleth) : choropleths[slug],
      });
    }
    return next;
  }, [authenticated, choropleths, defaultH3Choropleth, layerMetrics.results, layers, rawViewport, settings]);

  const visibleLegendLayers = useMemo(
    () =>
      layers
        .filter(({ slug }) => {
          const setting = settings[slug] ?? defaultLayerSetting(slug);
          return setting.visible && setting.opacity > 0;
        })
        .map(({ slug, name, kind }) => ({ slug, name, kind, color: layerColors[kind] })),
    [layers, settings],
  );

  const h3Visible = activeLayers.some(({ kind }) => kind === "h3");
  const h3ZoomHint = authenticated && h3Visible && Boolean(rawViewport && rawViewport.zoom < H3_MIN_ZOOM);

  const adminVisible = activeLayers.some(({ kind }) => kind === "admin");
  const adminLevelHint =
    authenticated && adminVisible && rawViewport
      ? adminLevelFilter === "province"
        ? "Cấp Tỉnh/TP"
        : adminLevelFilter === "commune"
          ? "Cấp Phường/Xã"
          : adminLevelFilter === "district"
            ? "Cấp Quận/Huyện"
            : rawViewport.zoom >= 8
              ? "Phường/Xã"
              : "Tỉnh/TP"
      : null;

  const adminLayer = layers.find(({ kind }) => kind === "admin");
  const adminCollection = adminLayer ? layerMetrics.results.get(adminLayer.slug) : undefined;
  const adminShowingCommunes =
    adminCollection && adminCollection.features.length > 0
      ? adminCollection.features.some((feature) => feature.properties?.level === "commune")
      : null;

  const demographicsVisible = activeLayers.some(({ kind }) => kind === "demographics");
  const demographicsLayer = layers.find(({ kind }) => kind === "demographics");
  const demographicsCollection = demographicsLayer ? layerMetrics.results.get(demographicsLayer.slug) : undefined;
  const demographicsShowingCommunes =
    demographicsCollection && demographicsCollection.features.length > 0
      ? demographicsCollection.features.some((feature) => feature.properties?.level === "commune")
      : null;

  const scopedProvinceName =
    selectedAdminUnit?.level === "province"
      ? selectedAdminUnit.name
      : selectedAdminUnit?.level === "commune"
        ? selectedAdminUnit.parentName
        : null;
  const scopedProvince =
    authenticated &&
    adminVisible &&
    scopedProvinceId &&
    scopedProvinceName &&
    adminCollection &&
    adminCollection.features.length > 0 &&
    adminShowingCommunes
      ? { name: scopedProvinceName, count: adminCollection.features.length }
      : null;

  const provinceScopeId = authenticated && adminLevelFilter === "auto" ? scopedProvinceId : null;
  const provinceScopeActive = Boolean(
    provinceScopeId &&
      ((adminVisible && adminShowingCommunes === true) ||
        (demographicsVisible && demographicsShowingCommunes === true)),
  );

  const h3Layer = layers.find(({ kind }) => kind === "h3");
  const activeChoropleth = h3Visible
    ? h3Layer
      ? (choropleths[h3Layer.slug] ?? defaultH3Choropleth)
      : defaultH3Choropleth
    : null;
  const anyLayerFetching = authenticated && queries.fetching.some(Boolean);

  return {
    authenticated,
    layers,
    overlays,
    visibleLegendLayers,
    statuses: layerMetrics.statuses,
    settledLayers: layerMetrics.settledLayers,
    limited: layerMetrics.limited,
    anyLayerFetching,
    h3ZoomHint,
    adminLevelHint,
    adminShowingCommunes,
    scopedProvince,
    provinceScopeId,
    provinceScopeActive,
    activeChoropleth,
    catalogPending: authenticated && catalog.isPending,
    catalogError: authenticated && catalog.isError,
    retryCatalog: () => {
      void catalog.refetch();
    },
    retryLayers: queries.retry,
  };
}
