"use client";

import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import { ChevronDownIcon, UserIcon } from "@/components/icons";

function userDisplayName(email: string | null): string {
  if (!email) return "Tài khoản";
  const local = email.split("@")[0]?.trim() ?? "";
  return local || email;
}

function userInitial(email: string | null): string | null {
  if (!email) return null;
  const trimmed = email.trim();
  return trimmed ? trimmed[0]!.toUpperCase() : null;
}

type AccountMenuProps = {
  userEmail: string | null;
  authAction: ReactNode;
  placement?: "header" | "rail";
};

export function AccountMenu({ userEmail, authAction, placement = "rail" }: AccountMenuProps) {
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const popoverId = useId();

  const displayName = userDisplayName(userEmail);
  const initial = userInitial(userEmail);

  useEffect(() => {
    if (!open) return;

    function onPointerDown(event: PointerEvent) {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setOpen(false);
      }
    }

    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        event.preventDefault();
        setOpen(false);
        triggerRef.current?.focus();
      }
    }

    function onFocusIn(event: FocusEvent) {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setOpen(false);
      }
    }

    document.addEventListener("pointerdown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    document.addEventListener("focusin", onFocusIn);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
      document.removeEventListener("focusin", onFocusIn);
    };
  }, [open]);

  const isRail = placement === "rail";

  return (
    <div className="gis-account-menu" data-placement={placement} ref={containerRef}>
      <button
        ref={triggerRef}
        type="button"
        className={isRail ? "gis-rail-account-trigger" : "gis-account-trigger"}
        data-open={open}
        aria-expanded={open}
        aria-controls={popoverId}
        aria-label={userEmail ? `Tài khoản ${userEmail}` : "Tài khoản"}
        title={userEmail ?? "Tài khoản"}
        onClick={() => setOpen((prev) => !prev)}
      >
        <span className="gis-avatar" aria-hidden="true">
          {initial ?? <UserIcon size={isRail ? 16 : 14} />}
        </span>
        {isRail ? (
          <span className="gis-rail-label">Tài khoản</span>
        ) : (
          <ChevronDownIcon size={14} className="gis-account-chevron" />
        )}
      </button>

      {open && (
        <div
          id={popoverId}
          className="gis-account-popover"
          data-placement={placement}
          aria-label="Thông tin tài khoản"
        >
          <div className="gis-account-popover-header">
            <span className="gis-avatar gis-avatar-popover" aria-hidden="true">
              {initial ?? <UserIcon size={15} />}
            </span>
            <div className="gis-account-popover-meta">
              <strong title={displayName}>{displayName}</strong>
              <small title={userEmail ?? undefined}>{userEmail ?? "Đã đăng nhập"}</small>
            </div>
          </div>

          <div className="gis-account-popover-actions">{authAction}</div>
        </div>
      )}
    </div>
  );
}
