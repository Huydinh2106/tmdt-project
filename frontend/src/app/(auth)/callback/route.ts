import { NextResponse, type NextRequest } from "next/server";
import { passwordResetCookie, passwordResetCookieMaxAge } from "@/features/auth/password-reset-cookie";
import { getSupabaseServer } from "@/lib/supabase/server";

function redirectTo(request: NextRequest, path: string) {
  return NextResponse.redirect(new URL(path, request.nextUrl.origin));
}

/**
 * Hai luồng quay về app:
 * - Link đặt lại mật khẩu trong email: `?type=recovery&token_hash=…`, mở được trên mọi trình duyệt.
 * - Đăng nhập Google: `?code=…`, đổi code lấy phiên SSR.
 */
export async function GET(request: NextRequest) {
  const { searchParams } = request.nextUrl;
  const supabase = await getSupabaseServer();
  if (!supabase) return redirectTo(request, "/login?error=unavailable");

  if (searchParams.get("type") === "recovery") {
    const tokenHash = searchParams.get("token_hash");
    const { error } = tokenHash ? await supabase.auth.verifyOtp({ type: "recovery", token_hash: tokenHash }) : { error: true };
    if (error) return redirectTo(request, "/forgot-password?error=link_expired");

    const response = redirectTo(request, "/forgot-password");
    response.cookies.set(passwordResetCookie, "1", {
      httpOnly: true,
      sameSite: "lax",
      secure: request.nextUrl.protocol === "https:",
      path: "/",
      maxAge: passwordResetCookieMaxAge,
    });
    return response;
  }

  const providerError = searchParams.get("error");
  if (providerError) return redirectTo(request, `/login?error=${providerError === "access_denied" ? "google_cancelled" : "google"}`);

  const code = searchParams.get("code");
  if (!code) return redirectTo(request, "/login?error=google");

  const { error } = await supabase.auth.exchangeCodeForSession(code);
  if (error) return redirectTo(request, `/login?error=${error.code === "flow_state_not_found" || error.code === "bad_code_verifier" ? "google_expired" : "google"}`);

  return redirectTo(request, "/");
}
