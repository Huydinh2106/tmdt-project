"use server";

import { redirect } from "next/navigation";
import { getSupabaseServer } from "@/lib/supabase/server";

export type LoginState = {
  step: "email" | "code";
  email: string;
  error: string | null;
  notice: string | null;
};

const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const codePattern = /^\d{6,10}$/;

function sendErrorMessage(code: string | undefined) {
  switch (code) {
    case "over_email_send_rate_limit":
    case "over_request_rate_limit":
      return "Bạn đã yêu cầu mã quá nhiều lần. Hãy đợi ít phút rồi thử lại.";
    case "otp_disabled":
    case "signup_disabled":
    case "user_not_found":
      return "Email này chưa được cấp quyền truy cập. Hãy liên hệ quản trị viên.";
    default:
      return "Không thể gửi mã lúc này. Hãy thử lại.";
  }
}

export async function signIn(state: LoginState, formData: FormData): Promise<LoginState> {
  const supabase = await getSupabaseServer();
  if (!supabase) return { ...state, error: "Supabase chưa được cấu hình.", notice: null };

  const intent = formData.get("intent");
  if (intent === "change-email") return { step: "email", email: state.email, error: null, notice: null };

  if (intent === "send" || intent === "resend") {
    const rawEmail = intent === "resend" ? state.email : formData.get("email");
    const email = typeof rawEmail === "string" ? rawEmail.trim().toLowerCase() : "";
    if (!emailPattern.test(email)) return { step: "email", email, error: "Nhập email hợp lệ.", notice: null };

    const { error } = await supabase.auth.signInWithOtp({ email, options: { shouldCreateUser: false } });
    if (error) return { step: intent === "resend" ? "code" : "email", email, error: sendErrorMessage(error.code), notice: null };
    return { step: "code", email, error: null, notice: `Đã gửi mã đăng nhập tới ${email}.` };
  }

  if (intent === "verify") {
    const rawToken = formData.get("token");
    const token = typeof rawToken === "string" ? rawToken.replace(/\s/g, "") : "";
    if (!codePattern.test(token)) return { ...state, step: "code", error: "Nhập mã gồm các chữ số trong email.", notice: null };

    const { error } = await supabase.auth.verifyOtp({ email: state.email, token, type: "email" });
    if (error) {
      return { ...state, step: "code", notice: null, error: error.code === "otp_expired"
        ? "Mã không đúng hoặc đã hết hạn. Kiểm tra lại hoặc gửi mã mới."
        : "Không thể xác minh mã lúc này. Hãy thử lại." };
    }
    redirect("/");
  }

  return { ...state, error: "Yêu cầu không hợp lệ.", notice: null };
}

export async function signOut() {
  const supabase = await getSupabaseServer();
  const result = await supabase?.auth.signOut({ scope: "local" });
  if (result?.error) throw new Error("Không thể đăng xuất lúc này.");
  redirect("/login");
}
