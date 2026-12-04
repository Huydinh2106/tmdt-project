"use client";

import { LoaderCircle, MailCheck } from "lucide-react";
import { useActionState } from "react";
import { Button } from "@/components/ui/button";
import { EmailField, FormAlert, inlineLinkClass, submitClass } from "./form-fields";
import { requestPasswordReset, type ResetRequestState } from "./password-actions";

export function ForgotPasswordForm({ linkExpired = false }: { linkExpired?: boolean }) {
  const [state, action, pending] = useActionState(requestPasswordReset, { email: "" } satisfies ResetRequestState);

  if (state.sent) {
    return (
      <div className="space-y-3">
        <div className="flex gap-3 rounded-lg bg-muted/60 p-3.5 text-sm leading-relaxed">
          <MailCheck size={18} className="mt-0.5 shrink-0 text-primary" aria-hidden="true" />
          <p role="status">
            Nếu <strong className="font-semibold">{state.email}</strong> có tài khoản, chúng tôi đã gửi link đặt lại mật khẩu.
            Mở email và bấm link để đặt mật khẩu mới.
          </p>
        </div>
        <form action={action}>
          <input type="hidden" name="email" value={state.email} />
          <button type="submit" disabled={pending} className={`text-[13px] ${inlineLinkClass}`}>
            {pending ? "Đang gửi…" : "Gửi lại link"}
          </button>
        </form>
      </div>
    );
  }

  return (
    <form action={action} className="space-y-4" aria-busy={pending} noValidate>
      <EmailField defaultValue={state.email} readOnly={pending} error={state.fields?.email} />
      <FormAlert message={state.error ?? (linkExpired ? "Link đặt lại mật khẩu đã hết hạn hoặc đã được dùng. Hãy gửi link mới." : null)} />
      <Button type="submit" disabled={pending} className={submitClass}>
        {pending && <LoaderCircle className="animate-spin" aria-hidden="true" />}
        {pending ? "Đang gửi…" : "Gửi link đặt lại"}
      </Button>
    </form>
  );
}
