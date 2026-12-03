"use client";

import { useQueries, useQuery, type UseQueryResult } from "@tanstack/react-query";
import type { FeatureCollection } from "geojson";
import { useMemo } from "react";
import { useShallow } from "zustand/react/shallow";
import { summarizeLayers } from "@/features/analytics/summarize";
import { defaultCatalog, layerColors, type LayerDefinition } from "@/features/layers/catalog";
import { createDemoLayers } from "@/features/layers/demo-layers";
import { filterFeatures, inViewport, property } from "@/features/layers/geojson";
import type { LayerStatus } from "@/features/layers/layer-panel";
import { getLayerGeoJson, getRegionalBasemap, listLayers } from "@/features/layers/repository";
import { useFilterStore } from "@/stores/filter-store";
import { defaultLayerSetting, useMapStore } from "@/stores/map-store";
import type { MapOverlay } from "./types/map-provider";

const demoCatalog = defaultCatalog.map((layer) => layer.kind === "h3" ? { ...layer, name: "Lưới phân tích",
  description: "Ô lục giác và điểm thị trường minh họa." } : layer);
const noLayers: LayerDefinition[] = [];

function combine(queries: UseQueryResult<FeatureCollection>[]) {
  return {
    data: queries.map((query) => query.data),
    pending: queries.some((query) => query.isPending),
    error: queries.some((query) => query.isError),
    errors: queries.map((query) => query.isError),
    retry: () => { for (const query of queries) if (query.isError) void query.refetch(); },
  };
}

export function useWorkspaceData(userId: string | null) {
  const demo = !userId;
  const viewport = useMapStore((state) => state.viewport);
  const settings = useMapStore((state) => state.layerSettings);
  const ordering = useMapStore((state) => state.layerOrder);
  const filters = useFilterStore((state) => state.filters);
  const catalog = useQuery({ queryKey: ["layers", userId], queryFn: ({ signal }) => listLayers(signal), enabled: !demo });
  const basemap = useQuery({ queryKey: ["regional-basemap"], queryFn: ({ signal }) => getRegionalBasemap(signal), enabled: demo, staleTime: Infinity });
  const available = demo ? demoCatalog : catalog.data ?? noLayers;
  const layers = useMemo(() => {
    const position = new Map(ordering.map((slug, index) => [slug, index]));
    return [...available].sort((a, b) => (position.get(a.slug) ?? Infinity) - (position.get(b.slug) ?? Infinity));
  }, [available, ordering]);
  const queriedLayers = useMapStore(useShallow((state) => available.filter(({ kind, slug }) =>
    kind !== "custom" || (state.layerSettings[slug] ?? defaultLayerSetting(slug)).visible)));

  const queries = useQueries({
    queries: !demo && viewport ? queriedLayers.map(({ slug }) => ({
      queryKey: ["layer-geojson", userId, slug, viewport],
      queryFn: ({ signal }: { signal: AbortSignal }) => getLayerGeoJson(slug, viewport, signal),
    })) : [],
    combine,
  });

  const demoData = useMemo(() => demo ? createDemoLayers(basemap.data) : undefined, [basemap.data, demo]);
  const demoInView = useMemo(() => demoData && Object.fromEntries(Object.entries(demoData).map(([slug, data]) => [
    slug, viewport ? { ...data, features: data.features.filter((feature) => inViewport(feature, viewport)) } : data,
  ])), [demoData, viewport]);

  const data = useMemo(() => {
    const statuses = new Map<string, LayerStatus>();
    const regions = new Set<string>();
    const categories = new Set<string>();
    const results = [];
    let limited = false;

    for (const [index, layer] of queriedLayers.entries()) {
      const raw = demoInView ? demoInView[layer.slug] : queries.data[index];
      if (demoData && !basemap.data && (layer.kind === "admin" || layer.kind === "demographics")) {
        statuses.set(layer.slug, { state: basemap.isError ? "error" : "pending" });
        continue;
      }
      if (!raw) {
        statuses.set(layer.slug, { state: queries.errors[index] ? "error" : "pending" });
        continue;
      }
      for (const feature of (demoData?.[layer.slug] ?? raw).features) {
        const region = property(feature, "region");
        const category = layer.kind === "poi" ? property(feature, "category") : "";
        if (region) regions.add(region);
        if (category) categories.add(category);
      }
      const filtered = filterFeatures(raw, layer.kind, filters);
      statuses.set(layer.slug, { state: "ready", count: filtered.features.length });
      results.push({ layer, data: filtered });
      if (!demo && raw.features.length >= 250) limited = true;
    }
    const collator = new Intl.Collator("vi");
    return {
      statuses, regions: Array.from(regions).sort(collator.compare), categories: Array.from(categories).sort(collator.compare),
      results, summary: summarizeLayers(results), limited,
    };
  }, [basemap.data, basemap.isError, demo, demoData, demoInView, filters, queriedLayers, queries.data, queries.errors]);

  const overlays = useMemo(() => {
    const entries = new Map(data.results.map(({ layer, data }) => [layer.slug, data]));
    const next: MapOverlay[] = [];
    for (const layer of [...layers].reverse()) {
      const { slug, kind } = layer;
      const setting = settings[slug] ?? defaultLayerSetting(slug);
      const entry = entries.get(slug);
      if (setting.visible && entry?.features.length) {
        next.push({ id: slug, kind, data: entry, color: layerColors[kind], opacity: setting.opacity });
      }
    }
    return next;
  }, [data.results, layers, settings]);

  return {
    ...data, layers, overlays, demo,
    catalogPending: !demo && catalog.isPending,
    catalogError: !demo && catalog.isError,
    retryCatalog: () => { void catalog.refetch(); },
    pending: demo ? basemap.isPending : catalog.isPending || (!viewport && layers.length > 0) || queries.pending,
    error: demo ? basemap.isError : catalog.isError || queries.error,
    retry: () => { if (demo) void basemap.refetch(); else if (catalog.isError) void catalog.refetch(); else queries.retry(); },
  };
}
