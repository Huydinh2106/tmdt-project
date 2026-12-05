import { createClient, type SupabaseClient } from "@supabase/supabase-js";

export function createUserScopedSupabase(): SupabaseClient {
  const url = process.env.SUPABASE_URL?.trim();
  const anonKey = process.env.SUPABASE_ANON_KEY?.trim();
  const userJwt = process.env.WEBGIS_USER_JWT?.trim();

  if (!url || !anonKey) {
    throw new Error("Thiếu cấu hình SUPABASE_URL hoặc SUPABASE_ANON_KEY cho webgis-mcp.");
  }
  if (!userJwt) {
    throw new Error("Thiếu phiên đăng nhập người dùng (WEBGIS_USER_JWT) để thực thi RLS.");
  }

  return createClient(url, anonKey, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
      detectSessionInUrl: false,
    },
    global: {
      headers: {
        Authorization: `Bearer ${userJwt}`,
      },
    },
  });
}
