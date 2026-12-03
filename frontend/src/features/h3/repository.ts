import { getSupabaseBrowser } from "@/lib/supabase/browser";
import type { H3DatasetOption } from "./types";

export async function listH3DatasetOptions(signal: AbortSignal): Promise<H3DatasetOption[]> {
  const { data, error } = await getSupabaseBrowser()
    .from("h3_market_grid")
    .select("period_start, resolution, source")
    .order("period_start", { ascending: false })
    .limit(500)
    .abortSignal(signal);

  if (error) throw error;

  const seen = new Set<string>();
  const options: H3DatasetOption[] = [];
  for (const row of data) {
    const key = `${row.period_start}|${row.resolution}|${row.source}`;
    if (seen.has(key)) continue;
    seen.add(key);
    options.push({
      periodStart: row.period_start,
      resolution: row.resolution,
      source: row.source,
    });
  }
  return options;
}
