import Link from "next/link";
import { LogIn, LogOut } from "lucide-react";
import { connection } from "next/server";
import { QueryProvider } from "@/components/shared/query-provider";
import { signOut } from "@/features/auth/actions";
import { MapWorkspace } from "@/features/map/components/map-workspace";
import { getWemapToken } from "@/lib/env/server";
import { getSupabaseServer } from "@/lib/supabase/server";

export default async function DashboardPage() {
  await connection();
  const supabase = await getSupabaseServer();
  const auth = await supabase?.auth.getClaims();
  const userId = auth?.data?.claims.sub ?? null;
  const userEmail = typeof auth?.data?.claims.email === "string" ? auth.data.claims.email : null;

  return (
    <QueryProvider key={userId ?? "guest"}>
      <MapWorkspace
        mapEnabled={Boolean(getWemapToken())}
        userId={userId}
        userEmail={userEmail}
        configured={Boolean(supabase)}
        authAction={
          userId ? (
            <form action={signOut}>
              <button type="submit" className="gis-auth-logout" title="Đăng xuất" aria-label="Đăng xuất">
                <LogOut size={15} aria-hidden="true" />
                <span>Đăng xuất</span>
              </button>
            </form>
          ) : (
            <Link href="/login" className="gis-auth-login" aria-label="Đăng nhập">
              <LogIn size={15} aria-hidden="true" />
              <span>Đăng nhập</span>
            </Link>
          )
        }
      />
    </QueryProvider>
  );
}
