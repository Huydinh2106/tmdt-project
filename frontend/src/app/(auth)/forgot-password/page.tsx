import { cookies } from "next/headers";
import Link from "next/link";
import styles from "@/features/auth/auth.module.css";
import { AuthShell } from "@/features/auth/auth-shell";
import { ForgotPasswordForm } from "@/features/auth/forgot-password-form";
import { passwordResetCookie } from "@/features/auth/password-reset-cookie";
import { ResetPasswordForm } from "@/features/auth/reset-password-form";
import { getSupabaseServer } from "@/lib/supabase/server";

const linkClass = styles.link;

/** Một trang cho cả hai bước: nhập email để nhận link, rồi (sau khi bấm link) đặt mật khẩu mới. */
export default async function ForgotPasswordPage({ searchParams }: { searchParams: Promise<{ error?: string | string[] }> }) {
  const { error } = await searchParams;
  const supabase = await getSupabaseServer();
  const claims = (await supabase?.auth.getClaims())?.data?.claims;
  const fromResetLink = (await cookies()).has(passwordResetCookie);
  const email = typeof claims?.email === "string" ? claims.email : null;

  if (claims?.sub && fromResetLink) {
    return (
      <AuthShell
        title="Đặt mật khẩu mới"
        subtitle={email ? <>Cho tài khoản <strong className="font-semibold text-foreground">{email}</strong></> : undefined}
        configured={Boolean(supabase)}
        oauthError={null}
        footer={<Link href="/" className={linkClass}>Để sau, về bản đồ</Link>}
      >
        <ResetPasswordForm email={email} />
      </AuthShell>
    );
  }

  return (
    <AuthShell
      title="Quên mật khẩu"
      subtitle="Nhập email tài khoản, chúng tôi sẽ gửi link để đặt mật khẩu mới."
      configured={Boolean(supabase)}
      oauthError={null}
      footer={<>Nhớ ra rồi? <Link href="/login" className={linkClass}>Đăng nhập</Link></>}
    >
      <ForgotPasswordForm linkExpired={error === "link_expired"} />
    </AuthShell>
  );
}
