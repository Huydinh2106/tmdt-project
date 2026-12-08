"use client";

import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import { ChevronDownIcon, UserIcon } from "@/components/icons";
import styles from "./workspace-hub.module.css";

export function displayUserName(email: string | null): string {
  if (!email) return "Tài khoản";
  const local = email.split("@")[0]?.trim() ?? "";
  return local || email;
}

function userInitial(email: string | null): string | null {
  if (!email) return null;
  const ch = email.trim()[0];
  return ch ? ch.toUpperCase() : null;
}

export function HubAccountMenu({
  userEmail,
  preferDirectMap,
  onTogglePreferDirectMap,
  authAction,
}: {
  userEmail: string | null;
  preferDirectMap: boolean;
  onTogglePreferDirectMap: () => void;
  authAction: ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const wrapRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const popoverId = useId();
  const displayName = displayUserName(userEmail);
  const initial = userInitial(userEmail);

  useEffect(() => {
    if (!open) return;

    function onPointerDown(event: PointerEvent) {
      if (wrapRef.current && !wrapRef.current.contains(event.target as Node)) {
        setOpen(false);
      }
    }

    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setOpen(false);
        triggerRef.current?.focus();
      }
    }

    document.addEventListener("pointerdown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [open]);

  return (
    <div className={styles.accountWrap} ref={wrapRef}>
      <button
        ref={triggerRef}
        type="button"
        className={styles.accountTrigger}
        aria-expanded={open}
        aria-controls={popoverId}
        onClick={() => setOpen((prev) => !prev)}
      >
        <span className={styles.glassAvatar} aria-hidden="true">
          {initial ?? <UserIcon size={14} />}
        </span>
        <span className={styles.accountNameText}>{displayName}</span>
        <ChevronDownIcon size={14} style={{ color: "#516d81", flex: "none" }} />
      </button>

      {open && (
        <div id={popoverId} className={styles.accountPopover} role="dialog" aria-label="Tài khoản và tùy chọn">
          <div className={styles.accountPopoverHead}>
            <span className={styles.glassAvatar} aria-hidden="true">
              {initial ?? <UserIcon size={14} />}
            </span>
            <div className={styles.accountMeta}>
              <strong title={displayName}>{displayName}</strong>
              <small title={userEmail ?? undefined}>{userEmail ?? "Đã xác thực"}</small>
            </div>
          </div>

          <button
            type="button"
            role="switch"
            aria-checked={preferDirectMap}
            className={styles.prefRowBtn}
            onClick={onTogglePreferDirectMap}
          >
            <span className={styles.prefText}>
              <strong>Mở thẳng bản đồ lần sau</strong>
              <small>Chuyển thẳng tới bản đồ khi mở trang chủ</small>
            </span>
            <span className={styles.liquidSwitch} data-checked={preferDirectMap} aria-hidden="true">
              <span className={styles.liquidSwitchThumb} />
            </span>
          </button>

          <div className={styles.popoverSep} />

          {authAction}
        </div>
      )}
    </div>
  );
}
