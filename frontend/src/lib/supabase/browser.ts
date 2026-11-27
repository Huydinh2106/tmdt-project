import { createBrowserClient } from "@supabase/ssr";
import { supabaseEnv } from "@/lib/env/public";
import type { Database } from "./database.types";

export function getSupabaseBrowser() {
  if (!supabaseEnv) throw new Error("Supabase chưa được cấu hình.");
  return createBrowserClient<Database>(supabaseEnv.url, supabaseEnv.key);
}
