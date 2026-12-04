"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { supabaseEnv } from "@/lib/env/public";
import { getSupabaseServer } from "@/lib/supabase/server";

export type LoginState = {
  step: "email" | "code";
  email: string;
  error?: string;
  message?: string;
};

const unavailable = "Không thể kết nối với dịch vụ đăng nhập lúc này. Hãy thử lại.";

export async function signInWithEmailCode(state: LoginState, formData: FormData): Promise<LoginState> {
  const intent = formData.get("intent");
  const emailInput = formData.get("email");
  const email = (typeof emailInput === "string" ? emailInput : state.email).trim().toLowerCase();
  if (intent === "edit") return { step: "email", email };

  const step = state.step === "code" ? "code" : "email";
  if (email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return { step: "email", email, error: "Nhập địa chỉ email hợp lệ." };
  }

  const supabase = await getSupabaseServer();
  if (!supabase) return { step, email, error: unavailable };

  if (intent === "verify" && step === "code") {
    const token = formData.get("code");
    if (typeof token !== "string" || !/^\d{6}$/.test(token.trim())) {
      return { step, email, error: "Nhập đủ 6 chữ số trong email." };
    }

    const { data, error } = await supabase.auth.verifyOtp({ email, token: token.trim(), type: "email" });
    if (data.session && !error) redirect("/");

    if (error?.status === 429) return { step, email, error: "Bạn đã thử quá nhiều lần. Hãy đợi rồi thử lại." };
    if (error?.code === "otp_expired" || error?.status === 401 || error?.status === 403) {
      return { step, email, error: "Mã không đúng hoặc đã hết hạn. Bạn có thể yêu cầu mã mới." };
    }
    return { step, email, error: unavailable };
  }

  if (intent !== "send" && intent !== "resend") return { step, email, error: "Hãy thực hiện lại thao tác." };

  const { error } = await supabase.auth.signInWithOtp({ email, options: { shouldCreateUser: true } });
  if (error?.status === 429) {
    return { step, email, error: "Hãy đợi một lúc trước khi yêu cầu mã mới." };
  }
  if (error) {
    return { step, email, error: "Chưa thể gửi mã qua email. Hãy thử lại sau." };
  }
  return {
    step: "code",
    email,
    message: intent === "resend" ? "Đã yêu cầu mã mới." : undefined,
  };
}

async function requestOrigin() {
  const requestHeaders = await headers();
  const origin = requestHeaders.get("origin");
  if (origin) return origin;
  const host = requestHeaders.get("x-forwarded-host") ?? requestHeaders.get("host");
  const protocol = requestHeaders.get("x-forwarded-proto") ?? (host?.startsWith("localhost") ? "http" : "https");
  return host ? `${protocol}://${host}` : null;
}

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
