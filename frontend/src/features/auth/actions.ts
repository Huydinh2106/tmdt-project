"use server";

import { redirect } from "next/navigation";
import { supabaseEnv } from "@/lib/env/public";
import { getSupabaseServer } from "@/lib/supabase/server";
import { requestOrigin } from "./request-origin";

async function googleProviderEnabled() {
  if (!supabaseEnv) return false;
  try {
    const response = await fetch(`${supabaseEnv.url}/auth/v1/settings`, {
      headers: { apikey: supabaseEnv.key },
      cache: "no-store",
      signal: AbortSignal.timeout(5000),
    });
    if (!response.ok) return true;
    const settings: unknown = await response.json();
    const external = typeof settings === "object" && settings && "external" in settings ? settings.external : null;
    return !(typeof external === "object" && external && "google" in external && external.google === false);
  } catch {
    return true;
  }
}

export async function signInWithGoogle() {
  const supabase = await getSupabaseServer();
  if (!supabase) redirect("/login?error=unavailable");
  if (!(await googleProviderEnabled())) redirect("/login?error=google_disabled");

  const origin = await requestOrigin();
  if (!origin) redirect("/login?error=google");

  const { data, error } = await supabase.auth.signInWithOAuth({
    provider: "google",
    options: { redirectTo: `${origin}/callback`, queryParams: { prompt: "select_account" } },
  });
  if (error || !data.url) redirect("/login?error=google");
  redirect(data.url);
}

export async function signOut() {
  const supabase = await getSupabaseServer();
  const result = await supabase?.auth.signOut({ scope: "local" });
  if (result?.error) throw new Error("Không thể đăng xuất lúc này.");
  redirect("/login");
}
