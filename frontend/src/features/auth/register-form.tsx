"use client";

import { LoaderCircle } from "lucide-react";
import Link from "next/link";
import { useActionState, useEffect, useRef } from "react";
import { Button } from "@/components/ui/button";
import { CodeField, EmailField, FormAlert, FormNotice, inlineLinkClass, NameField, PasswordField, passwordHint, submitClass } from "./form-fields";
import { registerWithPassword, type RegisterState } from "./password-actions";

export function RegisterForm({ defaultEmail = "" }: { defaultEmail?: string }) {
  const [state, action, pending] = useActionState(registerWithPassword, { step: "details", email: defaultEmail, fullName: "" } satisfies RegisterState);
  const codeInput = useRef<HTMLInputElement>(null);
  const enteringCode = state.step === "code";

  useEffect(() => {
    if (enteringCode) codeInput.current?.focus();
  }, [enteringCode]);

  if (enteringCode) {
    return (
      <div>
        <p className="-mt-2 mb-5 break-words text-sm leading-relaxed text-muted-foreground">
          Nhập mã vừa gửi tới <strong className="font-semibold text-foreground">{state.email}</strong> để xác minh email.
        </p>
        <form action={action} className="space-y-4" aria-busy={pending} noValidate>
          <input type="hidden" name="intent" value="verify" />
          <CodeField inputRef={codeInput} readOnly={pending} error={state.fields?.code} />
          <FormAlert message={state.error} />
          <FormNotice message={state.message} />
          <Button type="submit" disabled={pending} className={submitClass}>
            {pending && <LoaderCircle className="animate-spin" aria-hidden="true" />}
            {pending ? "Đang xác minh…" : "Xác minh email"}
          </Button>
        </form>
        <div className="mt-2 flex items-center justify-between text-[13px]">
          <form action={action}>
            <input type="hidden" name="intent" value="edit" />
            <button type="submit" disabled={pending} className="py-1 text-muted-foreground hover:text-foreground">Sửa thông tin</button>
          </form>
          <form action={action}>
            <input type="hidden" name="intent" value="resend" />
            <button type="submit" disabled={pending} className={`py-1 ${inlineLinkClass}`}>Gửi lại mã</button>
          </form>
        </div>
      </div>
    );
  }

  return (
    <form action={action} className="space-y-4" aria-busy={pending} noValidate>
      <input type="hidden" name="intent" value="register" />
      <NameField defaultValue={state.fullName} readOnly={pending} error={state.fields?.fullName} />
      <EmailField defaultValue={state.email} readOnly={pending} error={state.alreadyRegistered
        ? <>Email này đã có tài khoản. <Link href="/login" className="font-semibold underline underline-offset-2">Đăng nhập</Link></>
        : state.fields?.email} />
      <PasswordField autoComplete="new-password" strict readOnly={pending} error={state.fields?.password} hint={passwordHint} />
      <PasswordField name="confirmPassword" label="Nhập lại mật khẩu" autoComplete="new-password" strict readOnly={pending} error={state.fields?.confirmPassword} />
      <FormAlert message={state.error} />
      <Button type="submit" disabled={pending} className={submitClass}>
        {pending && <LoaderCircle className="animate-spin" aria-hidden="true" />}
        {pending ? "Đang tạo tài khoản…" : "Tạo tài khoản"}
      </Button>
    </form>
  );
}
