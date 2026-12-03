"use client";

import { LoaderCircle, Mail, ShieldCheck } from "lucide-react";
import { useActionState, useEffect, useRef } from "react";
import { Button } from "@/components/ui/button";
import { signInWithEmailCode, type LoginState } from "./actions";

const initialState: LoginState = { step: "email", email: "" };
const inputClass = "h-12 w-full rounded-xl border border-border bg-background outline-none transition focus:border-primary focus:ring-2 focus:ring-primary/15 disabled:bg-muted";

export function LoginForm() {
  const [state, action, pending] = useActionState(signInWithEmailCode, initialState);
  const codeInput = useRef<HTMLInputElement>(null);
  const enteringCode = state.step === "code";

  useEffect(() => {
    if (enteringCode) codeInput.current?.focus();
  }, [enteringCode]);

  return (
    <div>
      <p id="login-hint" className="mb-6 break-words text-sm leading-relaxed text-muted-foreground">
        {enteringCode ? (
          <>Kiểm tra hộp thư <strong className="font-semibold text-foreground">{state.email}</strong> để lấy mã đăng nhập.</>
        ) : "Nhập email của bạn để nhận mã đăng nhập."}
      </p>
      <form action={action} className="space-y-4" aria-busy={pending}>
        <input type="hidden" name="intent" value={enteringCode ? "verify" : "send"} />
        {enteringCode ? (
          <label className="grid gap-2 text-sm font-semibold">
            Mã xác thực
            <input
              ref={codeInput}
              name="code"
              type="text"
              inputMode="numeric"
              autoComplete="one-time-code"
              pattern="[0-9]{6}"
              title="Nhập đủ 6 chữ số"
              maxLength={6}
              placeholder="000000"
              required
              readOnly={pending}
              aria-describedby="login-hint"
              className={`${inputClass} px-4 text-center text-xl font-semibold tracking-[0.45em] tabular-nums`}
            />
          </label>
        ) : (
          <label className="grid gap-2 text-sm font-semibold">
            Địa chỉ email
            <span className="relative">
              <Mail size={18} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
              <input
                key={state.email}
                name="email"
                type="email"
                autoComplete="email"
                defaultValue={state.email}
                maxLength={254}
                placeholder="ban@example.com"
                required
                readOnly={pending}
                aria-describedby="login-hint"
                className={`${inputClass} pl-11 pr-4 font-normal`}
              />
            </span>
          </label>
        )}
        {state.error && <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{state.error}</p>}
        {state.message && <p role="status" className="text-sm text-primary">{state.message}</p>}
        <Button type="submit" disabled={pending} className="h-12 w-full rounded-xl font-semibold">
          {pending ? <LoaderCircle className="animate-spin" aria-hidden="true" /> : enteringCode ? <ShieldCheck aria-hidden="true" /> : <Mail aria-hidden="true" />}
          {pending ? "Đang xử lý…" : enteringCode ? "Xác minh và đăng nhập" : "Gửi mã qua email"}
        </Button>
      </form>
      {enteringCode && (
        <div className="mt-3 flex flex-wrap items-center justify-between gap-1">
          <form action={action}>
            <input type="hidden" name="intent" value="edit" />
            <Button type="submit" variant="ghost" disabled={pending} className="-ml-2 px-2 text-muted-foreground">Đổi email</Button>
          </form>
          <form action={action}>
            <input type="hidden" name="intent" value="resend" />
            <Button type="submit" variant="ghost" disabled={pending} className="-mr-2 px-2 text-primary">Gửi lại mã</Button>
          </form>
        </div>
      )}
    </div>
  );
}
