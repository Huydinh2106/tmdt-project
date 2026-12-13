"use client";

import { useQuery } from "@tanstack/react-query";
import { useEffect, useId, useRef, useState } from "react";
import { ChevronDownIcon, DownloadIcon, SpinnerIcon, TableIcon } from "@/components/icons";
import { createReportCsv, reportFilename, type ReportScope } from "./report";
import styles from "./report-downloads.module.css";
import { getAreaReport } from "./repository";

export function ReportDownloads({
  scope,
  userId,
  disabled,
  variant = "buttons",
  onErrorChange,
}: {
  scope: ReportScope;
  userId: string;
  disabled?: boolean;
  variant?: "buttons" | "menu";
  onErrorChange?: (hasError: boolean) => void;
}) {
  const [format, setFormat] = useState<"pdf" | "csv" | null>(null);
  const [error, setError] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const active = useRef(false);
  const menuWrapRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const menuId = useId();

  useEffect(() => {
    active.current = true;
    return () => {
      active.current = false;
    };
  }, []);

  useEffect(() => {
    if (!menuOpen) return;

    function onPointerDown(event: PointerEvent) {
      if (menuWrapRef.current && !menuWrapRef.current.contains(event.target as Node)) {
        setMenuOpen(false);
      }
    }

    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        event.preventDefault();
        setMenuOpen(false);
        triggerRef.current?.focus();
      }
    }

    document.addEventListener("pointerdown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [menuOpen]);

  const report = useQuery({
    queryKey: ["area-report", userId, scope],
    queryFn: ({ signal }) => getAreaReport(scope, signal),
    enabled: false,
    retry: false,
  });

  async function download(nextFormat: "pdf" | "csv") {
    setFormat(nextFormat);
    setError(false);
    setMenuOpen(false);
    onErrorChange?.(false);
    try {
      const data = report.data ?? (await report.refetch({ throwOnError: true })).data;
      if (!data || !active.current) return;
      const blob =
        nextFormat === "csv"
          ? createReportCsv(data)
          : await (await import("./report-pdf")).createReportPdf(data);
      if (!active.current) return;
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = `${reportFilename(data)}.${nextFormat}`;
      document.body.append(link);
      link.click();
      link.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch {
      if (active.current) {
        setError(true);
        onErrorChange?.(true);
      }
    } finally {
      if (active.current) setFormat(null);
    }
  }

  if (variant === "menu") {
    const busy = format !== null;
    return (
      <div className={styles.menuWrap} ref={menuWrapRef}>
        <button
          ref={triggerRef}
          type="button"
          className={styles.menuTrigger}
          disabled={disabled || busy}
          aria-haspopup="menu"
          aria-expanded={menuOpen}
          aria-controls={menuId}
          aria-busy={busy}
          title="Xuất báo cáo địa bàn đang chọn"
          onClick={() => setMenuOpen((prev) => !prev)}
        >
          {busy ? <SpinnerIcon size={11} className={styles.spin} /> : <DownloadIcon size={11} />}
          <span>{busy ? "Đang xuất…" : "Xuất"}</span>
          {!busy && <ChevronDownIcon size={10} />}
        </button>

        {menuOpen && (
          <div id={menuId} className={styles.menuPopover} role="menu" aria-label="Chọn định dạng báo cáo">
            <button
              type="button"
              role="menuitem"
              className={styles.menuItem}
              disabled={disabled || busy}
              onClick={() => void download("pdf")}
            >
              <DownloadIcon size={13} />
              <span>Tải báo cáo PDF</span>
            </button>
            <button
              type="button"
              role="menuitem"
              className={styles.menuItem}
              disabled={disabled || busy}
              onClick={() => void download("csv")}
            >
              <TableIcon size={13} />
              <span>Tải dữ liệu CSV</span>
            </button>
            {error && !onErrorChange && (
              <p className={styles.menuError} role="alert">
                Không tải được báo cáo. Vui lòng thử lại.
              </p>
            )}
          </div>
        )}
      </div>
    );
  }

  return (
    <div>
      <div className="gis-quick-actions" aria-label="Xuất báo cáo" role="group" aria-busy={format !== null}>
        <button
          className="gis-neutral-button"
          type="button"
          disabled={disabled || format !== null}
          onClick={() => void download("pdf")}
        >
          <DownloadIcon size={13} />
          <span>Tải PDF</span>
        </button>
        <button
          className="gis-neutral-button"
          type="button"
          disabled={disabled || format !== null}
          onClick={() => void download("csv")}
        >
          <TableIcon size={13} />
          <span>Tải CSV</span>
        </button>
      </div>
      {format && (
        <p className="gis-small-note" role="status">
          Đang tạo báo cáo…
        </p>
      )}
      {error && (
        <p className="gis-small-note" role="alert">
          Không tải được báo cáo. Vui lòng thử lại.
        </p>
      )}
    </div>
  );
}
