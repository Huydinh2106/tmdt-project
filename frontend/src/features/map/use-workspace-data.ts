"use client";

import {
  keepPreviousData,
  useQueries,
  useQuery,
  useQueryClient,
  type QueryClient,
  type UseQueryResult,
} from "@tanstack/react-query";
import type { FeatureCollection } from "geojson";
import { useMemo } from "react";
import { useShallow } from "zustand/react/shallow";
import {
  choroplethScaleForAdminMetric,
  getDemographicsMetricsByUnits,
  getPoiCountsForProvinceCommunes,
  getPoiCountsForProvinces,
} from "@/features/admin-units/repository";
import { hanoiBounds, hanoiId, hanoiSince } from "@/features/admin-units/hanoi";
import { decorateWards, metrics, wardPeriod, wardScale, wardSource } from "@/features/demographics/map-metrics";
import { useAdminExplorerStore } from "@/features/admin-units/store";
import { choroplethForH3Metric, H3_MIN_ZOOM } from "@/features/h3/types";
import { defaultCatalog, enterpriseLayer, transportLayer, layerColorOf, type LayerDefinition } from "@/features/layers/catalog";
import { getTransportPoints } from "@/features/transport/repository";
import { getEnterpriseLocations } from "@/features/enterprises/repository";
import type { LayerStatus } from "@/features/layers/layer-panel";
import { getLayerGeoJson, listLayers, type LayerQueryOptions } from "@/features/layers/repository";
import { useFilterStore } from "@/stores/filter-store";
import { defaultLayerSetting, useMapStore } from "@/stores/map-store";
import type { MapOverlay, MapViewport } from "./types/map-provider";
import type { AdminLevel } from "./types/workspace-contracts";

const noLayers: LayerDefinition[] = [];
const EMPTY_COLLECTION: FeatureCollection = { type: "FeatureCollection", features: [] };
const ADMIN_LAYER_LIMIT = 1500;
const DEFAULT_LAYER_LIMIT = 2000;
const CUSTOM_LAYER_LIMIT = 250;
const LAYER_STALE_MS = 5 * 60_000;
const LAYER_GC_MS = 15 * 60_000;

const HANOI_VIEWPORT: MapViewport = {
  ...hanoiBounds,
  zoom: 9,
  center: [105.68, 20.975],
};

function snapFloor(value: number, step: number): number {
  return Math.floor(value / step) * step;
}

function snapCeil(value: number, step: number): number {
  return Math.ceil(value / step) * step;
}

function limitForLayerKind(kind: LayerDefinition["kind"]): number {
  if (kind === "admin" || kind === "demographics") return ADMIN_LAYER_LIMIT;
  if (kind === "custom") return CUSTOM_LAYER_LIMIT;
  return DEFAULT_LAYER_LIMIT;
}

function quantizeViewport(viewport: MapViewport, canonicalZoom: number): MapViewport {
  // Always expand & snap outward (floor for west/south, ceil for east/north) so the query bounds
  // strictly contain the visible screen and minor pans/zooms reuse the same cache entry.
  const lonSpan = Math.max(viewport.east - viewport.west, 0.008);
  const latSpan = Math.max(viewport.north - viewport.south, 0.008);
  const bufferRatio =
    viewport.zoom >= 13
      ? 0.28
      : viewport.zoom >= 10.5
        ? 0.18
        : viewport.zoom >= 8
          ? 0.1
          : 0.18;
  const padLon = lonSpan * bufferRatio;
  const padLat = latSpan * bufferRatio;
  const step =
    viewport.zoom >= 13
      ? 0.005
      : viewport.zoom >= 10.5
        ? 0.01
        : viewport.zoom >= 8
          ? 0.02
          : 0.1;

  const west = Math.max(-180, Number(snapFloor(viewport.west - padLon, step).toFixed(4)));
  const south = Math.max(-90, Number(snapFloor(viewport.south - padLat, step).toFixed(4)));
  const east = Math.min(180, Number(snapCeil(viewport.east + padLon, step).toFixed(4)));
  const north = Math.min(90, Number(snapCeil(viewport.north + padLat, step).toFixed(4)));

  return {
    west,
    south,
    east,
    north,
    zoom: canonicalZoom,
    center: [Number(((west + east) / 2).toFixed(4)), Number(((south + north) / 2).toFixed(4))],
  };
}

