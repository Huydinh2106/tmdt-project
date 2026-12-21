"use client";

import { useEffect } from "react";
import { getSupabaseBrowser } from "./browser";

// A server action in another tab can replace the session cookie without emitting
// a browser auth event here. Recheck on return and let SSR rebuild the workspace.
export function useSessionSync(userId: string | null) {
  useEffect(() => {
    if (!userId) return;
    const { auth } = getSupabaseBrowser();
    let disposed = false;
    let checking = false;
    let hadSession = false;

    function reconcile(current: string | undefined) {
      if (disposed) return;
      if (current === userId) {
        hadSession = true;
      } else if (current || hadSession) {
        disposed = true;
        window.location.reload();
      }
    }

    const { data } = auth.onAuthStateChange((event, session) => {
      if (session || event === "SIGNED_OUT") reconcile(session?.user.id);
    });
    async function recheck() {
      if (disposed || checking || document.hidden) return;
      checking = true;
      try {
        const { data, error } = await auth.getSession();
        if (!error) reconcile(data.session?.user.id);
      } finally {
        checking = false;
      }
    }

    window.addEventListener("focus", recheck);
    window.addEventListener("pageshow", recheck);
    document.addEventListener("visibilitychange", recheck);
    return () => {
      disposed = true;
      data.subscription.unsubscribe();
      window.removeEventListener("focus", recheck);
      window.removeEventListener("pageshow", recheck);
      document.removeEventListener("visibilitychange", recheck);
    };
  }, [userId]);
}
