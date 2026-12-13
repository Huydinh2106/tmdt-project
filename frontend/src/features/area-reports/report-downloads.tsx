"use client";

import { useQuery } from "@tanstack/react-query";
import { useEffect, useRef, useState } from "react";
import { createReportCsv, reportFilename, type ReportScope } from "./report";
import { getAreaReport } from "./repository";

export function ReportDownloads({ scope, userId, disabled }: {
  scope: ReportScope;
  userId: string;
  disabled?: boolean;
}) {
  const [format, setFormat] = useState<"pdf" | "csv" | null>(null);
  const [error, setError] = useState(false);
  const active = useRef(false);
  useEffect(() => {
    active.current = true;
    return () => { active.current = false; };
  }, []);
  const report = useQuery({
    queryKey: ["area-report", userId, scope],
    queryFn: ({ signal }) => getAreaReport(scope, signal),
    enabled: false,
    retry: false,
  });

  async function download(nextFormat: "pdf" | "csv") {
    setFormat(nextFormat);
    setError(false);
    try {
      const data = report.data ?? (await report.refetch({ throwOnError: true })).data;
      if (!data || !active.current) return;
      const blob = nextFormat === "csv" ? createReportCsv(data)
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
      if (active.current) setError(true);
    } finally {
      if (active.current) setFormat(null);
    }
  }

  return (
    <div>
      <div className="gis-quick-actions" aria-label="Xuất báo cáo" role="group" aria-busy={format !== null}>
        <button className="gis-neutral-button" type="button" disabled={disabled || format !== null} onClick={() => void download("pdf")}>
          Tải PDF
        </button>
        <button className="gis-neutral-button" type="button" disabled={disabled || format !== null} onClick={() => void download("csv")}>
          Tải CSV
        </button>
      </div>
      {format && <p className="gis-small-note" role="status">Đang tạo báo cáo…</p>}
      {error && <p className="gis-small-note" role="alert">Không tải được báo cáo. Vui lòng thử lại.</p>}
    </div>
  );
}
