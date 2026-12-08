"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { getSupabaseServer } from "@/lib/supabase/server";
import { passwordResetCookie } from "./password-reset-cookie";
import { maxPasswordLength, minPasswordLength, resendCooldownSeconds } from "./password-rules";

const unavailable = "Không kết nối được dịch vụ đăng nhập. Hãy thử lại.";
const tooMany = "Bạn thao tác quá nhanh. Đợi một phút rồi thử lại.";
const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const codePattern = /^\d{6,10}$/;

/** Số giây còn phải đợi trước khi được gửi email tiếp; 0 nếu đã được gửi. */
function waitSeconds(sentAt: number | undefined) {
  if (!sentAt) return 0;
  return Math.max(0, Math.ceil((sentAt + resendCooldownSeconds * 1000 - Date.now()) / 1000));
}

const waitMessage = (seconds: number) => `Đợi ${seconds} giây nữa rồi gửi lại.`;

/** Lỗi gắn với từng ô nhập, hiển thị ngay dưới ô đó. */
export type FieldErrors = Partial<Record<"fullName" | "email" | "password" | "confirmPassword" | "code", string>>;

export type PasswordLoginState = { email: string; error?: string; fields?: FieldErrors; unconfirmed?: boolean };

export type RegisterState = {
  step: "details" | "code";
  email: string;
  fullName: string;
  error?: string;
  fields?: FieldErrors;
  alreadyRegistered?: boolean;
  message?: string;
  /** Thời điểm (ms) gửi mã gần nhất tới `email`, dùng cho đếm ngược nút "Gửi lại mã". */
  sentAt?: number;
};

export type ResetRequestState = { email: string; sent?: boolean; sentAt?: number; error?: string; fields?: FieldErrors };

export type NewPasswordState = { error?: string; fields?: FieldErrors; expired?: boolean };

function readText(formData: FormData, name: string) {
  const value = formData.get(name);
  return typeof value === "string" ? value : "";
}

function normalizeEmail(value: string) {
  return value.trim().toLowerCase();
}

function emailError(email: string) {
  return email.length <= 254 && emailPattern.test(email) ? null : "Email không hợp lệ.";
}

/** Kiểm tra mật khẩu mới; trả về lỗi theo đúng ô cần sửa. */
function passwordErrors(password: string, confirm: string): FieldErrors | null {
  if (password.length < minPasswordLength) return { password: `Cần ít nhất ${minPasswordLength} ký tự.` };
  if (password.length > maxPasswordLength) return { password: `Tối đa ${maxPasswordLength} ký tự.` };
  if (!/[A-Za-z]/.test(password) || !/\d/.test(password)) return { password: "Cần có cả chữ và số." };
  if (password !== confirm) return { confirmPassword: "Không khớp với mật khẩu đã nhập." };
  return null;
}

function serverPasswordError(code: string | undefined): FieldErrors | null {
  if (code === "weak_password") return { password: "Mật khẩu quá dễ đoán. Hãy chọn mật khẩu khác." };
  if (code === "same_password") return { password: "Mật khẩu mới phải khác mật khẩu cũ." };
  return null;
}

export async function signInWithPassword(_state: PasswordLoginState, formData: FormData): Promise<PasswordLoginState> {
  const email = normalizeEmail(readText(formData, "email"));
  const password = readText(formData, "password");
  const invalidEmail = emailError(email);
  if (invalidEmail) return { email, fields: { email: invalidEmail } };
  if (!password) return { email, fields: { password: "Nhập mật khẩu." } };

  const supabase = await getSupabaseServer();
  if (!supabase) return { email, error: unavailable };

  const { data, error } = await supabase.auth.signInWithPassword({ email, password });
  if (data.session && !error) redirect("/");

  if (error?.status === 429) return { email, error: tooMany };
  if (error?.code === "email_not_confirmed") return { email, unconfirmed: true, error: "Email này chưa được xác minh." };
  if (error?.code === "invalid_credentials" || error?.status === 400) return { email, error: "Sai email hoặc mật khẩu." };
  return { email, error: unavailable };
}

