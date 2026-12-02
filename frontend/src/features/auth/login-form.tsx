"use client";

import { useActionState } from "react";
import { Button } from "@/components/ui/button";
import { signIn, type LoginState } from "./actions";

const initialState: LoginState = { step: "email", email: "", error: null, notice: null };

export function LoginForm() {
  const [state, action, pending] = useActionState(signIn, initialState);
  const inputClass = "h-10 w-full rounded-md border border-border px-3 outline-offset-2 focus-visible:outline-primary";

  if (state.step === "email") {
    return (
      <form action={action} className="mt-6 space-y-4">
        <p className="text-sm leading-relaxed text-muted-foreground">Nhập email được cấp quyền. Chúng tôi sẽ gửi mã đăng nhập dùng một lần.</p>
        <label className="grid gap-2 text-sm font-medium">
          Email
          <input name="email" type="email" autoComplete="email" required defaultValue={state.email} className={inputClass} />
        </label>
        {state.error && <p role="alert" className="text-sm text-red-700">{state.error}</p>}
        <Button type="submit" name="intent" value="send" disabled={pending} className="w-full">
          {pending ? "Đang gửi mã…" : "Gửi mã đăng nhập"}
        </Button>
      </form>
    );
  }

  return (
    <form action={action} className="mt-6 space-y-4">
      {state.notice && <p role="status" className="text-sm leading-relaxed text-muted-foreground">{state.notice}</p>}
      <label className="grid gap-2 text-sm font-medium">
        Mã đăng nhập
        <input name="token" inputMode="numeric" autoComplete="one-time-code" pattern="[0-9 ]{6,12}" maxLength={12}
          required autoFocus placeholder="123456" className={`${inputClass} tracking-[0.3em]`} />
      </label>
      {state.error && <p role="alert" className="text-sm text-red-700">{state.error}</p>}
      <Button type="submit" name="intent" value="verify" disabled={pending} className="w-full">
        {pending ? "Đang xác minh…" : "Đăng nhập"}
      </Button>
      <div className="flex flex-wrap justify-between gap-2">
        <Button type="submit" variant="ghost" name="intent" value="resend" formNoValidate disabled={pending}>Gửi lại mã</Button>
        <Button type="submit" variant="ghost" name="intent" value="change-email" formNoValidate disabled={pending}>Đổi email</Button>
      </div>
    </form>
  );
}
