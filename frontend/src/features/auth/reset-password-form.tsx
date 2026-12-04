"use client";

import { LoaderCircle } from "lucide-react";
import Link from "next/link";
import { useActionState } from "react";
import { Button } from "@/components/ui/button";
import { FormAlert, PasswordField, passwordHint, submitClass } from "./form-fields";
import { updatePassword, type NewPasswordState } from "./password-actions";

export function ResetPasswordForm({ email }: { email: string | null }) {
  const [state, action, pending] = useActionState(updatePassword, {} satisfies NewPasswordState);

  return (
    <form action={action} className="space-y-4" aria-busy={pending} noValidate>
      {/* Gợi ý cho trình quản lý mật khẩu biết mật khẩu mới thuộc tài khoản nào. */}
      {email && <input type="email" name="username" autoComplete="username" value={email} readOnly hidden />}
      <PasswordField label="Mật khẩu mới" autoComplete="new-password" strict readOnly={pending} error={state.fields?.password} hint={passwordHint} />
      <PasswordField name="confirmPassword" label="Nhập lại mật khẩu mới" autoComplete="new-password" strict readOnly={pending} error={state.fields?.confirmPassword} />
      <FormAlert message={state.error} action={state.expired && (
        <Link href="/forgot-password?error=link_expired" className="font-semibold underline underline-offset-2">Gửi link mới</Link>
      )} />
      <Button type="submit" disabled={pending} className={submitClass}>
        {pending && <LoaderCircle className="animate-spin" aria-hidden="true" />}
        {pending ? "Đang lưu…" : "Lưu mật khẩu mới"}
      </Button>
    </form>
  );
}
