import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowLeftIcon } from "@/components/icons";
import { Brand } from "@/components/layout/brand";
import { buttonVariants } from "@/components/ui/button";
import { signInWithGoogle } from "@/features/auth/actions";
import { GoogleSignInButton } from "@/features/auth/google-sign-in-button";
import { LoginForm } from "@/features/auth/login-form";
import { getSupabaseServer } from "@/lib/supabase/server";

const loginErrors: Record<string, string> = {
  google: "Không thể đăng nhập bằng Google. Hãy thử lại.",
  google_cancelled: "Bạn đã hủy đăng nhập bằng Google.",
  google_expired: "Phiên đăng nhập Google đã hết hạn. Hãy bấm đăng nhập lại.",
  google_disabled: "Đăng nhập bằng Google chưa được bật. Hãy dùng mã qua email.",
  unavailable: "Không thể kết nối với dịch vụ đăng nhập lúc này. Hãy thử lại.",
};

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ error?: string | string[] }> }) {
  const { error: errorParam } = await searchParams;
  const errorCode = Array.isArray(errorParam) ? errorParam[0] : errorParam;
  const loginError = errorCode ? loginErrors[errorCode] ?? loginErrors.google : null;
  const supabase = await getSupabaseServer();
  const auth = await supabase?.auth.getClaims();
  if (auth?.data?.claims.sub) redirect("/");

  return (
    <main className="grid min-h-dvh grid-rows-[auto_1fr] bg-[#f4f8f7] lg:grid-cols-[minmax(280px,0.85fr)_minmax(0,1.15fr)] lg:grid-rows-1">
      <div className="relative isolate flex flex-col justify-between overflow-hidden bg-[#132f34] px-5 py-5 text-white sm:px-9 lg:p-12 xl:p-16">
        <div aria-hidden="true" className="pointer-events-none absolute inset-0 -z-10 opacity-35 [background-image:radial-gradient(ellipse_at_85%_85%,#238478,transparent_68%),linear-gradient(#8db1ab29_1px,transparent_1px),linear-gradient(90deg,#8db1ab29_1px,transparent_1px)] [background-size:auto,40px_40px,40px_40px]" />
        <Brand tone="inverse" />
        <div className="my-auto hidden max-w-md py-20 lg:block">
          <span aria-hidden="true" className="mb-6 block h-0.5 w-10 bg-[#27b89c]" />
          <p className="text-4xl font-bold leading-tight tracking-tight xl:text-5xl">Bản đồ thị trường Việt Nam</p>
          <p className="mt-5 max-w-sm text-base leading-relaxed text-[#cee3df]">Khám phá địa bàn, điểm kinh doanh và các chỉ tiêu thị trường trên WeMap.</p>
        </div>
      </div>

      <div className="grid min-w-0 place-items-center px-4 py-8 sm:px-8">
        <section aria-labelledby="login-heading" className="w-full max-w-[24.5rem] rounded-2xl border border-border bg-background p-5 shadow-sm sm:p-7">
          <Link href="/" className={buttonVariants({ variant: "ghost", className: "-ml-3 mb-3 text-muted-foreground" })}><ArrowLeftIcon size={16} /> Về bản đồ</Link>
          <h1 id="login-heading" className="mb-2.5 text-[1.6rem] font-bold leading-tight tracking-tight">Đăng nhập</h1>
          {supabase ? <LoginForm /> : (
            <p role="status" className="rounded-xl bg-muted px-4 py-3 text-sm leading-relaxed text-muted-foreground">
              Supabase chưa được cấu hình. Bạn vẫn có thể mở không gian bản đồ.
            </p>
          )}

          {supabase && (
            <>
              <div className="mt-6 flex items-center gap-3 text-xs text-muted-foreground">
                <span className="h-px flex-1 bg-border" aria-hidden="true" /> Hoặc <span className="h-px flex-1 bg-border" aria-hidden="true" />
              </div>
              {loginError && <p role="alert" className="mt-4 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{loginError}</p>}
              <form action={signInWithGoogle} className="mt-4">
                <GoogleSignInButton />
              </form>
            </>
          )}
        </section>
      </div>
    </main>
  );
}
