import Link from "next/link";
import { redirect } from "next/navigation";
import styles from "@/features/auth/auth.module.css";
import { AuthShell, oauthErrorMessage } from "@/features/auth/auth-shell";
import { RegisterForm } from "@/features/auth/register-form";
import { getSupabaseServer } from "@/lib/supabase/server";

export default async function RegisterPage({ searchParams }: { searchParams: Promise<{ error?: string | string[]; email?: string | string[] }> }) {
  const { error, email } = await searchParams;
  const supabase = await getSupabaseServer();
  const auth = await supabase?.auth.getClaims();
  if (auth?.data?.claims.sub) redirect("/");

  const defaultEmail = (Array.isArray(email) ? email[0] : email)?.slice(0, 254) ?? "";

  return (
    <AuthShell
      title="Tạo tài khoản"
      configured={Boolean(supabase)}
      oauthError={oauthErrorMessage(error)}
      googleLabel="Đăng ký bằng Google"
      footer={<>Đã có tài khoản? <Link href="/login" className={styles.link}>Đăng nhập</Link></>}
    >
      <RegisterForm defaultEmail={defaultEmail} />
    </AuthShell>
  );
}
