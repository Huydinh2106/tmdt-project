import { getSupabaseBrowser } from "@/lib/supabase/browser";
import type { H3DatasetOption } from "./types";

export async function listH3DatasetOptions(signal: AbortSignal): Promise<H3DatasetOption[]> {
  const client = getSupabaseBrowser();
  const seen = new Set<string>();
  const options: H3DatasetOption[] = [];
  let lastId: string | undefined;
  while (true) {
    const query = client.from("h3_market_grid")
      .select("id, period_start, resolution, source")
      .order("id")
      .limit(500);
    if (lastId) query.gt("id", lastId);
    const { data, error } = await query.abortSignal(signal);
    if (error) throw error;
    if (!data.length) break;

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
    lastId = data[data.length - 1].id;
  }
  return options.sort((a, b) => b.periodStart.localeCompare(a.periodStart));
}
