"use client";

import { useActionState } from "react";
import { Button } from "@/components/ui/button";
import { signIn } from "./actions";

export function LoginForm() {
  const [state, action, pending] = useActionState(signIn, { error: null });
  const inputClass = "h-10 w-full rounded-md border border-border px-3 outline-offset-2 focus-visible:outline-primary";

  return (
    <form action={action} className="mt-6 space-y-4">
      <label className="grid gap-2 text-sm font-medium">
        Email
        <input name="email" type="email" autoComplete="email" required className={inputClass} />
      </label>
      <label className="grid gap-2 text-sm font-medium">
        Mật khẩu
        <input name="password" type="password" autoComplete="current-password" required className={inputClass} />
      </label>
      {state.error && <p role="alert" className="text-sm text-red-700">{state.error}</p>}
      <Button type="submit" disabled={pending} className="w-full">{pending ? "Đang đăng nhập…" : "Đăng nhập"}</Button>
    </form>
  );
}
