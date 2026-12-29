"use client";

import { useFormStatus } from "react-dom";
import { GoogleMarkIcon, SpinnerIcon } from "@/components/icons";
import home from "@/features/home/home.module.css";
import { cn } from "@/lib/utils";
import styles from "./auth.module.css";

export function GoogleSignInButton({ label = "Đăng nhập bằng Google" }: { label?: string }) {
  const { pending } = useFormStatus();
  return (
    <button type="submit" disabled={pending} className={cn(home.btnSecondary, home.btnLg, styles.fullButton)}>
      {pending ? <SpinnerIcon size={16} className="animate-spin" /> : <GoogleMarkIcon size={16} className="text-foreground/80" />}
      {pending ? "Đang chuyển tới Google…" : label}
    </button>
  );
}
