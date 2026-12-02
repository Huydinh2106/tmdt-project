"use client";

import { useQueries, useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { AnalyticsPanel } from "@/features/analytics/analytics-panel";
import { getWorkspaceSummary } from "@/features/analytics/repository";
import { defaultCatalog, layerColors } from "@/features/layers/catalog";
import { LayerPanel, type LayerState } from "@/features/layers/layer-panel";
import { getLayerGeoJson, listLayers } from "@/features/layers/repository";
import { useMapStore } from "@/stores/map-store";
import type { MapOverlay, MapViewport } from "../types/map-provider";
import { MapCanvas } from "./map-canvas";

export function MapWorkspace({ mapEnabled, userId, configured }: {
  mapEnabled: boolean;
  userId: string | null;
  configured: boolean;
}) {
  const [viewport, setViewport] = useState<MapViewport | null>(null);
  const visibility = useMapStore((state) => state.visibleLayers);
  const catalog = useQuery({
    queryKey: ["layers", userId],
    queryFn: ({ signal }) => listLayers(signal),
    enabled: Boolean(userId),
  });
  const summary = useQuery({
    queryKey: ["summary", userId],
    queryFn: ({ signal }) => getWorkspaceSummary(signal),
    enabled: Boolean(userId),
  });
  const layers = catalog.data ?? (userId ? [] : defaultCatalog);
  const ready = Boolean(userId && viewport);
  const active = userId && viewport ? layers.filter(({ slug }) => visibility[slug] ?? slug === "dia-gioi") : [];
  const layerQueries = useQueries({
    queries: viewport ? active.map(({ slug }) => ({
      queryKey: ["layer-geojson", userId, slug, viewport],
      queryFn: ({ signal }: { signal: AbortSignal }) => getLayerGeoJson(slug, viewport, signal),
    })) : [],
  });
  const overlays: MapOverlay[] = [];
  const states = new Map<string, LayerState>();

  active.forEach(({ slug, kind }, index) => {
    const query = layerQueries[index];
    if (query.isError) states.set(slug, "error");
    else if (query.isPending) states.set(slug, "loading");
    else if (!query.data.features.length) states.set(slug, "empty");
    else {
      states.set(slug, "visible");
      overlays.push({ id: slug, data: query.data, color: layerColors[kind] });
    }
  });

  const emptyMessage = userId ? "Chưa có điểm quan tâm trong dữ liệu."
    : configured ? "Đăng nhập để xem dữ liệu." : "Kết nối Supabase để xem dữ liệu.";

  return (
    <div className="grid items-stretch gap-3 lg:grid-cols-[13.5rem_minmax(0,1fr)_14rem] xl:grid-cols-[15rem_minmax(0,1fr)_16rem] 2xl:grid-cols-[17rem_minmax(0,1fr)_17rem]">
      <div className="order-2 lg:order-0 [&>aside]:h-full">
        <LayerPanel layers={layers} ready={ready} states={states}
          pending={Boolean(userId && catalog.isPending)} error={catalog.isError} retry={() => { void catalog.refetch(); }}
          canManage={Boolean(userId && !catalog.isError)} />
      </div>
      <MapCanvas mapEnabled={mapEnabled} overlays={overlays} onViewportChange={setViewport} />
      <div className="order-3 lg:order-0 [&>aside]:h-full">
        <AnalyticsPanel summary={summary.data} pending={Boolean(userId && summary.isPending)}
          error={summary.isError} retry={() => { void summary.refetch(); }} emptyMessage={emptyMessage} />
      </div>
    </div>
  );
}
