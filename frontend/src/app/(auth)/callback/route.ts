import { NextResponse, type NextRequest } from "next/server";
import { getSupabaseServer } from "@/lib/supabase/server";

function backToLogin(request: NextRequest, error: string) {
  return NextResponse.redirect(new URL(`/login?error=${error}`, request.nextUrl.origin));
}

export async function GET(request: NextRequest) {
  const { searchParams } = request.nextUrl;
  const providerError = searchParams.get("error");
  if (providerError) return backToLogin(request, providerError === "access_denied" ? "google_cancelled" : "google");

  const code = searchParams.get("code");
  if (!code) return backToLogin(request, "google");

  const supabase = await getSupabaseServer();
  if (!supabase) return backToLogin(request, "unavailable");

  const { error } = await supabase.auth.exchangeCodeForSession(code);
  if (error) return backToLogin(request, error.code === "flow_state_not_found" || error.code === "bad_code_verifier" ? "google_expired" : "google");

  return NextResponse.redirect(new URL("/", request.nextUrl.origin));
}
