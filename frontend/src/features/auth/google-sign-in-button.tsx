"use client";

import { useFormStatus } from "react-dom";
import { GoogleMarkIcon, SpinnerIcon } from "@/components/icons";
import { Button } from "@/components/ui/button";

export function GoogleSignInButton() {
  const { pending } = useFormStatus();
  return (
    <Button type="submit" variant="outline" disabled={pending} className="h-11 w-full justify-center gap-2.5 rounded-xl px-3 font-semibold">
      {pending ? <SpinnerIcon size={16} className="animate-spin" /> : (
        <GoogleMarkIcon size={16} className="text-foreground/80" />
      )}
      {pending ? "Đang chuyển tới Google…" : "Đăng nhập bằng Google"}
    </Button>
  );
}