export async function registerWithPassword(state: RegisterState, formData: FormData): Promise<RegisterState> {
  const intent = formData.get("intent");
  const email = state.step === "code" ? state.email : normalizeEmail(readText(formData, "email"));
  const fullName = state.step === "code" ? state.fullName : readText(formData, "fullName").replace(/\s+/g, " ").trim();
  const base = { email, fullName, sentAt: state.sentAt };
  if (intent === "edit") return { ...base, step: "details" };

  const supabase = await getSupabaseServer();

  if (intent === "verify" && state.step === "code") {
    const token = readText(formData, "code").replace(/\s/g, "");
    if (!codePattern.test(token)) return { ...base, step: "code", fields: { code: "Nhập đủ các chữ số trong email." } };
    if (!supabase) return { ...base, step: "code", error: unavailable };

    const { data, error } = await supabase.auth.verifyOtp({ email, token, type: "email" });
    if (data.session && !error) redirect("/");
    if (error?.status === 429) return { ...base, step: "code", error: tooMany };
    if (error?.code === "otp_expired" || error?.status === 401 || error?.status === 403) {
      return { ...base, step: "code", fields: { code: "Mã sai hoặc đã hết hạn." } };
    }
    return { ...base, step: "code", error: unavailable };
  }

  if (intent === "resend" && state.step === "code") {
    const wait = waitSeconds(state.sentAt);
    if (wait) return { ...base, step: "code", error: waitMessage(wait) };
    if (!supabase) return { ...base, step: "code", error: unavailable };
    const { error } = await supabase.auth.resend({ type: "signup", email });
    if (error?.status === 429) return { ...base, step: "code", error: tooMany };
    if (error) return { ...base, step: "code", error: "Chưa gửi lại được mã. Hãy thử lại." };
    return { ...base, step: "code", sentAt: Date.now(), message: "Đã gửi mã mới." };
  }

  if (intent !== "register") return { ...base, step: "details", error: "Hãy thực hiện lại thao tác." };

  const password = readText(formData, "password");
  const fields: FieldErrors = {};
  if (fullName.length < 2 || fullName.length > 80) fields.fullName = "Nhập họ và tên (2–80 ký tự).";
  const invalidEmail = emailError(email);
  if (invalidEmail) fields.email = invalidEmail;
  Object.assign(fields, passwordErrors(password, readText(formData, "confirmPassword")));
  if (Object.keys(fields).length) return { ...base, step: "details", fields };
  // Quay lại sửa thông tin rồi gửi lại cùng email thì vẫn phải đợi hết thời gian chờ.
  const wait = email === state.email ? waitSeconds(state.sentAt) : 0;
  if (wait) return { ...base, step: "details", error: waitMessage(wait) };
  if (!supabase) return { ...base, step: "details", error: unavailable };

  const { data, error } = await supabase.auth.signUp({ email, password, options: { data: { full_name: fullName } } });
  if (data.session && !error) redirect("/"); // Project tắt xác minh email thì vào thẳng.

  const alreadyRegistered = { ...base, step: "details" as const, alreadyRegistered: true, fields: { email: "Email này đã có tài khoản." } };
  if (error?.status === 429) return { ...base, step: "details", error: tooMany };
  if (error?.code === "user_already_exists" || error?.code === "email_exists") return alreadyRegistered;
  if (error?.code === "signup_disabled") return { ...base, step: "details", error: "Hệ thống đang tạm khóa đăng ký." };
  const weak = serverPasswordError(error?.code);
  if (weak) return { ...base, step: "details", fields: weak };
  if (error) return { ...base, step: "details", error: "Chưa đăng ký được. Hãy thử lại." };

  // Supabase không báo lỗi với email đã xác minh (để chống dò email) mà trả về user không có identity.
  if (data.user && data.user.identities?.length === 0) return alreadyRegistered;
  return { ...base, step: "code", sentAt: Date.now() };
}

export async function requestPasswordReset(state: ResetRequestState, formData: FormData): Promise<ResetRequestState> {
  const email = normalizeEmail(readText(formData, "email"));
  const invalidEmail = emailError(email);
  if (invalidEmail) return { email, fields: { email: invalidEmail } };
  const wait = email === state.email ? waitSeconds(state.sentAt) : 0;
  if (wait) return { ...state, error: waitMessage(wait) };

  const supabase = await getSupabaseServer();
  if (!supabase) return { email, error: unavailable };

  // Link trong email do template "Reset password" tạo: {{ .SiteURL }}/callback?type=recovery&token_hash={{ .TokenHash }}
  const { error } = await supabase.auth.resetPasswordForEmail(email);
  if (error?.status === 429) return { ...state, email, error: tooMany };
  if (error) return { ...state, email, error: "Chưa gửi được email. Hãy thử lại." };
  // Luôn báo đã gửi để không lộ email nào có tài khoản.
  return { email, sent: true, sentAt: Date.now() };
}

export async function updatePassword(_state: NewPasswordState, formData: FormData): Promise<NewPasswordState> {
  const password = readText(formData, "password");
  const invalid = passwordErrors(password, readText(formData, "confirmPassword"));
  if (invalid) return { fields: invalid };

  const supabase = await getSupabaseServer();
  if (!supabase) return { error: unavailable };
  const auth = await supabase.auth.getClaims();
  if (!auth.data?.claims.sub) return { expired: true, error: "Link đặt lại mật khẩu đã hết hạn." };

  const { error } = await supabase.auth.updateUser({ password });
  if (error) {
    const weak = serverPasswordError(error.code);
    return weak ? { fields: weak } : { error: "Chưa đổi được mật khẩu. Hãy thử lại." };
  }
  (await cookies()).delete(passwordResetCookie);
  redirect("/");
}
