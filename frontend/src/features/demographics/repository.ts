import { getSupabaseBrowser } from "@/lib/supabase/browser";
import demoFixture from "./fixtures/demo-series.json";
import type { DemographicRecord } from "./types";

export async function listDemographicsForUnit(
  adminUnitId: string,
  signal: AbortSignal,
): Promise<DemographicRecord[]> {
  if (process.env.NEXT_PUBLIC_DEMOGRAPHICS_FIXTURE === "true") {
    return demoFixture.records.filter((record) => record.adminUnitId === adminUnitId);
  }

  const { data, error } = await getSupabaseBrowser()
    .from("demographics_timeseries")
    .select("id, admin_unit_id, period_start, period_end, source, population, households, income_per_capita_monthly_vnd")
    .eq("admin_unit_id", adminUnitId)
    .order("period_end", { ascending: false })
    .order("period_start", { ascending: false })
    .order("source", { ascending: true })
    .abortSignal(signal);

  if (error) throw error;

  return data.map((row) => ({
    id: row.id,
    adminUnitId: row.admin_unit_id,
    periodStart: row.period_start,
    periodEnd: row.period_end,
    source: row.source,
    population: row.population,
    households: row.households,
    incomePerCapitaMonthlyVnd: row.income_per_capita_monthly_vnd,
  }));
}
