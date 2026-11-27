import Link from "next/link";
import { redirect } from "next/navigation";
import { Brand } from "@/components/layout/brand";
import { buttonVariants } from "@/components/ui/button";
import { LoginForm } from "@/features/auth/login-form";
import { getSupabaseServer } from "@/lib/supabase/server";

export default async function LoginPage() {
  const supabase = await getSupabaseServer();
  const auth = await supabase?.auth.getClaims();
  if (auth?.data?.claims.sub) redirect("/");

  return (
    <main className="map-grid grid min-h-dvh place-items-center px-4 py-10">
      <section className="w-full max-w-md rounded-2xl border border-border bg-background p-8 shadow-sm">
        <Brand />
        <h1 className="mt-9 text-2xl font-bold">Đăng nhập</h1>
        {supabase ? <LoginForm /> : (
          <p className="mt-4 text-sm leading-relaxed text-muted-foreground">
            Supabase chưa được cấu hình. Bạn vẫn có thể mở không gian bản đồ.
          </p>
        )}
        <Link href="/" className={buttonVariants({ variant: "ghost", className: "mt-5" })}>Về bản đồ</Link>
      </section>
    </main>
  );
}
