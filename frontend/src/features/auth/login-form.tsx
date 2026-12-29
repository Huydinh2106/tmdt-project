"use client";

import Link from "next/link";
import { useActionState } from "react";
import { EmailField, FormAlert, inlineLinkClass, PasswordField, SubmitButton } from "./form-fields";
import styles from "./auth.module.css";
import { signInWithPassword, type PasswordLoginState } from "./password-actions";

export function LoginForm() {
  const [state, action, pending] = useActionState(signInWithPassword, { email: "" } satisfies PasswordLoginState);

  return (
    <form action={action} className="space-y-4" aria-busy={pending} noValidate>
      <EmailField defaultValue={state.email} readOnly={pending} error={state.fields?.email} />
      <PasswordField readOnly={pending} error={state.fields?.password}
        aside={<Link href="/forgot-password" className={inlineLinkClass}>Quên mật khẩu?</Link>} />
      <FormAlert message={state.error} action={state.unconfirmed && (
        <Link href={`/register?email=${encodeURIComponent(state.email)}`} className={styles.link}>Gửi lại mã xác minh</Link>
      )} />
      <SubmitButton pending={pending} label="Đăng nhập" pendingLabel="Đang đăng nhập…" />
    </form>
  );
}
