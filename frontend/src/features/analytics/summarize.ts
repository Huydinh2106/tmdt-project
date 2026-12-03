import type { FeatureCollection } from "geojson";
import type { LayerDefinition } from "@/features/layers/catalog";
import { property } from "@/features/layers/geojson";

export type LayerResult = { layer: LayerDefinition; data: FeatureCollection };

function increment(counts: Map<string, number>, key: string, amount = 1) {
  counts.set(key, (counts.get(key) ?? 0) + amount);
}

function topCounts(counts: Map<string, number>, limit: number) {
  return Array.from(counts, ([name, count]) => ({ name, count }))
    .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name, "vi")).slice(0, limit);
}

export function summarizeLayers(results: LayerResult[]) {
  let adminUnits = 0;
  let pois = 0;
  let population: number | null = null;
  let cells = 0;
  const categories = new Map<string, number>();
  const regions = new Map<string, number>();
  const layerCounts = new Map<string, number>();

  for (const { layer, data } of results) {
    const count = data.features.length;
    if (count > 0) increment(layerCounts, layer.name, count);
    if (layer.kind === "admin") adminUnits += count;
    if (layer.kind === "h3") cells += count;
    if (layer.kind === "poi") {
      pois += count;
      for (const feature of data.features) {
        increment(categories, property(feature, "category") || "Chưa phân nhóm");
        const region = property(feature, "region");
        if (region) increment(regions, region);
      }
    }
    if (layer.kind === "demographics") {
      for (const feature of data.features) {
        const value: unknown = feature.properties?.population;
        if (typeof value === "number" && Number.isFinite(value)) population = (population ?? 0) + value;
      }
    }
  }

  const poiCategories = topCounts(categories, categories.size > 6 ? 5 : 6);
  const otherCount = pois - poiCategories.reduce((sum, entry) => sum + entry.count, 0);
  if (otherCount > 0) poiCategories.push({ name: "Các nhóm còn lại", count: otherCount });

  return {
    adminUnits, pois, population, cells, poiCategories,
    distribution: regions.size ? topCounts(regions, 5) : topCounts(layerCounts, 5),
    distributionTitle: regions.size ? "Điểm quan tâm theo khu vực" : "Đối tượng theo lớp",
  };
}

export type AnalyticsSummary = ReturnType<typeof summarizeLayers>;
