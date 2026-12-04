import { ArrowLeft, Layers3 } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";
import { Brand } from "@/components/layout/brand";
import { buttonVariants } from "@/components/ui/button";
import { signInWithGoogle } from "./actions";
import { FormAlert } from "./form-fields";
import { GoogleSignInButton } from "./google-sign-in-button";

const oauthErrors: Record<string, string> = {
  google: "Không thể đăng nhập bằng Google. Hãy thử lại.",
  google_cancelled: "Bạn đã hủy đăng nhập bằng Google.",
  google_expired: "Phiên đăng nhập Google đã hết hạn. Hãy bấm đăng nhập lại.",
  google_disabled: "Đăng nhập bằng Google chưa được bật. Hãy dùng mã qua email.",
  unavailable: "Không thể kết nối với dịch vụ đăng nhập lúc này. Hãy thử lại.",
};

export function oauthErrorMessage(code: string | string[] | undefined) {
  const value = Array.isArray(code) ? code[0] : code;
  return value ? oauthErrors[value] ?? oauthErrors.google : null;
}

export function AuthShell({ title, subtitle, configured, oauthError, googleLabel, footer, children }: {
  title: string;
  subtitle?: ReactNode;
  configured: boolean;
  oauthError: string | null;
  googleLabel?: string;
  footer: ReactNode;
  children: ReactNode;
}) {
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
        <section aria-labelledby="auth-heading" className="w-full max-w-[25rem] rounded-2xl border border-border bg-background p-6 shadow-sm sm:p-8">
          <Link href="/" className={buttonVariants({ variant: "ghost", className: "-ml-3 mb-3 h-8 text-[13px] text-muted-foreground" })}><ArrowLeft aria-hidden="true" /> Về bản đồ</Link>
          <h1 id="auth-heading" className="text-2xl font-bold leading-tight tracking-tight">{title}</h1>
          {subtitle ? <p className="mb-6 mt-1.5 break-words text-sm leading-relaxed text-muted-foreground">{subtitle}</p> : <div className="mb-6" />}
          {configured ? children : (
            <p role="status" className="rounded-xl bg-muted px-4 py-3 text-sm leading-relaxed text-muted-foreground">
              Supabase chưa được cấu hình. Bạn vẫn có thể mở không gian bản đồ.
            </p>
          )}

          {configured && googleLabel && (
            <>
              <div className="my-5 flex items-center gap-3 text-xs text-muted-foreground">
                <span className="h-px flex-1 bg-border" aria-hidden="true" /> hoặc <span className="h-px flex-1 bg-border" aria-hidden="true" />
              </div>
              {oauthError && <div className="mb-3"><FormAlert message={oauthError} /></div>}
              <form action={signInWithGoogle}>
                <GoogleSignInButton label={googleLabel} />
              </form>
            </>
          )}
          {configured && <p className="mt-6 border-t border-border pt-5 text-center text-sm text-muted-foreground">{footer}</p>}
        </section>
      </div>
    </main>
  );
}
