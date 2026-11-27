import Link from "next/link";
import { Globe2, LogIn, LogOut } from "lucide-react";
import { connection } from "next/server";
import { Brand } from "@/components/layout/brand";
import { QueryProvider } from "@/components/shared/query-provider";
import { Button, buttonVariants } from "@/components/ui/button";
import { signOut } from "@/features/auth/actions";
import { MapWorkspace } from "@/features/map/components/map-workspace";
import { getWemapToken } from "@/lib/env/server";
import { getSupabaseServer } from "@/lib/supabase/server";

export default async function DashboardPage() {
  await connection();
  const mapEnabled = Boolean(getWemapToken());
  const supabase = await getSupabaseServer();
  const auth = await supabase?.auth.getClaims();
  const userId = auth?.data?.claims.sub ?? null;

  return (
    <div className="min-h-dvh bg-[#f3f7f6]">
      <header className="border-b border-[#244449] bg-[#132f34] text-white">
        <div className="mx-auto flex h-16 max-w-[1800px] items-center justify-between gap-3 px-3 sm:px-6">
          <Brand />
          {userId ? (
            <form action={signOut}><Button type="submit" variant="outline" className="border-white/20 bg-transparent text-white hover:bg-white/10"><LogOut aria-hidden="true" />Đăng xuất</Button></form>
          ) : (
            <Link href="/login" className={buttonVariants({ variant: "outline", className: "border-white/20 bg-transparent text-white hover:bg-white/10" })}><LogIn aria-hidden="true" />Đăng nhập</Link>
          )}
        </div>
      </header>
      <main className="mx-auto max-w-[1800px] px-3 py-5 sm:px-6 sm:py-6">
        <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
          <div>
            <h1 className="text-[1.4rem] font-bold tracking-tight sm:text-[1.75rem]">Bản đồ thị trường Việt Nam</h1>
            <p className="mt-1 text-sm text-muted-foreground">{userId ? "Dữ liệu từ Supabase" : supabase ? "Đăng nhập để xem các lớp dữ liệu và chỉ tiêu." : "Supabase chưa được cấu hình."}</p>
          </div>
          <span className="flex items-center gap-2 rounded-lg border border-border bg-background px-3 py-2 text-xs font-medium text-muted-foreground">
            <Globe2 size={15} className="text-primary" aria-hidden="true" />{mapEnabled ? "Nền WeMap" : "Chế độ mô phỏng"}
          </span>
        </div>
        <QueryProvider key={userId ?? "guest"}>
          <MapWorkspace mapEnabled={mapEnabled} userId={userId} configured={Boolean(supabase)} />
        </QueryProvider>
      </main>
    </div>
  );
}
