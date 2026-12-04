"use client";

import { CircleAlert, Eye, EyeOff, LockKeyhole, Mail, UserRound, type LucideIcon } from "lucide-react";
import { useId, useState, type InputHTMLAttributes, type ReactNode, type Ref } from "react";
import { cn } from "@/lib/utils";
import { maxPasswordLength, minPasswordLength } from "./password-rules";

const inputBase = "h-11 w-full rounded-lg border bg-background text-[15px] outline-none transition placeholder:text-muted-foreground/70 focus:ring-2 read-only:bg-muted/40";
const inputTone = (invalid: boolean) => invalid
  ? "border-red-400 focus:border-red-500 focus:ring-red-500/15"
  : "border-border focus:border-primary focus:ring-primary/15";

/** Nhãn + ô nhập + dòng gợi ý hoặc lỗi riêng của ô đó. */
function Field({ label, error, hint, children }: {
  label: string;
  error?: ReactNode;
  hint?: string;
  children: (describedBy: string | undefined, invalid: boolean) => ReactNode;
}) {
  const id = useId();
  const noteId = error || hint ? `${id}-note` : undefined;
  return (
    <div className="grid gap-1.5">
      <label className="grid gap-1.5 text-[13px] font-semibold text-foreground/90">
        {label}
        {children(noteId, Boolean(error))}
      </label>
      {error ? (
        <p id={noteId} className="flex items-start gap-1.5 text-[13px] leading-snug text-red-600">
          <CircleAlert size={14} className="mt-px shrink-0" aria-hidden="true" />
          <span>{error}</span>
        </p>
      ) : hint ? (
        <p id={noteId} className="text-xs text-muted-foreground">{hint}</p>
      ) : null}
    </div>
  );
}

function IconInput({ icon: Icon, label, error, hint, ...props }: InputHTMLAttributes<HTMLInputElement> & {
  icon: LucideIcon;
  label: string;
  error?: ReactNode;
  hint?: string;
}) {
  return (
    <Field label={label} error={error} hint={hint}>
      {(describedBy, invalid) => (
        <span className="relative">
          <Icon size={17} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
          <input {...props} aria-invalid={invalid || undefined} aria-describedby={describedBy} className={cn(inputBase, inputTone(invalid), "pl-10 pr-3 font-normal")} />
        </span>
      )}
    </Field>
  );
}

type CommonProps = { defaultValue?: string; readOnly?: boolean; error?: ReactNode };

export function EmailField({ defaultValue, readOnly, error }: CommonProps) {
  return (
    <IconInput icon={Mail} label="Email" key={`email-${defaultValue}`} name="email" type="email" autoComplete="email"
      defaultValue={defaultValue} maxLength={254} placeholder="ban@example.com" required readOnly={readOnly} error={error} />
  );
}

export function NameField({ defaultValue, readOnly, error }: CommonProps) {
  return (
    <IconInput icon={UserRound} label="Họ và tên" key={`name-${defaultValue}`} name="fullName" type="text" autoComplete="name"
      defaultValue={defaultValue} minLength={2} maxLength={80} placeholder="Nguyễn Văn A" required readOnly={readOnly} error={error} />
  );
}

export function PasswordField({ name = "password", label = "Mật khẩu", autoComplete = "current-password", strict = false, readOnly, error, hint, aside }: {
  name?: string;
  label?: string;
  autoComplete?: "current-password" | "new-password";
  strict?: boolean;
  readOnly?: boolean;
  error?: string;
  hint?: string;
  aside?: ReactNode;
}) {
  const [visible, setVisible] = useState(false);
  return (
    <div className="relative">
      {aside && <div className="absolute right-0 top-0 text-[13px]">{aside}</div>}
      <Field label={label} error={error} hint={hint}>
        {(describedBy, invalid) => (
          <span className="relative">
            <LockKeyhole size={17} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
            <input
              name={name}
              type={visible ? "text" : "password"}
              autoComplete={autoComplete}
              minLength={strict ? minPasswordLength : undefined}
              maxLength={maxPasswordLength}
              required
              readOnly={readOnly}
              aria-invalid={invalid || undefined}
              aria-describedby={describedBy}
              className={cn(inputBase, inputTone(invalid), "pl-10 pr-11 font-normal")}
            />
            <button
              type="button"
              onClick={() => setVisible((value) => !value)}
              aria-label={visible ? "Ẩn mật khẩu" : "Hiện mật khẩu"}
              aria-pressed={visible}
              className="absolute right-1.5 top-1/2 grid size-8 -translate-y-1/2 place-items-center rounded-md text-muted-foreground hover:bg-muted hover:text-foreground focus-visible:outline-2 focus-visible:outline-primary"
            >
              {visible ? <EyeOff size={17} aria-hidden="true" /> : <Eye size={17} aria-hidden="true" />}
            </button>
          </span>
        )}
      </Field>
    </div>
  );
}

export const passwordHint = `Tối thiểu ${minPasswordLength} ký tự, có chữ và số.`;

export function CodeField({ inputRef, readOnly, error }: { inputRef?: Ref<HTMLInputElement>; readOnly?: boolean; error?: string }) {
  return (
    <Field label="Mã xác minh" error={error}>
      {(describedBy, invalid) => (
        <input
          ref={inputRef}
          name="code"
          type="text"
          inputMode="numeric"
          autoComplete="one-time-code"
          pattern="[0-9]{6,10}"
          title="Nhập các chữ số trong email"
          maxLength={10}
          placeholder="000000"
          required
          readOnly={readOnly}
          aria-invalid={invalid || undefined}
          aria-describedby={describedBy}
          className={cn(inputBase, inputTone(invalid), "px-3 text-center text-lg font-semibold tracking-[0.4em] tabular-nums")}
        />
      )}
    </Field>
  );
}

/** Lỗi chung của cả form (không gắn với ô nào), hiển thị gọn một dòng. */
export function FormAlert({ message, action }: { message?: string | null; action?: ReactNode }) {
  if (!message) return null;
  return (
    <p role="alert" className="flex items-start gap-2 rounded-lg border border-red-200 bg-red-50/70 px-3 py-2 text-[13px] leading-snug text-red-700">
      <CircleAlert size={15} className="mt-px shrink-0" aria-hidden="true" />
      <span>{message}{action && <> {action}</>}</span>
    </p>
  );
}

export function FormNotice({ message }: { message?: string }) {
  if (!message) return null;
  return <p role="status" className="text-[13px] text-primary">{message}</p>;
}

export const submitClass = "h-11 w-full rounded-lg text-[15px] font-semibold";
export const inlineLinkClass = "font-semibold text-primary underline-offset-2 hover:underline";
