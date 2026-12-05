"use client";

import { useFormStatus } from "react-dom";
import { LogoutIcon, SpinnerIcon } from "@/components/icons";

export function SignOutButton() {
  const { pending } = useFormStatus();
  return (
    <button
      type="submit"
      className="gis-auth-logout"
      disabled={pending}
      aria-label={pending ? "Đang đăng xuất" : "Đăng xuất"}
    >
      {pending ? <SpinnerIcon size={15} className="gis-spin" /> : <LogoutIcon size={15} />}
      <span>{pending ? "Đang đăng xuất…" : "Đăng xuất"}</span>
    </button>
  );
}
