import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { supabaseEnv } from "@/lib/env/public";
import type { Database } from "./database.types";

export async function refreshSession(request: NextRequest) {
  let response = NextResponse.next({ request });
  if (!supabaseEnv) return response;

  const supabase = createServerClient<Database>(supabaseEnv.url, supabaseEnv.key, {
    cookies: {
      getAll: () => request.cookies.getAll(),
      setAll(cookiesToSet, headers) {
        cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value));
        const updatedResponse = NextResponse.next({ request });
        response.cookies.getAll().forEach((cookie) => updatedResponse.cookies.set(cookie));
        cookiesToSet.forEach(({ name, value, options }) => updatedResponse.cookies.set(name, value, options));
        Object.entries(headers ?? {}).forEach(([name, value]) => updatedResponse.headers.set(name, value));
        response = updatedResponse;
      },
    },
  });

  await supabase.auth.getClaims();
  return response;
}
