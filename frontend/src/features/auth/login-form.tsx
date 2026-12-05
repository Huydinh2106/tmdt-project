"use client";

import Link from "next/link";
import { useActionState } from "react";
import { SpinnerIcon } from "@/components/icons";
import { Button } from "@/components/ui/button";
import { EmailField, FormAlert, inlineLinkClass, PasswordField, submitClass } from "./form-fields";
import { signInWithPassword, type PasswordLoginState } from "./password-actions";

export function LoginForm() {
  const [state, action, pending] = useActionState(signInWithPassword, { email: "" } satisfies PasswordLoginState);

  return (
    <form action={action} className="space-y-4" aria-busy={pending} noValidate>
      <EmailField defaultValue={state.email} readOnly={pending} error={state.fields?.email} />
      <PasswordField readOnly={pending} error={state.fields?.password}
        aside={<Link href="/forgot-password" className={inlineLinkClass}>Quên mật khẩu?</Link>} />
      <FormAlert message={state.error} action={state.unconfirmed && (
        <Link href={`/register?email=${encodeURIComponent(state.email)}`} className="font-semibold underline underline-offset-2">Gửi lại mã xác minh</Link>
      )} />
      <Button type="submit" disabled={pending} className={submitClass}>
        {pending && <SpinnerIcon size={16} className="animate-spin" />}
        {pending ? "Đang đăng nhập…" : "Đăng nhập"}
      </Button>
    </form>
  );
}
