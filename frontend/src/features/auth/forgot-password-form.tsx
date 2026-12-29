"use client";

import { useActionState } from "react";
import { MailIcon } from "@/components/icons";
import { EmailField, FormAlert, ResendButton, SubmitButton } from "./form-fields";
import { requestPasswordReset, type ResetRequestState } from "./password-actions";

export function ForgotPasswordForm({ linkExpired = false }: { linkExpired?: boolean }) {
  const [state, action, pending] = useActionState(requestPasswordReset, { email: "" } satisfies ResetRequestState);

  if (state.sent) {
    return (
      <div className="space-y-3">
        <div className="flex gap-3 rounded-2xl border border-[rgba(8,135,106,0.2)] bg-[rgba(8,135,106,0.06)] p-4 text-sm leading-relaxed">
          <MailIcon size={18} className="mt-0.5 shrink-0 text-[#08876a]" />
          <p role="status">
            Nếu <strong className="font-semibold">{state.email}</strong> có tài khoản, chúng tôi đã gửi link đặt lại mật khẩu.
            Mở email và bấm link để đặt mật khẩu mới.
          </p>
        </div>
        <FormAlert message={state.error} />
        <form action={action}>
          <input type="hidden" name="email" value={state.email} />
          <ResendButton sentAt={state.sentAt} pending={pending} label="Gửi lại link" className="text-[13px]" />
        </form>
      </div>
    );
  }

  return (
    <form action={action} className="space-y-4" aria-busy={pending} noValidate>
      <EmailField defaultValue={state.email} readOnly={pending} error={state.fields?.email} />
      <FormAlert message={state.error ?? (linkExpired ? "Link đặt lại mật khẩu đã hết hạn hoặc đã được dùng. Hãy gửi link mới." : null)} />
      <SubmitButton pending={pending} label="Gửi link đặt lại" pendingLabel="Đang gửi…" />
    </form>
  );
}
