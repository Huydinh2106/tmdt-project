"use client";

import { useFormStatus } from "react-dom";
import { GoogleMarkIcon, SpinnerIcon } from "@/components/icons";
import { Button } from "@/components/ui/button";

export function GoogleSignInButton({ label = "Đăng nhập bằng Google" }: { label?: string }) {
  const { pending } = useFormStatus();
  return (
    <Button type="submit" variant="outline" disabled={pending} className="h-11 w-full justify-center gap-2.5 rounded-lg px-3 text-[15px] font-semibold">
      {pending ? <SpinnerIcon size={16} className="animate-spin" /> : <GoogleMarkIcon size={16} className="text-foreground/80" />}
      {pending ? "Đang chuyển tới Google…" : label}
    </Button>
  );
}
