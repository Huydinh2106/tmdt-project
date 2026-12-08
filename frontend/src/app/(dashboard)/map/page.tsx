import Link from "next/link";
import { connection } from "next/server";
import { LoginIcon } from "@/components/icons";
import { QueryProvider } from "@/components/shared/query-provider";
import { signOut } from "@/features/auth/actions";
import { SignOutButton } from "@/features/auth/sign-out-button";
import { MapWorkspace } from "@/features/map/components/map-workspace";
import { parseMapLaunchParams } from "@/features/map/launch-params";
import { getWemapToken } from "@/lib/env/server";
import { getSupabaseServer } from "@/lib/supabase/server";

export default async function MapPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  await connection();
  const [rawSearchParams, supabase] = await Promise.all([searchParams, getSupabaseServer()]);
  const initialLaunchParams = parseMapLaunchParams(rawSearchParams);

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
        initialLaunchParams={initialLaunchParams}
        authAction={
          userId ? (
            <form action={signOut}>
              <SignOutButton />
            </form>
          ) : (
            <Link href="/login" className="gis-auth-login" aria-label="Đăng nhập" title="Đăng nhập">
              <LoginIcon size={19} />
              <span>Đăng nhập</span>
            </Link>
          )
        }
      />
    </QueryProvider>
  );
}
