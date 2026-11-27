"use server";

import { redirect } from "next/navigation";
import { getSupabaseServer } from "@/lib/supabase/server";

export type LoginState = { error: string | null };

export async function signIn(_state: LoginState, formData: FormData): Promise<LoginState> {
  const supabase = await getSupabaseServer();
  if (!supabase) return { error: "Supabase chưa được cấu hình." };

  const email = formData.get("email");
  const password = formData.get("password");
  if (typeof email !== "string" || !email.trim() || typeof password !== "string" || !password) {
    return { error: "Nhập email và mật khẩu." };
  }

  const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
  if (error) {
    return { error: error.code === "invalid_credentials"
      ? "Email hoặc mật khẩu chưa đúng."
      : "Không thể đăng nhập lúc này. Hãy thử lại." };
  }
  redirect("/");
}

export async function signOut() {
  const supabase = await getSupabaseServer();
  const result = await supabase?.auth.signOut({ scope: "local" });
  if (result?.error) throw new Error("Không thể đăng xuất lúc này.");
  redirect("/login");
}