function viewportContains(outer: MapViewport, inner: MapViewport): boolean {
  return (
    outer.west <= inner.west &&
    outer.south <= inner.south &&
    outer.east >= inner.east &&
    outer.north >= inner.north
  );
}

function isMapViewport(value: unknown): value is MapViewport {
  if (typeof value !== "object" || value === null) return false;
  const candidate = value as Record<string, unknown>;
  return (
    typeof candidate.west === "number" &&
    typeof candidate.south === "number" &&
    typeof candidate.east === "number" &&
    typeof candidate.north === "number" &&
    typeof candidate.zoom === "number"
  );
}

function findCachedSupersetViewport(
  queryClient: QueryClient,
  userId: string,
  slug: string,
  options: LayerQueryOptions,
  currentViewport: MapViewport,
  canonicalZoom: number,
  layerLimit: number,
): MapViewport | null {
  const matches = queryClient.getQueryCache().findAll({
    queryKey: ["layer-geojson", userId, slug, options],
  });
  if (matches.length === 0) return null;

  const now = Date.now();
  let bestViewport: MapViewport | null = null;
  let bestArea = -1;
  let bestUpdatedAt = -1;

  for (const entry of matches) {
    if (entry.state.status !== "success" || entry.state.isInvalidated) continue;
    if (now - entry.state.dataUpdatedAt >= LAYER_STALE_MS) continue;

    const collection = entry.state.data as FeatureCollection | undefined;
    if (!collection || !Array.isArray(collection.features)) continue;
    if (collection.features.length >= layerLimit) continue;

    const cachedViewport = entry.queryKey[4];
    if (!isMapViewport(cachedViewport)) continue;
    if (cachedViewport.zoom < 8 !== canonicalZoom < 8) continue;
    if (!viewportContains(cachedViewport, currentViewport)) continue;

    const area = (cachedViewport.east - cachedViewport.west) * (cachedViewport.north - cachedViewport.south);
    if (area > bestArea || (area === bestArea && entry.state.dataUpdatedAt > bestUpdatedAt)) {
      bestViewport = cachedViewport;
      bestArea = area;
      bestUpdatedAt = entry.state.dataUpdatedAt;
    }
  }

  return bestViewport;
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
  const queryClient = useQueryClient();
  const rawViewport = useMapStore((state) => state.viewport);
  const autoAdminLevel = useMapStore((state) => state.autoAdminLevel);
  const autoH3Resolution = useMapStore((state) => state.autoH3Resolution);
  const h3ZoomActive = useMapStore((state) => state.h3ZoomActive);
  const settings = useMapStore((state) => state.layerSettings);
  const ordering = useMapStore((state) => state.layerOrder);
  const choropleths = useMapStore((state) => state.layerChoropleths);
  const referenceDate = useMapStore((state) => state.referenceDate);
  const adminLevelFilter = useMapStore((state) => state.adminLevelFilter);
  const selectedAdminUnit = useMapStore((state) => state.selectedAdminUnit);
  const provinceDrilldownActive = useMapStore((state) => state.provinceDrilldownActive);
  const poiDisplayMode = useMapStore((state) => state.poiDisplayMode);
  const adminChoroplethMode = useAdminExplorerStore((state) => state.choroplethMode);
  const effectiveAdminLevel: AdminLevel = adminLevelFilter === "auto" ? autoAdminLevel : adminLevelFilter;

  const transportCategory = useMapStore((state) => state.transportCategory);
  const poiFilter = useFilterStore((state) => state.poi);
  const demographicsFilter = useFilterStore((state) => state.demographics);
  const h3Filter = useFilterStore((state) => state.h3);

  const catalog = useQuery({
    queryKey: ["layers", userId],
    queryFn: ({ signal }) => listLayers(signal),
    enabled: authenticated,
    staleTime: LAYER_STALE_MS,
  });

  const available = useMemo(
    () => [transportLayer, enterpriseLayer, ...(authenticated ? catalog.data ?? noLayers : defaultCatalog)],
    [authenticated, catalog.data],
  );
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
        if (!authenticated && kind !== "enterprise") return false;
        if (kind === "h3" && (!rawViewport || !h3ZoomActive)) return false;
        return true;
      }),
    [activeLayers, authenticated, h3ZoomActive, rawViewport],
  );

  const scopedProvinceId =
    provinceDrilldownActive && adminLevelFilter !== "province" && adminLevelFilter !== "district"
      ? selectedAdminUnit?.level === "province"
        ? selectedAdminUnit.id
        : selectedAdminUnit?.level === "commune"
          ? selectedAdminUnit.parentId
          : null
      : null;

  // Scope both the boundaries and their population polygons before the RPC limits results.
  const showHanoiCommunes =
    referenceDate >= hanoiSince &&
    (effectiveAdminLevel === "commune" || (adminLevelFilter === "auto" && Boolean(scopedProvinceId)));
  const displayLevel = showHanoiCommunes ? "commune" : "province";

  const mapPeriod = wardPeriod(demographicsFilter.periodStart);
  const demographicColor = metrics[demographicsFilter.metric].colors[3];

  function optionsForLayer(layer: LayerDefinition): LayerQueryOptions {
    if (layer.kind === "admin") {
      return {
        asOfDate: referenceDate,
        adminLevel: displayLevel,
        filters: showHanoiCommunes ? { parentId: hanoiId } : undefined,
      };
    }
    if (layer.kind === "demographics") {
      return {
        asOfDate: hanoiSince,
        adminLevel: "commune",
        filters: {
          periodStart: mapPeriod,
          source: wardSource,
          parentId: hanoiId,
        },
      };
    }
    if (layer.kind === "poi") {
      const useAdminScope =
        poiFilter.scope === "admin" || (poiFilter.scope === "auto" && Boolean(selectedAdminUnit));
      return {
        filters: {
          sector: poiFilter.sector || undefined,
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
          resolution: h3Filter.resolution ?? autoH3Resolution,
          source: h3Filter.source,
          metric: h3Filter.metric || "poiCount",
        },
      };
    }
    return {};
  }

  function resolveTargetViewport(
    layer: LayerDefinition,
    currentRawViewport: MapViewport,
    options: LayerQueryOptions,
  ): MapViewport {
    // All 126 wards fit in one response. Panning must not change the administrative scope.
    if (layer.kind === "admin" || layer.kind === "demographics" || layer.kind === "enterprise" || layer.kind === "transport") return HANOI_VIEWPORT;

    const canonicalZoom = 10;
    if (userId) {
      const cachedSuperset = findCachedSupersetViewport(
        queryClient,
        userId,
        layer.slug,
        options,
        currentRawViewport,
        canonicalZoom,
        limitForLayerKind(layer.kind),
      );
      if (cachedSuperset) {
        return cachedSuperset;
      }
    }

    return quantizeViewport(currentRawViewport, canonicalZoom);
  }

  const queries = useQueries({
    queries:
      rawViewport
        ? queriedLayers.map((layer) => {
            const options = optionsForLayer(layer);
            const targetViewport = resolveTargetViewport(layer, rawViewport, options);
            return {
              queryKey: ["layer-geojson", userId, layer.slug, options, targetViewport],
              queryFn: async ({ signal }: { signal: AbortSignal }) => {
                if (layer.kind === "transport") return getTransportPoints(signal);
                if (layer.kind === "enterprise") return getEnterpriseLocations(authenticated, signal);
                const raw = await getLayerGeoJson(layer.slug, targetViewport, options, signal);
                if (layer.kind === "demographics") return decorateWards(raw);
                return layer.kind === "admin" ? decorateAdminCollection(raw) : raw;
              },
              // Keep previous GeoJSON on screen while new viewport loads -> ZERO blue flash!
              placeholderData: layer.kind === "demographics" ? undefined : keepPreviousData,
              staleTime: LAYER_STALE_MS,
              gcTime: LAYER_GC_MS,
            };
          })
        : [],
    combine,
  });

  // A pan changes the viewport for other layers. Keep the city-wide source stable
  // so the map does not rebuild thousands of clusters on every pan.
  const transportData = queries.data[queriedLayers.findIndex(({ kind }) => kind === "transport")];
  const transportView = useMemo(() => {
    if (!transportData) return null;
    const counts = new Map<string, number>();
    const features = transportData.features.filter(({ properties }) => {
      const category: unknown = properties?.category;
      if (typeof category !== "string") return false;
      counts.set(category, (counts.get(category) ?? 0) + 1);
      return !transportCategory || category === transportCategory;
    });
    return {
      data: transportCategory ? { type: "FeatureCollection" as const, features } : transportData,
      categories: [...counts].sort(([a], [b]) => a.localeCompare(b, "vi")),
    };
  }, [transportData, transportCategory]);

  const layerMetrics = useMemo(() => {
    const statuses = new Map<string, LayerStatus>();
    const results = new Map<string, FeatureCollection>();
    const settledLayers = new Set<string>();
    let anyLimited = false;

    const queriedIndex = new Map(queriedLayers.map((layer, index) => [layer.slug, index]));

    for (const layer of layers) {
      if (!configured && layer.kind !== "enterprise") {
        statuses.set(layer.slug, { state: "unconfigured" });
        continue;
      }
      if (!userId && layer.kind !== "enterprise") {
        statuses.set(layer.slug, { state: "guest" });
        continue;
      }

      const setting = settings[layer.slug] ?? defaultLayerSetting(layer.slug);
      if (!setting.visible || setting.opacity <= 0) {
        statuses.set(layer.slug, { state: "hidden" });
        continue;
      }

      if (layer.kind === "h3" && (!rawViewport || !h3ZoomActive)) {
        statuses.set(layer.slug, { state: "zoom-required", minZoom: H3_MIN_ZOOM });
        continue;
      }

      const idx = queriedIndex.get(layer.slug);
      if (idx === undefined) {
        statuses.set(layer.slug, { state: "pending" });
        continue;
      }

      const collection = layer.kind === "transport" ? transportView?.data : queries.data[idx];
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

      if (layer.kind === "transport") {
        statuses.set(layer.slug, {
          state: "ready", count: collection.features.length, limited: false,
          categories: transportView?.categories,
        });
        results.set(layer.slug, collection);
        continue;
      }

      const layerLimit = limitForLayerKind(layer.kind);
      const limited = layer.kind !== "enterprise" && collection.features.length >= layerLimit;
      if (limited) anyLimited = true;
      statuses.set(layer.slug, { state: "ready", count: collection.features.length, limited });
      results.set(layer.slug, collection);
    }

    return { statuses, results, settledLayers, limited: anyLimited };
  }, [
    configured,
    h3ZoomActive,
    layers,
    queriedLayers,
    queries.data,
    queries.errors,
    queries.fetching,
    queries.placeholder,
    queries.refetchers,
    transportView,
    rawViewport,
    settings,
    userId,
  ]);

  const effectiveH3Resolution = h3Filter.resolution ?? autoH3Resolution;
  const h3Layer = layers.find(({ kind }) => kind === "h3");
  const h3Collection = h3Layer ? layerMetrics.results.get(h3Layer.slug) : undefined;
  const resolvedH3Resolution =
    typeof h3Collection?.features[0]?.properties?.resolution === "number"
      ? h3Collection.features[0].properties.resolution
      : effectiveH3Resolution;
  const resolvedH3Period =
    typeof h3Collection?.features[0]?.properties?.periodStart === "string"
      ? h3Collection.features[0].properties.periodStart
      : h3Filter.periodStart;

  const defaultH3Choropleth = useMemo(
    () =>
      choroplethForH3Metric(h3Filter.metric, resolvedH3Resolution, {
        periodStart: resolvedH3Period,
      }),
    [h3Filter.metric, resolvedH3Period, resolvedH3Resolution],
  );

  const adminLayer = layers.find(({ kind }) => kind === "admin");
  const adminCollection = adminLayer ? layerMetrics.results.get(adminLayer.slug) : undefined;
  const adminShowingCommunes =
    adminCollection && adminCollection.features.length > 0
      ? adminCollection.features.some((feature) => feature.properties?.level === "commune")
      : null;

  const adminVisible = activeLayers.some(({ kind }) => kind === "admin");
  const adminChoroplethLevel: "province" | "commune" = adminShowingCommunes === true ? "commune" : "province";

  const adminFeatureIds = useMemo(() => {
    if (!adminCollection || adminChoroplethMode === "none") return [];
    const ids = new Set<string>();
    for (const feature of adminCollection.features) {
      const id =
        typeof feature.properties?.id === "string"
          ? feature.properties.id
          : typeof feature.id === "string"
            ? feature.id
            : null;
      if (id) ids.add(id);
    }
    return Array.from(ids).sort();
  }, [adminChoroplethMode, adminCollection]);

  const adminDemoChoroplethQuery = useQuery({
    queryKey: ["admin-browse-demographics", userId, adminFeatureIds],
    queryFn: ({ signal }) => getDemographicsMetricsByUnits(adminFeatureIds, signal),
    enabled:
      authenticated &&
      adminVisible &&
      (adminChoroplethMode === "population" || adminChoroplethMode === "income") &&
      adminFeatureIds.length > 0,
    staleTime: 5 * 60_000,
  });

  const adminProvincePoiQuery = useQuery({
    queryKey: ["admin-province-pois", userId, referenceDate],
    queryFn: ({ signal }) => getPoiCountsForProvinces(referenceDate, signal),
    enabled:
      authenticated &&
      adminVisible &&
      adminChoroplethMode === "pois" &&
      adminChoroplethLevel === "province",
    staleTime: 5 * 60_000,
  });

  const adminCommunePoiQuery = useQuery({
    queryKey: ["admin-drilled-province-pois", userId, hanoiId],
    queryFn: ({ signal }) => getPoiCountsForProvinceCommunes(hanoiId, signal),
    enabled:
      authenticated &&
      adminVisible &&
      adminChoroplethMode === "pois" &&
      adminChoroplethLevel === "commune" &&
      showHanoiCommunes,
    staleTime: 5 * 60_000,
  });

  const adminChoroplethScale = useMemo(
    () => choroplethScaleForAdminMetric(adminChoroplethMode, adminChoroplethLevel),
    [adminChoroplethLevel, adminChoroplethMode],
  );

  const enrichedAdminCollection = useMemo<FeatureCollection | undefined>(() => {
    if (!adminCollection || adminChoroplethMode === "none") return adminCollection;
    const demoMap = adminDemoChoroplethQuery.data ?? {};
    const provPoiMap = adminProvincePoiQuery.data ?? {};
    const communePoiData = adminCommunePoiQuery.data;

    return {
      type: "FeatureCollection",
      features: adminCollection.features.map((feature) => {
        const id =
          typeof feature.properties?.id === "string"
            ? feature.properties.id
            : typeof feature.id === "string"
              ? feature.id
              : null;
        if (!id) return feature;

        const demo = demoMap[id];
        let poiCount: number | null = null;
        if (adminChoroplethLevel === "province") {
          poiCount = typeof provPoiMap[id] === "number" ? provPoiMap[id] : null;
        } else if (communePoiData) {
          const wardCount = communePoiData.communePoiCounts[id];
          poiCount = typeof wardCount === "number" ? wardCount : communePoiData.exhaustive ? 0 : null;
        }

        return {
          ...feature,
          properties: {
            ...feature.properties,
            population: demo?.population ?? null,
            households: demo?.households ?? null,
            incomePerCapitaMonthlyVnd: demo?.incomePerCapitaMonthlyVnd ?? null,
            poiCount,
          },
        };
      }),
    };
  }, [
    adminChoroplethLevel,
    adminChoroplethMode,
    adminCollection,
    adminCommunePoiQuery.data,
    adminDemoChoroplethQuery.data,
    adminProvincePoiQuery.data,
  ]);

  const h3Visible = activeLayers.some(({ kind }) => kind === "h3");
  const h3ZoomHint = authenticated && h3Visible && Boolean(rawViewport && !h3ZoomActive);
  const h3Rendering = h3Visible && Boolean(rawViewport && h3ZoomActive);
  const demographicsVisible = activeLayers.some(({ kind }) => kind === "demographics");
  const suppressAdminTint = demographicsVisible || (h3Rendering && !adminChoroplethScale);
  const demographicsLayer = layers.find(({ kind }) => kind === "demographics");
  const demographicsCollection = demographicsLayer ? layerMetrics.results.get(demographicsLayer.slug) : undefined;
  const demographicScale = useMemo(
    () => wardScale(demographicsCollection ?? EMPTY_COLLECTION, demographicsFilter.metric, mapPeriod),
    [demographicsCollection, demographicsFilter.metric, mapPeriod],
  );

  const effectiveH3Scale =
    h3Filter.resolution !== null && h3Layer && choropleths[h3Layer.slug]
      ? choropleths[h3Layer.slug]!
      : defaultH3Choropleth;

  const overlays = useMemo(() => {
    const next: MapOverlay[] = [];
    for (const layer of [...layers].reverse()) {
      const { slug, kind } = layer;
      const setting = settings[slug] ?? defaultLayerSetting(slug);
      if (!setting.visible || setting.opacity <= 0) continue;
      if (kind === "h3" && (!rawViewport || !h3ZoomActive)) continue;
      const entry = kind === "admin" ? enrichedAdminCollection : layerMetrics.results.get(slug);
      // Keep the WebGL source alive with EMPTY_COLLECTION rather than tearing down layers between updates.
      if (!entry && !authenticated) continue;
      const status = layerMetrics.statuses.get(slug);
      const isLayerLimited = status?.state === "ready" ? status.limited : false;
      let choropleth = choropleths[slug];
      if (kind === "demographics") choropleth = demographicScale;
      if (kind === "h3") choropleth = effectiveH3Scale;
      if (kind === "admin") choropleth = suppressAdminTint ? undefined : adminChoroplethScale ?? choropleth;
      next.push({
        id: slug,
        kind,
        data: entry ?? EMPTY_COLLECTION,
        color: kind === "demographics" ? demographicColor : layerColorOf(layer),
        opacity: setting.opacity,
        outlineOnly: kind === "admin" ? suppressAdminTint : undefined,
        poiMode: kind === "poi" ? poiDisplayMode : undefined,
        limited: isLayerLimited,
        choropleth,
      });
    }
    return next;
  }, [
    adminChoroplethScale,
    authenticated,
    choropleths,
    demographicColor,
    demographicScale,
    effectiveH3Scale,
    enrichedAdminCollection,
    h3ZoomActive,
    layerMetrics.results,
    layerMetrics.statuses,
    layers,
    poiDisplayMode,
    rawViewport,
    settings,
    suppressAdminTint,
  ]);

  const visibleLegendLayers = useMemo(
    () =>
      layers
        .filter(({ slug }) => {
          const setting = settings[slug] ?? defaultLayerSetting(slug);
          return setting.visible && setting.opacity > 0;
        })
        .map((layer) => ({
          slug: layer.slug, name: layer.name, kind: layer.kind,
          color: layer.kind === "demographics" ? demographicColor : layerColorOf(layer),
        })),
    [demographicColor, layers, settings],
  );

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

  const activeChoropleth = h3Rendering
    ? effectiveH3Scale
    : adminVisible && !suppressAdminTint && adminChoroplethScale
      ? adminChoroplethScale
      : null;
  const anyLayerFetching = queries.fetching.some(Boolean);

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
