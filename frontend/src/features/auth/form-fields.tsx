"use client";

import { IconLock } from "@tabler/icons-react";
import { useEffect, useId, useState, type InputHTMLAttributes, type ReactNode, type Ref } from "react";
import { AlertIcon, EyeIcon, SpinnerIcon, EyeOffIcon, ICON_STROKE, MailIcon, UserIcon, type AppIconComponent } from "@/components/icons";
import home from "@/features/home/home.module.css";
import { cn } from "@/lib/utils";
import styles from "./auth.module.css";
import { maxPasswordLength, minPasswordLength, resendCooldownSeconds } from "./password-rules";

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
      <label className={styles.label}>
        {label}
        {children(noteId, Boolean(error))}
      </label>
      {error ? (
        <p id={noteId} className={styles.fieldError}>
          <AlertIcon size={14} className="mt-px shrink-0" />
          <span>{error}</span>
        </p>
      ) : hint ? (
        <p id={noteId} className={styles.fieldHint}>{hint}</p>
      ) : null}
    </div>
  );
}

function IconInput({ icon: Icon, label, error, hint, ...props }: InputHTMLAttributes<HTMLInputElement> & {
  icon: AppIconComponent;
  label: string;
  error?: ReactNode;
  hint?: string;
}) {
  return (
    <Field label={label} error={error} hint={hint}>
      {(describedBy, invalid) => (
        <span className={styles.inputWrap}>
          <Icon size={17} className={styles.inputIcon} />
          <input {...props} aria-invalid={invalid || undefined} aria-describedby={describedBy} className={cn(styles.input, styles.withIcon)} />
        </span>
      )}
    </Field>
  );
}

type CommonProps = { defaultValue?: string; readOnly?: boolean; error?: ReactNode };

export function EmailField({ defaultValue, readOnly, error }: CommonProps) {
  return (
    <IconInput icon={MailIcon} label="Email" key={`email-${defaultValue}`} name="email" type="email" autoComplete="email"
      defaultValue={defaultValue} maxLength={254} placeholder="ban@example.com" required readOnly={readOnly} error={error} />
  );
}

export function NameField({ defaultValue, readOnly, error }: CommonProps) {
  return (
    <IconInput icon={UserIcon} label="Họ và tên" key={`name-${defaultValue}`} name="fullName" type="text" autoComplete="name"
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
      {aside && <div className={styles.asideLink}>{aside}</div>}
      <Field label={label} error={error} hint={hint}>
        {(describedBy, invalid) => (
          <span className={styles.inputWrap}>
            <IconLock size={17} stroke={ICON_STROKE} aria-hidden="true" className={styles.inputIcon} />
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
              className={cn(styles.input, styles.withIcon, styles.withEye)}
            />
            <button
              type="button"
              onClick={() => setVisible((value) => !value)}
              aria-label={visible ? "Ẩn mật khẩu" : "Hiện mật khẩu"}
              aria-pressed={visible}
              className={styles.eye}
            >
              {visible ? <EyeOffIcon size={17} /> : <EyeIcon size={17} />}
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
          className={cn(styles.input, styles.codeInput)}
        />
      )}
    </Field>
  );
}

/** Lỗi chung của cả form (không gắn với ô nào), hiển thị gọn một dòng. */
export function FormAlert({ message, action }: { message?: string | null; action?: ReactNode }) {
  if (!message) return null;
  return (
    <p role="alert" className={styles.alert}>
      <AlertIcon size={15} className="mt-px shrink-0" />
      <span>{message}{action && <> {action}</>}</span>
    </p>
  );
}

export function FormNotice({ message }: { message?: string }) {
  if (!message) return null;
  return <p role="status" className={styles.success}>{message}</p>;
}

export const inlineLinkClass = styles.link;

/** Nút gửi biểu mẫu: hiện vòng quay và đổi chữ khi đang xử lý. */
export function SubmitButton({ pending, label, pendingLabel }: { pending: boolean; label: string; pendingLabel: string }) {
  return (
    <button type="submit" disabled={pending} className={cn(home.btnPrimary, home.btnLg, styles.fullButton)}>
      {pending && <SpinnerIcon size={16} className="animate-spin" />}
      {pending ? pendingLabel : label}
    </button>
  );
}

function secondsLeft(sentAt: number | undefined) {
  if (!sentAt) return 0;
  return Math.max(0, Math.ceil((sentAt + resendCooldownSeconds * 1000 - Date.now()) / 1000));
}

/**
 * Nút "Gửi lại" có đếm ngược: khóa cho tới khi hết thời gian chờ kể từ lần gửi gần nhất,
 * để người dùng không bấm liên tục.
 */
export function ResendButton(props: { sentAt?: number; pending: boolean; label: string; className?: string }) {
  // Đổi key theo lần gửi để bộ đếm khởi động lại từ đầu.
  return <CountdownButton key={props.sentAt ?? 0} {...props} />;
}

function CountdownButton({ sentAt, pending, label, className }: { sentAt?: number; pending: boolean; label: string; className?: string }) {
  const [left, setLeft] = useState(() => secondsLeft(sentAt));

  useEffect(() => {
    if (left === 0) return;
    const timer = window.setTimeout(() => setLeft(secondsLeft(sentAt)), 1000);
    return () => window.clearTimeout(timer);
  }, [left, sentAt]);

  const waiting = left > 0;
  return (
    <button
      type="submit"
      disabled={pending || waiting}
      aria-live="polite"
      className={cn("py-1 tabular-nums", styles.link, waiting && styles.linkMuted, className)}
    >
      {pending ? "Đang gửi…" : waiting ? `${label} sau ${left} giây` : label}
    </button>
  );
}
