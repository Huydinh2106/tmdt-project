import Link from "next/link";
import { redirect } from "next/navigation";
import styles from "@/features/auth/auth.module.css";
import { AuthShell, oauthErrorMessage } from "@/features/auth/auth-shell";
import { LoginForm } from "@/features/auth/login-form";
import { getSupabaseServer } from "@/lib/supabase/server";

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ error?: string | string[] }> }) {
  const { error } = await searchParams;
  const supabase = await getSupabaseServer();
  const auth = await supabase?.auth.getClaims();
  if (auth?.data?.claims.sub) redirect("/");

  return (
    <AuthShell
      title="Đăng nhập"
      configured={Boolean(supabase)}
      oauthError={oauthErrorMessage(error)}
      googleLabel="Đăng nhập bằng Google"
      footer={<>Chưa có tài khoản? <Link href="/register" className={styles.link}>Đăng ký</Link></>}
    >
      <LoginForm />
    </AuthShell>
  );
}
