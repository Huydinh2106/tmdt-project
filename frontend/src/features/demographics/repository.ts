import { getSupabaseBrowser } from "@/lib/supabase/browser";
import demoFixture from "./fixtures/demo-series.json";
import type {
  DemographicBoundaryChange,
  DemographicRecord,
  UnitDemographicsBundle,
} from "./types";

export function demographicsSeriesQueryKey(userId: string | null, adminUnitId: string | null | undefined) {
  return ["demographics-series", userId, adminUnitId] as const;
}

export function demographicsBundleQueryKey(userId: string | null, adminUnitId: string | null | undefined) {
  return ["demographics-bundle", userId, adminUnitId] as const;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value && typeof value === "object" && !Array.isArray(value));
}

function asString(value: unknown): string | null {
  return typeof value === "string" && value.trim().length > 0 ? value.trim() : null;
}

function asNumber(value: unknown): number | null {
  if (typeof value === "number" && Number.isFinite(value)) return value;
  if (typeof value === "string" && value.trim().length > 0) {
    const parsed = Number(value);
    return Number.isFinite(parsed) ? parsed : null;
  }
  return null;
}

function parseRpcRecord(raw: unknown): DemographicRecord | null {
  if (!isRecord(raw)) return null;
  const id = asString(raw.id);
  const adminUnitId = asString(raw.adminUnitId);
  const periodStart = asString(raw.periodStart);
  const periodEnd = asString(raw.periodEnd);
  const source = asString(raw.source);
  if (!id || !adminUnitId || !periodStart || !periodEnd || !source) return null;

  return {
    id,
    adminUnitId,
    adminUnitName: asString(raw.adminUnitName),
    periodStart,
    periodEnd,
    source,
    population: asNumber(raw.population),
    households: asNumber(raw.households),
    incomePerCapitaMonthlyVnd: asNumber(raw.incomePerCapitaMonthlyVnd),
    isHistoricalPredecessor: raw.isHistoricalPredecessor === true,
  };
}

function parseBoundaryChange(raw: unknown): DemographicBoundaryChange | null {
  if (!isRecord(raw)) return null;
  const effectiveOn = asString(raw.effectiveOn);
  const changeType = asString(raw.changeType);
  if (!effectiveOn || !changeType) return null;

  return {
    effectiveOn,
    changeType,
    predecessorCount: asNumber(raw.predecessorCount) ?? 1,
    isOneToOne: raw.isOneToOne === true,
    predecessorId: asString(raw.predecessorId),
    predecessorCode: asString(raw.predecessorCode),
    predecessorName: asString(raw.predecessorName),
    source: asString(raw.source),
  };
}

async function fetchDirectTableFallback(
  adminUnitId: string,
  signal: AbortSignal,
): Promise<UnitDemographicsBundle> {
  const { data, error } = await getSupabaseBrowser()
    .from("demographics_timeseries")
    .select("id, admin_unit_id, period_start, period_end, source, population, households, income_per_capita_monthly_vnd")
    .eq("admin_unit_id", adminUnitId)
    .order("period_end", { ascending: false })
    .order("period_start", { ascending: false })
    .order("source", { ascending: true })
    .abortSignal(signal);

  if (error) throw error;

  return {
    unitId: adminUnitId,
    boundaryChange: null,
    records: data.map((row) => ({
      id: row.id,
      adminUnitId: row.admin_unit_id,
      periodStart: row.period_start,
      periodEnd: row.period_end,
      source: row.source,
      population: row.population,
      households: row.households,
      incomePerCapitaMonthlyVnd: row.income_per_capita_monthly_vnd,
      isHistoricalPredecessor: false,
    })),
  };
}

export async function getUnitDemographicsBundle(
  adminUnitId: string,
  signal: AbortSignal,
): Promise<UnitDemographicsBundle> {
  if (process.env.NEXT_PUBLIC_DEMOGRAPHICS_FIXTURE === "true") {
    const incoming = demoFixture.lineage.filter((edge) => edge.toUnitId === adminUnitId);
    const predEdge = incoming.length === 1 ? incoming[0] : null;
    const predOutCount = predEdge
      ? demoFixture.lineage.filter((edge) => edge.fromUnitId === predEdge.fromUnitId).length
      : 0;
    const isOneToOne = Boolean(predEdge && predOutCount === 1);
    const predUnit = isOneToOne
      ? demoFixture.units.find((u) => u.id === predEdge!.fromUnitId) ?? null
      : null;

    const ownRecords: DemographicRecord[] = demoFixture.records
      .filter((record) => record.adminUnitId === adminUnitId)
      .map((record) => ({ ...record, isHistoricalPredecessor: false }));

    const predRecords: DemographicRecord[] =
      isOneToOne && predEdge
        ? demoFixture.records
            .filter(
              (record) =>
                record.adminUnitId === predEdge.fromUnitId && record.periodStart < predEdge.effectiveOn,
            )
            .map((record) => ({ ...record, isHistoricalPredecessor: true }))
        : [];

    const merged = [...ownRecords, ...predRecords].sort(
      (a, b) =>
        b.periodEnd.localeCompare(a.periodEnd) ||
        b.periodStart.localeCompare(a.periodStart) ||
        a.source.localeCompare(b.source),
    );

    return {
      unitId: adminUnitId,
      boundaryChange: predEdge
        ? {
            effectiveOn: predEdge.effectiveOn,
            changeType: predEdge.changeType,
            predecessorCount: incoming.length,
            isOneToOne,
            predecessorId: isOneToOne ? predEdge.fromUnitId : null,
            predecessorCode: predUnit?.code ?? null,
            predecessorName: predUnit?.name ?? null,
            source: predEdge.source,
          }
        : null,
      records: merged,
    };
  }

  const { data, error } = await getSupabaseBrowser()
    .rpc("get_unit_demographics_series", {
      p_unit_id: adminUnitId,
      p_include_lineage: true,
    })
    .abortSignal(signal);

  if (error) {
    // Graceful fallback if the RPC migration has not been pushed yet or encounters an RPC-only error.
    if (
      !signal.aborted &&
      (error.code === "PGRST202" ||
        error.code === "55000" ||
        error.message?.includes("get_unit_demographics_series") ||
        error.message?.includes("not assigned yet"))
    ) {
      return fetchDirectTableFallback(adminUnitId, signal);
    }
    throw error;
  }

  if (!isRecord(data)) {
    return fetchDirectTableFallback(adminUnitId, signal);
  }

  const rawRecords = Array.isArray(data.records) ? data.records : [];
  return {
    unitId: asString(data.unitId) ?? adminUnitId,
    boundaryChange: parseBoundaryChange(data.boundaryChange),
    records: rawRecords
      .map(parseRpcRecord)
      .filter((item): item is DemographicRecord => item !== null),
  };
}

export async function listDemographicsForUnit(
  adminUnitId: string,
  signal: AbortSignal,
  options?: { useFixture: false },
): Promise<DemographicRecord[]> {
  const bundle = options?.useFixture === false
    ? await fetchDirectTableFallback(adminUnitId, signal)
    : await getUnitDemographicsBundle(adminUnitId, signal);
  return bundle.records;
}
