import { connection } from "next/server";
import { QueryProvider } from "@/components/shared/query-provider";
import { signOut } from "@/features/auth/actions";
import { SignOutButton } from "@/features/auth/sign-out-button";
import { LandingPage } from "@/features/home/landing-page";
import { WorkspaceHub } from "@/features/home/workspace-hub";
import { getWemapToken } from "@/lib/env/server";
import { getSupabaseServer } from "@/lib/supabase/server";

export default async function HomePage({
  searchParams,
}: {
  searchParams: Promise<{ hub?: string | string[] }>;
}) {
  await connection();
  const [resolvedParams, supabase] = await Promise.all([searchParams, getSupabaseServer()]);
  const forceHub =
    resolvedParams.hub === "1" || (Array.isArray(resolvedParams.hub) && resolvedParams.hub[0] === "1");

  const auth = await supabase?.auth.getClaims();
  const userId = auth?.data?.claims.sub ?? null;
  const userEmail = typeof auth?.data?.claims.email === "string" ? auth.data.claims.email : null;
  const mapEnabled = Boolean(getWemapToken());
  const configured = Boolean(supabase);

  if (!userId) {
    return <LandingPage mapEnabled={mapEnabled} configured={configured} />;
  }

  return (
    <QueryProvider key={userId}>
      <WorkspaceHub
        userId={userId}
        userEmail={userEmail}
        configured={configured}
        mapEnabled={mapEnabled}
        forceHub={forceHub}
        authAction={
          <form action={signOut}>
            <SignOutButton />
          </form>
        }
      />
    </QueryProvider>
  );
}
