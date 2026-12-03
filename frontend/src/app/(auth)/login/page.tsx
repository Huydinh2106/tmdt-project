import { ArrowLeft, Layers3 } from "lucide-react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Brand } from "@/components/layout/brand";
import { Button, buttonVariants } from "@/components/ui/button";
import { LoginForm } from "@/features/auth/login-form";
import { getSupabaseServer } from "@/lib/supabase/server";

export default async function LoginPage() {
  const supabase = await getSupabaseServer();
  const auth = await supabase?.auth.getClaims();
  if (auth?.data?.claims.sub) redirect("/");

  return (
    <main className="grid min-h-dvh grid-rows-[auto_1fr] bg-[#f4f8f7] lg:grid-cols-[minmax(280px,0.85fr)_minmax(0,1.15fr)] lg:grid-rows-1">
      <div className="relative isolate flex flex-col justify-between overflow-hidden bg-[#132f34] px-5 py-5 text-white sm:px-9 lg:p-12 xl:p-16">
        <div aria-hidden="true" className="pointer-events-none absolute inset-0 -z-10 opacity-35 [background-image:radial-gradient(ellipse_at_85%_85%,#238478,transparent_68%),linear-gradient(#8db1ab29_1px,transparent_1px),linear-gradient(90deg,#8db1ab29_1px,transparent_1px)] [background-size:auto,40px_40px,40px_40px]" />
        <Brand />
        <div className="my-auto hidden max-w-md py-20 lg:block">
          <span className="mb-7 grid size-14 place-items-center rounded-2xl border border-white/20 bg-white/10 text-[#a5e2d9]">
            <Layers3 size={27} aria-hidden="true" />
          </span>
          <p className="text-4xl font-bold leading-tight tracking-tight xl:text-5xl">Bản đồ thị trường Việt Nam</p>
          <p className="mt-5 max-w-sm text-base leading-relaxed text-[#cee3df]">Khám phá địa bàn, điểm kinh doanh và các chỉ tiêu thị trường trên WeMap.</p>
        </div>
      </div>

      <div className="grid min-w-0 place-items-center px-4 py-10 sm:px-9">
        <section aria-labelledby="login-heading" className="w-full max-w-[27rem] rounded-3xl border border-border bg-background p-6 shadow-sm sm:p-9">
          <Link href="/" className={buttonVariants({ variant: "ghost", className: "-ml-3 mb-4 text-muted-foreground" })}><ArrowLeft aria-hidden="true" /> Về bản đồ</Link>
          <h1 id="login-heading" className="mb-3 text-[1.8rem] font-bold leading-tight tracking-tight">Đăng nhập</h1>
          {supabase ? <LoginForm /> : (
            <p role="status" className="rounded-xl bg-muted px-4 py-3 text-sm leading-relaxed text-muted-foreground">
              Supabase chưa được cấu hình. Bạn vẫn có thể mở không gian bản đồ.
            </p>
          )}

          {supabase && (
            <div className="mt-6 flex items-center gap-3 text-xs text-muted-foreground">
              <span className="h-px flex-1 bg-border" aria-hidden="true" /> Hoặc <span className="h-px flex-1 bg-border" aria-hidden="true" />
            </div>
          )}
          <Button variant="outline" disabled className="mt-4 h-12 w-full justify-between rounded-xl px-3 text-muted-foreground disabled:opacity-100">
            <span className="flex items-center gap-2.5">
              <span className="grid size-6 place-items-center rounded-md border border-border bg-background text-sm font-bold text-primary" aria-hidden="true">G</span>
              Đăng nhập bằng Google
            </span>
            <span className="rounded-full bg-muted px-2 py-1 text-xs">Sắp có</span>
          </Button>
        </section>
      </div>
    </main>
  );
}
