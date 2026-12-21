import { analyzeBufferZone, analyzeMultiRingBuffer } from "@/features/buffer/repository";
import type { BufferZoneAnalysis, MultiRingMetricsSlice } from "@/features/buffer/types";
import type { Json } from "@/lib/supabase/database.types";
import { getSupabaseBrowser } from "@/lib/supabase/browser";
import type {
  CompareSiteResult,
  ScenarioDraft,
  ScenarioRingPreview,
  SiteScenario,
} from "./types";

const COLUMNS =
  "id, name, note, place_label, lng, lat, mode, radii_m, ring_metric_mode, category, as_of_date, summary, created_at, updated_at";

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value && typeof value === "object" && !Array.isArray(value));
}

function asString(value: unknown): string | null {
  return typeof value === "string" && value.trim() ? value : null;
}

function asNumber(value: unknown): number | null {
  if (typeof value === "number" && Number.isFinite(value)) return value;
  if (typeof value === "string" && value.trim() && Number.isFinite(Number(value))) return Number(value);
  return null;
}

function parsePreview(summary: unknown): ScenarioRingPreview[] {
  if (!isRecord(summary) || !Array.isArray(summary.rings)) return [];
  return summary.rings.flatMap((entry) => {
    if (!isRecord(entry)) return [];
    const radiusMeters = asNumber(entry.radiusMeters);
    if (radiusMeters === null) return [];
    return [
      {
        radiusMeters,
        population: asNumber(entry.population),
        pois: Math.max(0, Math.round(asNumber(entry.pois) ?? 0)),
        incomeMonthlyVnd: asNumber(entry.incomeMonthlyVnd),
      },
    ];
  });
}

function parseScenario(raw: unknown): SiteScenario | null {
  if (!isRecord(raw)) return null;
  const id = asString(raw.id);
  const name = asString(raw.name);
  const lng = asNumber(raw.lng);
  const lat = asNumber(raw.lat);
  const mode = raw.mode === "single" || raw.mode === "multi" ? raw.mode : null;
  const radii = Array.isArray(raw.radii_m)
    ? raw.radii_m.map(asNumber).filter((value): value is number => value !== null)
    : [];
  if (!id || !name || lng === null || lat === null || !mode || radii.length === 0) return null;
  return {
    id,
    name,
    note: asString(raw.note),
    placeLabel: asString(raw.place_label),
    center: [lng, lat],
    mode,
    radiiMeters: [...radii].sort((a, b) => a - b),
    ringMetricMode: raw.ring_metric_mode === "cumulative" ? "cumulative" : "band",
    category: asString(raw.category),
    asOfDate: asString(raw.as_of_date) ?? "",
    preview: parsePreview(raw.summary),
    createdAt: asString(raw.created_at) ?? "",
    updatedAt: asString(raw.updated_at) ?? "",
  };
}

function previewJson(preview: ScenarioRingPreview[]): NonNullable<Json> {
  return {
    rings: preview.map((ring) => ({
      radiusMeters: ring.radiusMeters,
      population: ring.population,
      pois: ring.pois,
      incomeMonthlyVnd: ring.incomeMonthlyVnd,
    })),
  };
}

/** Turns database errors into messages a user can act on. */
export function scenarioErrorMessage(error: unknown): string {
  const code = isRecord(error) ? asString(error.code) : null;
  if (code === "54000") return "Bạn đã lưu tối đa 50 kịch bản. Xoá bớt kịch bản cũ để lưu thêm.";
  if (code === "23514") return "Thông tin kịch bản chưa hợp lệ (tên, bán kính hoặc vị trí).";
  return "Không lưu được kịch bản lúc này. Vui lòng thử lại.";
}

export async function listScenarios(signal: AbortSignal): Promise<SiteScenario[]> {
  const { data, error, status } = await getSupabaseBrowser()
    .from("site_survey_scenarios")
    .select(COLUMNS)
    .order("updated_at", { ascending: false })
    .abortSignal(signal);
  if (error) throw Object.assign(error, { status });
  return (data ?? []).map(parseScenario).filter((item): item is SiteScenario => item !== null);
}

