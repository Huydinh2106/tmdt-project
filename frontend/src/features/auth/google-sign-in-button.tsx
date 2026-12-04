"use client";

import { LoaderCircle } from "lucide-react";
import { useFormStatus } from "react-dom";
import { Button } from "@/components/ui/button";

export function GoogleSignInButton() {
  const { pending } = useFormStatus();
  return (
    <Button type="submit" variant="outline" disabled={pending} className="h-12 w-full justify-center gap-2.5 rounded-xl px-3 font-semibold">
      {pending ? <LoaderCircle className="animate-spin" aria-hidden="true" /> : (
        <span className="grid size-6 place-items-center rounded-md border border-border bg-background text-sm font-bold text-primary" aria-hidden="true">G</span>
      )}
      {pending ? "Đang chuyển tới Google…" : "Đăng nhập bằng Google"}
    </Button>
  );
}
