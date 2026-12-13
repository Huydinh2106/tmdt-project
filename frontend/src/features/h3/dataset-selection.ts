import type { H3FilterState } from "@/stores/filter-store";
import { H3_DEFAULT_RESOLUTION, pickClosestH3Resolution, type H3DatasetOption } from "./types";

export function resolveH3Dataset(options: H3DatasetOption[], preferred: H3FilterState) {
  const periods = [...new Set(options.map((item) => item.periodStart))].sort().reverse();
  const period = preferred.periodStart && periods.includes(preferred.periodStart) ? preferred.periodStart : periods[0];
  const inPeriod = options.filter((item) => item.periodStart === period);
  const resolutions = [...new Set(inPeriod.map((item) => item.resolution))].sort((a, b) => a - b);
  const targetResolution = preferred.resolution !== null ? preferred.resolution : H3_DEFAULT_RESOLUTION;
  const resolution = pickClosestH3Resolution(resolutions, targetResolution);
  const datasets = inPeriod
    .filter((item) => item.resolution === resolution)
    .sort((a, b) => {
      const v2Cmp = Number(b.source === "webgis_h3_v2") - Number(a.source === "webgis_h3_v2");
      return v2Cmp !== 0 ? v2Cmp : a.source.localeCompare(b.source, "vi");
    });
  const selected = datasets.find((item) => item.source === preferred.source) ?? datasets[0];
  return { periods, resolutions, sources: datasets.map((item) => item.source), selected };
}
