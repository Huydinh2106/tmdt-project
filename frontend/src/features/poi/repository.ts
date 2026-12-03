import { getSupabaseBrowser } from "@/lib/supabase/browser";

export async function listPoiCategories(signal: AbortSignal): Promise<string[]> {
  const { data, error } = await getSupabaseBrowser()
    .from("pois")
    .select("category")
    .order("category")
    .limit(1000)
    .abortSignal(signal);

  if (error) throw error;
  const unique = new Set<string>();
  for (const row of data) {
    if (row.category) unique.add(row.category);
  }
  return Array.from(unique).sort((a, b) => a.localeCompare(b, "vi"));
}
