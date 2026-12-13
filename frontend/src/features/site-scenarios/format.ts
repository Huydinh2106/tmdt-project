import {
  formatBufferRadius,
  type BufferSurveyMode,
  type BufferZoneAnalysis,
  type MultiRingBufferAnalysis,
  type MultiRingMetricMode,
} from "@/features/buffer/types";
import { sameCenter } from "./compare";
import type { ScenarioDraft, ScenarioRingPreview, SiteScenario } from "./types";

export const intFmt = new Intl.NumberFormat("vi-VN");
export const dec1Fmt = new Intl.NumberFormat("vi-VN", { maximumFractionDigits: 1 });
const dec2Fmt = new Intl.NumberFormat("vi-VN", { maximumFractionDigits: 2 });
const dateFmt = new Intl.DateTimeFormat("vi-VN", { day: "2-digit", month: "2-digit" });

export function formatMoneyShort(value: number | null): string {
  if (value === null) return "—";
  if (value >= 1_000_000) return `${dec2Fmt.format(value / 1_000_000)} tr`;
  if (value >= 1_000) return `${intFmt.format(Math.round(value / 1_000))} nghìn`;
  return `${intFmt.format(value)} đ`;
}

export function formatCount(value: number | null): string {
  return value === null ? "—" : intFmt.format(Math.round(value));
}

export function formatSavedDate(iso: string): string {
  const date = new Date(iso);
  return Number.isNaN(date.getTime()) ? "" : dateFmt.format(date);
}

export function describeScenarioRings(mode: BufferSurveyMode, radii: number[]): string {
  return mode === "single"
    ? `Đơn vòng · ${formatBufferRadius(radii[0] ?? 0)}`
    : `Đa vành · ${radii.length} vành`;
}

export function ringRangeLabel(inner: number, outer: number, metricMode: MultiRingMetricMode): string {
  if (metricMode === "cumulative" || inner <= 0) return `0 – ${formatBufferRadius(outer)}`;
  return `${formatBufferRadius(inner)} – ${formatBufferRadius(outer)}`;
}

/** Outer-ring preview line for the saved list, e.g. "5 km: 72.227 dân · 97 POI". */
export function previewLine(scenario: SiteScenario): string | null {
  const outer = scenario.preview[scenario.preview.length - 1];
  if (!outer) return null;
  const pop = outer.population !== null ? `${intFmt.format(outer.population)} dân · ` : "";
  const prefix = scenario.mode === "multi" ? `${formatBufferRadius(outer.radiusMeters)}: ` : "";
  return `${prefix}${pop}${intFmt.format(outer.pois)} POI`;
}

export function suggestScenarioName(placeLabel: string | null, mode: BufferSurveyMode, radii: number[]): string {
  const place = (placeLabel ?? "Điểm khảo sát").replace(/^Điểm tại\s+/i, "");
  const rings = mode === "single" ? formatBufferRadius(radii[0] ?? 0) : `Đa vành ${radii.length}`;
  return `${place} · ${rings}`.slice(0, 120);
}

type DraftInput = {
  zone: { lng: number; lat: number; label?: string } | null;
  mode: BufferSurveyMode;
  radiiMeters: number[];
  ringMetricMode: MultiRingMetricMode;
  category: string;
  asOfDate: string;
  singleData: BufferZoneAnalysis | undefined;
  multiData: MultiRingBufferAnalysis | undefined;
};

/** Snapshot of the survey open in the radius tab; the preview is kept only when it matches that survey. */
export function buildScenarioDraft(input: DraftInput): ScenarioDraft | null {
  if (!input.zone) return null;
  const center: [number, number] = [input.zone.lng, input.zone.lat];
  const radii = [...new Set(input.radiiMeters.map((radius) => Math.round(radius)))].sort((a, b) => a - b);
  let preview: ScenarioRingPreview[] = [];

  if (input.mode === "single" && input.singleData) {
    const data = input.singleData;
    if (sameCenter(data.center, center) && Math.round(data.radiusMeters) === radii[0]) {
      preview = [
        {
          radiusMeters: Math.round(data.radiusMeters),
          population: data.demographics.estimatedPopulation,
          pois: data.totalPois,
          incomeMonthlyVnd: data.demographics.estimatedIncomeMonthlyVnd,
        },
      ];
    }
  } else if (input.mode === "multi" && input.multiData) {
    const data = input.multiData;
    const dataRadii = data.rings.map((ring) => ring.radiusMeters);
    if (sameCenter(data.center, center) && dataRadii.join(",") === radii.join(",")) {
      preview = data.rings.map((ring) => ({
        radiusMeters: ring.radiusMeters,
        population: ring.cumulative.estimatedPopulation,
        pois: ring.cumulative.totalPois,
        incomeMonthlyVnd: ring.cumulative.estimatedIncomeMonthlyVnd,
      }));
    }
  }

  return {
    placeLabel: input.zone.label?.trim() || null,
    center,
    mode: input.mode,
    radiiMeters: radii,
    ringMetricMode: input.ringMetricMode,
    category: input.category.trim() || null,
    asOfDate: input.asOfDate,
    preview,
  };
}
