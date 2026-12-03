import { getSupabaseBrowser } from "@/lib/supabase/browser";
import type { CustomLayerItem } from "./types";

export async function listOwnCustomLayers(userId: string, signal: AbortSignal): Promise<CustomLayerItem[]> {
  const { data, error } = await getSupabaseBrowser()
    .from("layer_catalog")
    .select("id, slug, name, description, created_at, updated_at")
    .eq("kind", "custom")
    .eq("owner_id", userId)
    .order("created_at", { ascending: false })
    .abortSignal(signal);

  if (error) throw error;

  return data.map((row) => ({
    id: row.id,
    slug: row.slug,
    name: row.name,
    description: row.description,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  }));
}