export async function createScenario(
  draft: ScenarioDraft,
  labels: { name: string; note: string | null },
): Promise<SiteScenario> {
  const { data, error } = await getSupabaseBrowser()
    .from("site_survey_scenarios")
    .insert({
      name: labels.name,
      note: labels.note,
      place_label: draft.placeLabel,
      lng: draft.center[0],
      lat: draft.center[1],
      mode: draft.mode,
      radii_m: draft.radiiMeters.map((radius) => Math.round(radius)),
      ring_metric_mode: draft.ringMetricMode,
      category: draft.category,
      as_of_date: draft.asOfDate,
      summary: previewJson(draft.preview),
    })
    .select(COLUMNS)
    .single();
  if (error) throw error;
  const parsed = parseScenario(data);
  if (!parsed) throw new Error("Phản hồi lưu kịch bản không hợp lệ");
  return parsed;
}

/** Labels and the save-time preview can change; the site itself (center, rings, POI group) cannot. */
export async function updateScenario(
  id: string,
  patch: {
    name?: string;
    note?: string | null;
    ringMetricMode?: SiteScenario["ringMetricMode"];
    asOfDate?: string;
    preview?: ScenarioRingPreview[];
  },
): Promise<SiteScenario> {
  const { data, error } = await getSupabaseBrowser()
    .from("site_survey_scenarios")
    .update({
      ...(patch.name !== undefined ? { name: patch.name } : {}),
      ...(patch.note !== undefined ? { note: patch.note } : {}),
      ...(patch.ringMetricMode !== undefined ? { ring_metric_mode: patch.ringMetricMode } : {}),
      ...(patch.asOfDate !== undefined ? { as_of_date: patch.asOfDate } : {}),
      ...(patch.preview !== undefined ? { summary: previewJson(patch.preview) } : {}),
    })
    .eq("id", id)
    .select(COLUMNS)
    .single();
  if (error) throw error;
  const parsed = parseScenario(data);
  if (!parsed) throw new Error("Phản hồi cập nhật kịch bản không hợp lệ");
  return parsed;
}

export async function deleteScenario(id: string): Promise<void> {
  const { error } = await getSupabaseBrowser().from("site_survey_scenarios").delete().eq("id", id);
  if (error) throw error;
}

function sliceFromSingle(analysis: BufferZoneAnalysis): MultiRingMetricsSlice {
  return {
    areaKm2: analysis.areaKm2,
    totalPois: analysis.totalPois,
    densityPerKm2: analysis.densityPerKm2,
    poisPer10kPop: analysis.poisPer10kPop,
    estimatedPopulation: analysis.demographics.estimatedPopulation,
    populationDensityPerKm2: analysis.demographics.populationDensityPerKm2,
    estimatedHouseholds: analysis.demographics.estimatedHouseholds,
    estimatedIncomeMonthlyVnd: analysis.demographics.estimatedIncomeMonthlyVnd,
  };
}

/** Recompute one saved site on the shared comparison ring set with the existing radius RPCs. */
export async function analyzeScenarioOnRings(
  scenario: SiteScenario,
  ringsMeters: number[],
  category: string | null,
  asOfDate: string,
  signal: AbortSignal,
): Promise<CompareSiteResult> {
  const [lng, lat] = scenario.center;
  if (ringsMeters.length === 1) {
    const radiusMeters = ringsMeters[0]!;
    const single = await analyzeBufferZone({ lng, lat, radiusMeters, category, asOfDate }, signal);
    const slice = sliceFromSingle(single);
    return {
      scenarioId: scenario.id,
      rings: [
        {
          innerRadiusMeters: 0,
          radiusMeters: single.radiusMeters,
          cumulative: slice,
          band: slice,
          topCategories: single.byCategory.slice(0, 4),
        },
      ],
    };
  }

  const multi = await analyzeMultiRingBuffer({ lng, lat, radiiMeters: ringsMeters, category, asOfDate }, signal);
  return {
    scenarioId: scenario.id,
    rings: multi.rings.map((ring) => ({
      innerRadiusMeters: ring.innerRadiusMeters,
      radiusMeters: ring.radiusMeters,
      cumulative: ring.cumulative,
      band: ring.band,
      topCategories: ring.topCategories,
    })),
  };
}
