"use client";

import { LoaderCircle } from "lucide-react";
import { useFormStatus } from "react-dom";
import { Button } from "@/components/ui/button";

export function GoogleSignInButton({ label = "Đăng nhập bằng Google" }: { label?: string }) {
  const { pending } = useFormStatus();
  return (
    <Button type="submit" variant="outline" disabled={pending} className="h-11 w-full justify-center gap-2.5 rounded-lg px-3 text-[15px] font-semibold">
      {pending ? <LoaderCircle className="animate-spin" aria-hidden="true" /> : (
        <span className="grid size-5 place-items-center rounded border border-border bg-background text-xs font-bold text-primary" aria-hidden="true">G</span>
      )}
      {pending ? "Đang chuyển tới Google…" : label}
    </Button>
  );
}
