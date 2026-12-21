"use client";

import { useEffect, useId, useMemo, useState } from "react";
import { createPortal } from "react-dom";
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import {
  ArrowDownIcon,
  ArrowUpIcon,
  ChartBarIcon,
  ChartDonutIcon,
  CloseIcon,
  DownloadIcon,
  FocusIcon,
  MaximizeIcon,
  TableIcon,
  TrendingUpIcon,
} from "@/components/icons";
import { useResearch } from "@/features/market-research/store";
import type {
  AiChartDatum,
  AiChartSeries,
  AiChartSeriesKey,
  AiTableColumn,
  AiTableRow,
  AiVisualBlock,
  AiVisualTone,
  MapAiAction,
} from "./types";

const VI_INT = new Intl.NumberFormat("vi-VN", { maximumFractionDigits: 0 });
const VI_DEC1 = new Intl.NumberFormat("vi-VN", { maximumFractionDigits: 1 });
const VI_DEC2 = new Intl.NumberFormat("vi-VN", { maximumFractionDigits: 2 });

const TONE_HEX: Record<AiVisualTone, string> = {
  accent: "#1d1d1f",
  blue: "#3c5f8a",
  amber: "#9b6b3e",
  coral: "#9c4d42",
  slate: "#5a626b",
  neutral: "#6b727a",
};

const PALETTE_HEX = ["#1d1d1f", "#0f6b5e", "#476c9b", "#9b6b3e", "#6b7280", "#8b5e54", "#9ca3af"] as const;

const CHART_TOOLTIP_STYLE = {
  backgroundColor: "rgba(255, 255, 255, 0.92)",
  backdropFilter: "blur(20px) saturate(170%)",
  WebkitBackdropFilter: "blur(20px) saturate(170%)",
  color: "#1d1d1f",
  border: "1px solid rgba(255, 255, 255, 0.92)",
  borderRadius: 12,
  boxShadow: "0 12px 28px -10px rgba(15, 23, 42, 0.2), 0 0 0 0.5px rgba(15, 23, 42, 0.08)",
  fontSize: 11.5,
  padding: "7px 10px",
};

export function resolveToneColor(tone: AiVisualTone | undefined, fallbackIndex = 0): string {
  if (tone && tone in TONE_HEX) return TONE_HEX[tone];
  return PALETTE_HEX[fallbackIndex % PALETTE_HEX.length]!;
}

/**
 * Parses Vietnamese & international formatted numeric cells for accurate sorting and relative bars.
 * Examples:
 * - "70.706" -> 70706
 * - "3,54" -> 3.54
 * - "7,8 tr" / "7,8 triệu" -> 7800000
 * - "58,5 nghìn" / "58,5k" -> 58500
 * - "12,4%" -> 12.4
 */
export function cleanCellPlainText(raw: string): string {
  return raw.replace(/\*\*\*([^*]+)\*\*\*/g, "$1").replace(/\*\*([^*]+)\*\*/g, "$1").replace(/`([^`]+)`/g, "$1").trim();
}

function renderCellRichText(raw: string): React.ReactNode {
  if (!raw.includes("*") && !raw.includes("`")) return raw;
  const parts = raw.split(/(\*\*[^*]+\*\*|`[^`]+`)/g);
  return parts.map((part, idx) => {
    if (part.startsWith("**") && part.endsWith("**") && part.length > 4) {
      return <strong key={idx}>{part.slice(2, -2)}</strong>;
    }
    if (part.startsWith("`") && part.endsWith("`") && part.length > 2) {
      return <code key={idx}>{part.slice(1, -1)}</code>;
    }
    return <span key={idx}>{part}</span>;
  });
}

export function parseNumericText(raw: string): number | null {
  const trimmed = cleanCellPlainText(raw);
  if (!trimmed || trimmed === "—" || trimmed === "-" || trimmed.toLowerCase() === "n/a") return null;

  // Reject date strings or code ranges like 2024-06-01, 01/07/2025, 2020–2024
  if (/^\d{1,4}[/-]\d{1,2}([/-]\d{1,4})?$/.test(trimmed) || /^\d{4}\s*[–-]\s*\d{4}$/.test(trimmed)) {
    return null;
  }

  let multiplier = 1;
  const lower = trimmed.toLowerCase();
  if (/\b(tỷ|ty)\b/.test(lower)) multiplier = 1_000_000_000;
  else if (/\b(tr|triệu|trieu)\b/.test(lower)) multiplier = 1_000_000;
  else if (/\b(nghìn|nghin|ngàn|ngan)\b/.test(lower) || /\d\s*k\b/.test(lower)) multiplier = 1_000;

  // Extract first signed number token while rejecting multi-number expressions (e.g. phone/ratio)
  const match = /^[^0-9+-]*([+-]?\d[\d.,]*)/.exec(trimmed);
  if (!match?.[1]) return null;

  // If remaining text has other separate digit groups (like "10 / 10.000"), avoid misparsing unless standard unit
  const rest = trimmed.slice(match[0].length).trim();
  if (/\d/.test(rest) && !/^(\/\s*(km²|km2|m²|m2|10k|10\.000))$/i.test(rest)) {
    return null;
  }

  const token = match[1];
  let normalized = token;

  const hasDot = token.includes(".");
  const hasComma = token.includes(",");

  if (hasDot && hasComma) {
    // Whichever appears last is the decimal separator
    if (token.lastIndexOf(",") > token.lastIndexOf(".")) {
      normalized = token.replaceAll(".", "").replace(",", ".");
    } else {
      normalized = token.replaceAll(",", "");
    }
  } else if (hasComma) {
    // Check if comma is English thousand separator (e.g. 1,250,000) vs Vietnamese decimal (3,54 or 1,500)
    if (/^[+-]?\d{1,3}(,\d{3}){2,}$/.test(token)) {
      normalized = token.replaceAll(",", "");
    } else {
      normalized = token.replace(",", ".");
    }
  } else if (hasDot) {
    // In Vietnamese locale, 6.646 or 1.250.000 uses dots for thousands
    if (/^[+-]?\d{1,3}(\.\d{3})+$/.test(token)) {
      normalized = token.replaceAll(".", "");
    }
  }

  const value = Number(normalized);
  return Number.isFinite(value) ? value * multiplier : null;
}

export function formatChartNumber(value: number, unit?: string): string {
  const abs = Math.abs(value);
  let numText: string;
  if (Number.isInteger(value)) {
    numText = VI_INT.format(value);
  } else if (abs >= 100) {
    numText = VI_DEC1.format(value);
  } else {
    numText = VI_DEC2.format(value);
  }
  return unit ? `${numText} ${unit}` : numText;
}

export function formatCompactAxisNumber(value: number): string {
  const abs = Math.abs(value);
  if (abs >= 1_000_000_000) return `${VI_DEC1.format(value / 1_000_000_000)} tỷ`;
  if (abs >= 1_000_000) return `${VI_DEC1.format(value / 1_000_000)} tr`;
  if (abs >= 10_000) return `${VI_DEC1.format(value / 1_000)}k`;
  if (abs >= 1_000) return VI_INT.format(Math.round(value));
  if (Number.isInteger(value)) return String(value);
  return VI_DEC1.format(value);
}

export function downloadCsvFile(filenameBase: string, headers: string[], rows: string[][]) {
  if (typeof window === "undefined" || headers.length === 0) return;
  const slug = filenameBase
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/đ/g, "d")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 48);

  const escapeCsv = (cell: string) => `"${cell.replaceAll('"', '""')}"`;
  const csv = "\uFEFF" + [headers, ...rows].map((row) => row.map(escapeCsv).join(",")).join("\r\n");
  const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = `${slug || "bang-du-lieu-webgis"}.csv`;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}

export type VisualMapAction =
  | Extract<MapAiAction, { type: "selectAdminUnit" }>
  | (Extract<MapAiAction, { type: "flyToPoint" }> & { label: string; rowId?: string });

function resolveLocationAction(item: AiTableRow | AiChartDatum, rowId?: string): VisualMapAction | null {
  if (item.unitId) {
    return { type: "selectAdminUnit", unitId: item.unitId };
  }
  if (item.lng !== undefined && item.lat !== undefined) {
    const text = "cells" in item ? item.cells[0] : item.label;
    const label = cleanCellPlainText(text ?? "").replace(/^Ghim \d+ · /, "") || "Vị trí đã chọn";
    return { type: "flyToPoint", lng: item.lng, lat: item.lat, zoom: 16, label, rowId };
  }
  return null;
}

function VisualLightbox({
  title,
  subtitle,
  onClose,
  children,
}: {
  title: string;
  subtitle?: string;
  onClose: () => void;
  children: React.ReactNode;
}) {
  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        event.preventDefault();
        event.stopPropagation();
        onClose();
      }
    }
    window.addEventListener("keydown", onKeyDown, true);
    return () => window.removeEventListener("keydown", onKeyDown, true);
  }, [onClose]);

  if (typeof document === "undefined") return null;
  const host = document.querySelector(".gis-workspace") ?? document.body;

  return createPortal(
    <div
      className="gis-ai-lightbox-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label={title}
      onClick={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div className="gis-ai-lightbox-dialog">
        <div className="gis-ai-lightbox-head">
          <div className="gis-ai-lightbox-titles">
            <h3>{title}</h3>
            {subtitle && <p>{subtitle}</p>}
          </div>
          <button
            type="button"
            className="gis-icon gis-neutral-button"
            title="Đóng chế độ phóng to"
            aria-label="Đóng chế độ phóng to"
            onClick={onClose}
          >
            <CloseIcon size={16} />
          </button>
        </div>
        <div className="gis-ai-lightbox-body">{children}</div>
      </div>
    </div>,
    host,
  );
}

function KpiGridCard({
  title,
  subtitle,
  metrics,
}: {
  title: string;
  subtitle?: string;
  metrics: Extract<AiVisualBlock, { type: "kpi_grid" }>["metrics"];
}) {
  return (
    <section className="gis-ai-visual-card" aria-label={title}>
      <div className="gis-ai-visual-head">
        <div className="gis-ai-visual-titles">
          <h4>{title}</h4>
          {subtitle && <small>{subtitle}</small>}
        </div>
      </div>
      <div className="gis-ai-kpi-grid" data-count={metrics.length}>
        {metrics.map((metric, index) => {
          const accentColor = resolveToneColor(metric.tone, index);
          return (
            <div
              key={`${metric.label}-${index}`}
              className="gis-ai-kpi-tile"
              style={{ "--kpi-accent": accentColor } as React.CSSProperties}
            >
              <span className="gis-ai-kpi-label">{metric.label}</span>
              <strong className="gis-ai-kpi-value">{metric.value}</strong>
              {metric.hint && <small className="gis-ai-kpi-hint">{metric.hint}</small>}
            </div>
          );
        })}
      </div>
    </section>
  );
}

export function InteractiveDataTable({
  title,
  subtitle,
  columns,
  rows,
  onTriggerMapAction,
  allowChartToggle = false,
  embedded = false,
}: {
  title?: string;
  subtitle?: string;
  columns: AiTableColumn[];
  rows: AiTableRow[];
  onTriggerMapAction?: (action: VisualMapAction) => void;
  allowChartToggle?: boolean;
  embedded?: boolean;
}) {
  const [sortCol, setSortCol] = useState<number | null>(null);
  const [sortDir, setSortDir] = useState<"asc" | "desc">("desc");
  const [expanded, setExpanded] = useState(false);
  const [viewMode, setViewMode] = useState<"table" | "chart">("table");
  const [chartColIdx, setChartColIdx] = useState<number | null>(null);
  const tableId = useId();
  const focusedRowId = useResearch((state) => state.focusedAiSite?.rowId);

  function selectLocation(action: VisualMapAction | null) {
    if (!action || !onTriggerMapAction) return;
    setExpanded(false);
    onTriggerMapAction(action);
  }

  const columnAnalysis = useMemo(() => {
    return columns.map((col, colIndex) => {
      const parsedValues = rows.map((row) => parseNumericText(row.cells[colIndex] ?? ""));
      const validNumbers = parsedValues.filter((v): v is number => v !== null);
      const autoNumeric =
        colIndex > 0 && rows.length > 0 && validNumbers.length >= Math.ceil(rows.length * 0.65);
      const isNumeric = col.isNumeric ?? (col.align === "right" || autoNumeric);
      const maxAbs = validNumbers.length > 0 ? Math.max(...validNumbers.map((v) => Math.abs(v))) : 0;
      const maxPositive = validNumbers.length > 0 ? Math.max(...validNumbers) : 0;
      return {
        isNumeric,
        align: col.align ?? (isNumeric ? "right" : "left"),
        parsedValues,
        maxAbs,
        maxPositive,
        hasChartableNumbers: isNumeric && validNumbers.length >= 2 && maxAbs > 0,
      };
    });
  }, [columns, rows]);

  const chartableColIndices = useMemo(
    () =>
      columnAnalysis
        .map((meta, idx) => (idx > 0 && meta.hasChartableNumbers ? idx : -1))
        .filter((idx) => idx > 0),
    [columnAnalysis],
  );

  const canShowQuickChart = allowChartToggle && rows.length >= 2 && chartableColIndices.length > 0;
  const activeChartCol =
    chartColIdx !== null && chartableColIndices.includes(chartColIdx)
      ? chartColIdx
      : (chartableColIndices[chartableColIndices.length - 1] ?? null);

  const sortedRows = useMemo(() => {
    const indexed = rows.map((row, originalIndex) => ({ row, originalIndex }));
    if (sortCol === null || !columnAnalysis[sortCol]) return indexed;
    const meta = columnAnalysis[sortCol]!;

    return [...indexed].sort((a, b) => {
      const numA = meta.parsedValues[a.originalIndex];
      const numB = meta.parsedValues[b.originalIndex];
      if (numA !== null && numA !== undefined && numB !== null && numB !== undefined) {
        return sortDir === "asc" ? numA - numB : numB - numA;
      }
      if (numA !== null && numA !== undefined) return -1;
      if (numB !== null && numB !== undefined) return 1;
      const strA = a.row.cells[sortCol] ?? "";
      const strB = b.row.cells[sortCol] ?? "";
      return sortDir === "asc" ? strA.localeCompare(strB, "vi") : strB.localeCompare(strA, "vi");
    });
  }, [columnAnalysis, rows, sortCol, sortDir]);

  function handleSort(colIndex: number) {
    if (sortCol === colIndex) {
      if (sortDir === "desc") setSortDir("asc");
      else setSortCol(null);
    } else {
      setSortCol(colIndex);
      setSortDir(columnAnalysis[colIndex]?.isNumeric ? "desc" : "asc");
    }
  }

  function renderTableContent(isModal: boolean) {
    if (canShowQuickChart && viewMode === "chart" && activeChartCol !== null) {
      const colLabel = columns[activeChartCol]?.label ?? "Giá trị";
      const chartItems = rows
        .map((row, i) => {
          const val = columnAnalysis[activeChartCol]?.parsedValues[i];
          if (val === null || val === undefined) return null;
          return {
            label: cleanCellPlainText(row.cells[0] ?? `#${i + 1}`),
            displayText: cleanCellPlainText(row.cells[activeChartCol] ?? formatChartNumber(val)),
            value: val,
            action: resolveLocationAction(row, `${tableId}-${i}`),
          };
        })
        .filter((entry): entry is NonNullable<typeof entry> => entry !== null);

      const maxVal = Math.max(1, ...chartItems.map((d) => Math.abs(d.value)));

      return (
        <div className="gis-ai-quick-chart">
          {chartableColIndices.length > 1 && (
            <div className="gis-ai-metric-chips" role="tablist" aria-label="Chọn cột hiển thị đồ thị">
              {chartableColIndices.map((colIdx) => (
                <button
                  key={colIdx}
                  type="button"
                  role="tab"
                  aria-selected={colIdx === activeChartCol}
                  className="gis-ai-metric-chip"
                  onClick={() => setChartColIdx(colIdx)}
                >
                  {columns[colIdx]?.label}
                </button>
              ))}
            </div>
          )}
          <div className="gis-ai-hbar-list" aria-label={`Biểu đồ ${colLabel}`}>
            {chartItems.map((item, idx) => {
              const pct = Math.max(5, Math.round((Math.abs(item.value) / maxVal) * 100));
              const isClickable = Boolean(item.action && onTriggerMapAction);
              return (
                <div
                  key={`${item.label}-${idx}`}
                  className="gis-ai-hbar-row"
                  data-clickable={isClickable}
                  aria-current={item.action?.type === "flyToPoint" && item.action.rowId === focusedRowId}
                  onClick={() => selectLocation(item.action)}
                >
                  <div className="gis-ai-hbar-top">
                    <span className="gis-ai-hbar-label" title={item.label}>
                      {item.label}
                      {isClickable && <FocusIcon size={11} className="gis-ai-row-pin" />}
                    </span>
                    <strong className="gis-ai-hbar-val">{item.displayText}</strong>
                  </div>
                  <div className="gis-ai-hbar-track" aria-hidden="true">
                    <div
                      className="gis-ai-hbar-fill"
                      style={{
                        width: `${pct}%`,
                        backgroundColor: PALETTE_HEX[idx % 2 === 0 ? 0 : 1],
                      }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      );
    }

    return (
      <div className="gis-ai-table-scroll" data-modal={isModal}>
        <table className="gis-ai-table">
          <thead>
            <tr>
              {columns.map((col, colIndex) => {
                const meta = columnAnalysis[colIndex]!;
                const activeSort = sortCol === colIndex;
                return (
                  <th
                    key={`${col.label}-${colIndex}`}
                    data-align={meta.align}
                    aria-sort={
                      activeSort ? (sortDir === "asc" ? "ascending" : "descending") : "none"
                    }
                  >
                    <button
                      type="button"
                      className="gis-ai-th-btn"
                      data-active={activeSort}
                      title="Bấm để sắp xếp cột này"
                      onClick={() => handleSort(colIndex)}
                    >
                      <span>{col.label}</span>
                      {activeSort &&
                        (sortDir === "asc" ? <ArrowUpIcon size={11} /> : <ArrowDownIcon size={11} />)}
                    </button>
                  </th>
                );
              })}
            </tr>
          </thead>
          <tbody>
            {sortedRows.map(({ row, originalIndex }) => {
              const rowId = `${tableId}-${originalIndex}`;
              const locAction = resolveLocationAction(row, rowId);
              const clickable = Boolean(locAction && onTriggerMapAction);
              return (
                <tr
                  key={originalIndex}
                  data-highlight={Boolean(row.highlight)}
                  data-clickable={clickable}
                  title={clickable ? "Bấm để định vị trên bản đồ" : undefined}
                  aria-current={rowId === focusedRowId}
                  tabIndex={clickable ? 0 : undefined}
                  onClick={() => selectLocation(locAction)}
                  onKeyDown={(event) => {
                    if (clickable && (event.key === "Enter" || event.key === " ")) {
                      event.preventDefault();
                      selectLocation(locAction);
                    }
                  }}
                >
                  {columns.map((_, colIndex) => {
                    const meta = columnAnalysis[colIndex]!;
                    const cellText = row.cells[colIndex] ?? "—";
                    const numVal = meta.parsedValues[originalIndex];
                    const showBar =
                      meta.isNumeric &&
                      numVal !== null &&
                      numVal !== undefined &&
                      numVal > 0 &&
                      meta.maxPositive > 0 &&
                      rows.length >= 2;
                    const barPct = showBar ? Math.min(100, Math.round((numVal / meta.maxPositive) * 100)) : 0;
                    const isLeader =
                      showBar && rows.length >= 3 && numVal === meta.maxPositive && meta.maxPositive > 0;

                    return (
                      <td
                        key={colIndex}
                        data-align={meta.align}
                        data-leader={isLeader}
                        data-primary={colIndex === 0}
                      >
                        {showBar && (
                          <span
                            className="gis-ai-td-bar"
                            style={{ width: `${barPct}%` }}
                            aria-hidden="true"
                          />
                        )}
                        <span className="gis-ai-td-content">
                          {renderCellRichText(cellText)}
                          {colIndex === 0 && clickable && (
                            <FocusIcon size={11} className="gis-ai-row-pin" />
                          )}
                        </span>
                      </td>
                    );
                  })}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    );
  }

  if (embedded) {
    return renderTableContent(false);
  }

  const displayTitle = title ?? "Bảng dữ liệu so sánh";

  return (
    <>
      <section className="gis-ai-visual-card" aria-label={displayTitle}>
        <div className="gis-ai-visual-head">
          <div className="gis-ai-visual-titles">
            {title ? (
              <h4>
                <TableIcon size={13} className="gis-ai-visual-icon" />
                <span>{title}</span>
              </h4>
            ) : (
              <span className="gis-ai-table-badge">
                <TableIcon size={12} />
                <span>{rows.length} dòng dữ liệu</span>
              </span>
            )}
            {subtitle && <small>{subtitle}</small>}
          </div>

          <div className="gis-ai-visual-toolbar">
            {canShowQuickChart && (
              <div className="gis-ai-mini-seg" role="group" aria-label="Chế độ xem bảng hoặc đồ thị">
                <button
                  type="button"
                  aria-pressed={viewMode === "table"}
                  title="Xem dạng bảng"
                  onClick={() => setViewMode("table")}
                >
                  <TableIcon size={12} />
                </button>
                <button
                  type="button"
                  aria-pressed={viewMode === "chart"}
                  title="Chuyển sang đồ thị cột"
                  onClick={() => setViewMode("chart")}
                >
                  <ChartBarIcon size={12} />
                </button>
              </div>
            )}
            {rows.length >= 2 && (
              <button
                type="button"
                className="gis-ai-tool-btn"
                title="Tải xuống CSV"
                aria-label="Tải xuống CSV"
                onClick={() =>
                  downloadCsvFile(
                    displayTitle,
                    columns.map((c) => cleanCellPlainText(c.label)),
                    rows.map((r) => r.cells.map(cleanCellPlainText)),
                  )
                }
              >
                <DownloadIcon size={12} />
              </button>
            )}
            <button
              type="button"
              className="gis-ai-tool-btn"
              title="Phóng to bảng dữ liệu"
              aria-label="Phóng to bảng dữ liệu"
              onClick={() => setExpanded(true)}
            >
              <MaximizeIcon size={12} />
            </button>
          </div>
        </div>

        {renderTableContent(false)}
      </section>

      {expanded && (
        <VisualLightbox title={displayTitle} subtitle={subtitle} onClose={() => setExpanded(false)}>
          {renderTableContent(true)}
        </VisualLightbox>
      )}
    </>
  );
}

function chartDataToTable(series: AiChartSeries[], data: AiChartDatum[]): {
  columns: AiTableColumn[];
  rows: AiTableRow[];
} {
  const columns: AiTableColumn[] = [
    { label: "Đối tượng / Mốc", align: "left", isNumeric: false },
    ...series.map((s) => ({
      label: s.unit ? `${s.label} (${s.unit})` : s.label,
      align: "right" as const,
      isNumeric: true,
    })),
  ];

  const rows: AiTableRow[] = data.map((datum) => ({
    cells: [
      datum.label,
      ...series.map((s) => {
        const val = datum[s.key];
        return typeof val === "number" ? formatChartNumber(val) : "—";
      }),
    ],
    unitId: datum.unitId,
    lng: datum.lng,
    lat: datum.lat,
  }));

  return { columns, rows };
}

function seriesNeedsDualAxis(series: AiChartSeries[], data: AiChartDatum[]): boolean {
  if (series.length !== 2) return false;
  const key0: AiChartSeriesKey = series[0]!.key;
  const key1: AiChartSeriesKey = series[1]!.key;
  const max0 = Math.max(
    0,
    ...data.map((d) => {
      const v = d[key0];
      return typeof v === "number" ? Math.abs(v) : 0;
    }),
  );
  const max1 = Math.max(
    0,
    ...data.map((d) => {
      const v = d[key1];
      return typeof v === "number" ? Math.abs(v) : 0;
    }),
  );
  if (max0 <= 0 || max1 <= 0) return false;
  const ratio = max0 > max1 ? max0 / max1 : max1 / max0;
  return ratio >= 7.5;
}

function BarChartCard({
  block,
  onTriggerMapAction,
}: {
  block: Extract<AiVisualBlock, { type: "bar_chart" }>;
  onTriggerMapAction?: (action: VisualMapAction) => void;
}) {
  const [mode, setMode] = useState<"chart" | "table">("chart");
  const [expanded, setExpanded] = useState(false);

  const isSingleSeries = block.series.length === 1;
  const dualAxis = useMemo(() => seriesNeedsDualAxis(block.series, block.data), [block.data, block.series]);
  const fallbackTable = useMemo(() => chartDataToTable(block.series, block.data), [block.data, block.series]);

  function renderChartBody(isModal: boolean) {
    if (mode === "table") {
      return (
        <InteractiveDataTable
          columns={fallbackTable.columns}
          rows={fallbackTable.rows}
          onTriggerMapAction={onTriggerMapAction}
          embedded
        />
      );
    }

    // For single-series comparisons inside the compact sidebar, horizontal ranked bars preserve
    // 100% of Vietnamese place/category names without X-axis clipping, while showing exact figures.
    if (isSingleSeries && !isModal) {
      const primarySeries = block.series[0]!;
      const barColor = resolveToneColor(primarySeries.color, 0);
      const maxAbs = Math.max(1, ...block.data.map((d) => Math.abs(d.value)));

      return (
        <div className="gis-ai-hbar-list" role="img" aria-label={block.title}>
          {block.data.map((datum, idx) => {
            const pct = Math.max(5, Math.round((Math.abs(datum.value) / maxAbs) * 100));
            const locAction = resolveLocationAction(datum);
            const clickable = Boolean(locAction && onTriggerMapAction);
            const isTop = block.data.length >= 2 && Math.abs(datum.value) === maxAbs && maxAbs > 0;

            return (
              <div
                key={`${datum.label}-${idx}`}
                className="gis-ai-hbar-row"
                data-clickable={clickable}
                data-leader={isTop}
                title={
                  [
                    `${datum.label}: ${formatChartNumber(datum.value, primarySeries.unit)}`,
                    datum.note,
                    clickable ? "Bấm để xem trên bản đồ" : null,
                  ]
                    .filter(Boolean)
                    .join(" · ")
                }
                onClick={() => {
                  if (locAction && onTriggerMapAction) onTriggerMapAction(locAction);
                }}
              >
                <div className="gis-ai-hbar-top">
                  <span className="gis-ai-hbar-label">
                    {datum.label}
                    {clickable && <FocusIcon size={11} className="gis-ai-row-pin" />}
                  </span>
                  <strong className="gis-ai-hbar-val">
                    {formatChartNumber(datum.value, primarySeries.unit)}
                  </strong>
                </div>
                <div className="gis-ai-hbar-track" aria-hidden="true">
                  <div
                    className="gis-ai-hbar-fill"
                    style={{
                      width: `${pct}%`,
                      backgroundColor: isTop ? barColor : `color-mix(in srgb, ${barColor} 72%, #94a9b9)`,
                    }}
                  />
                </div>
                {datum.note && <small className="gis-ai-hbar-note">{datum.note}</small>}
              </div>
            );
          })}
        </div>
      );
    }

    const chartHeight = isModal ? 330 : 210;

    return (
      <div className="gis-ai-recharts-wrap">
        {block.series.length > 1 && (
          <div className="gis-ai-series-legend">
            {block.series.map((s, idx) => (
              <span key={s.key} className="gis-ai-series-pill">
                <i style={{ backgroundColor: resolveToneColor(s.color, idx) }} />
                <span>{s.unit ? `${s.label} (${s.unit})` : s.label}</span>
              </span>
            ))}
          </div>
        )}

        <div style={{ width: "100%", height: chartHeight, minWidth: 0 }}>
          <ResponsiveContainer
            width="100%"
            height="100%"
            minWidth={0}
            initialDimension={{ width: isModal ? 540 : 260, height: chartHeight }}
          >
            <BarChart
              data={block.data}
              margin={{ top: 8, right: dualAxis ? 6 : 8, bottom: 6, left: -12 }}
              barGap={3}
            >
              <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="rgba(15, 23, 42, 0.08)" />
              <XAxis
                dataKey="label"
                tick={{ fontSize: 10.5, fill: "#5a626b" }}
                axisLine={{ stroke: "rgba(15, 23, 42, 0.12)" }}
                tickLine={false}
                interval={0}
                tickFormatter={(val: string) =>
                  !isModal && val.length > 11 ? `${val.slice(0, 10)}…` : val
                }
              />
              <YAxis
                yAxisId="left"
                width={48}
                tick={{ fontSize: 10, fill: "#5a626b" }}
                axisLine={false}
                tickLine={false}
                tickFormatter={(val: number) => formatCompactAxisNumber(val)}
              />
              {dualAxis && (
                <YAxis
                  yAxisId="right"
                  orientation="right"
                  width={46}
                  tick={{ fontSize: 10, fill: resolveToneColor(block.series[1]?.color, 1) }}
                  axisLine={false}
                  tickLine={false}
                  tickFormatter={(val: number) => formatCompactAxisNumber(val)}
                />
              )}
              <Tooltip
                cursor={{ fill: "rgba(15, 23, 42, 0.055)" }}
                contentStyle={CHART_TOOLTIP_STYLE}
                formatter={(value, name) => {
                  const matched = block.series.find((s) => s.label === name);
                  return [formatChartNumber(Number(value), matched?.unit), String(name)];
                }}
              />
              {block.series.map((s, idx) => (
                <Bar
                  key={s.key}
                  yAxisId={dualAxis && idx === 1 ? "right" : "left"}
                  dataKey={s.key}
                  name={s.label}
                  fill={resolveToneColor(s.color, idx)}
                  radius={[5, 5, 0, 0]}
                  maxBarSize={isModal ? 44 : 26}
                  isAnimationActive={false}
                  onClick={(_, index) => {
                    const clickedDatum = block.data[index];
                    if (!clickedDatum || !onTriggerMapAction) return;
                    const locAction = resolveLocationAction(clickedDatum);
                    if (locAction) {
                      setExpanded(false);
                      onTriggerMapAction(locAction);
                    }
                  }}
                />
              ))}
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>
    );
  }

  return (
    <>
      <section className="gis-ai-visual-card" aria-label={block.title}>
        <div className="gis-ai-visual-head">
          <div className="gis-ai-visual-titles">
            <h4>
              <ChartBarIcon size={13} className="gis-ai-visual-icon" />
              <span>{block.title}</span>
            </h4>
            {block.subtitle && <small>{block.subtitle}</small>}
          </div>

          <div className="gis-ai-visual-toolbar">
            <div className="gis-ai-mini-seg" role="group" aria-label="Chuyển đổi đồ thị hoặc bảng số">
              <button
                type="button"
                aria-pressed={mode === "chart"}
                title="Xem đồ thị"
                onClick={() => setMode("chart")}
              >
                <ChartBarIcon size={12} />
              </button>
              <button
                type="button"
                aria-pressed={mode === "table"}
                title="Xem bảng số liệu"
                onClick={() => setMode("table")}
              >
                <TableIcon size={12} />
              </button>
            </div>
            <button
              type="button"
              className="gis-ai-tool-btn"
              title="Tải xuống CSV"
              aria-label="Tải xuống CSV"
              onClick={() =>
                downloadCsvFile(
                  block.title,
                  fallbackTable.columns.map((c) => c.label),
                  fallbackTable.rows.map((r) => r.cells),
                )
              }
            >
              <DownloadIcon size={12} />
            </button>
            <button
              type="button"
              className="gis-ai-tool-btn"
              title="Phóng to biểu đồ"
              aria-label="Phóng to biểu đồ"
              onClick={() => setExpanded(true)}
            >
              <MaximizeIcon size={12} />
            </button>
          </div>
        </div>

        {renderChartBody(false)}
      </section>

      {expanded && (
        <VisualLightbox title={block.title} subtitle={block.subtitle} onClose={() => setExpanded(false)}>
          {renderChartBody(true)}
        </VisualLightbox>
      )}
    </>
  );
}

function LineChartCard({
  block,
  onTriggerMapAction,
}: {
  block: Extract<AiVisualBlock, { type: "line_chart" }>;
  onTriggerMapAction?: (action: VisualMapAction) => void;
}) {
  const [mode, setMode] = useState<"chart" | "table">("chart");
  const [expanded, setExpanded] = useState(false);
  const reactId = useId().replace(/:/g, "");

  const dualAxis = useMemo(() => seriesNeedsDualAxis(block.series, block.data), [block.data, block.series]);
  const fallbackTable = useMemo(() => chartDataToTable(block.series, block.data), [block.data, block.series]);

  function renderLineBody(isModal: boolean) {
    if (mode === "table") {
      return (
        <InteractiveDataTable
          columns={fallbackTable.columns}
          rows={fallbackTable.rows}
          onTriggerMapAction={onTriggerMapAction}
          embedded
        />
      );
    }

    const chartHeight = isModal ? 320 : 196;
    const gradientSuffix = isModal ? "modal" : "inline";

    return (
      <div className="gis-ai-recharts-wrap">
        {block.series.length > 1 && (
          <div className="gis-ai-series-legend">
            {block.series.map((s, idx) => (
              <span key={s.key} className="gis-ai-series-pill">
                <i style={{ backgroundColor: resolveToneColor(s.color, idx) }} />
                <span>{s.unit ? `${s.label} (${s.unit})` : s.label}</span>
              </span>
            ))}
          </div>
        )}

        <div style={{ width: "100%", height: chartHeight, minWidth: 0 }}>
          <ResponsiveContainer
            width="100%"
            height="100%"
            minWidth={0}
            initialDimension={{ width: isModal ? 540 : 260, height: chartHeight }}
          >
            <AreaChart
              data={block.data}
              margin={{ top: 8, right: dualAxis ? 6 : 10, bottom: 4, left: -12 }}
            >
              <defs>
                {block.series.map((s, idx) => {
                  const strokeColor = resolveToneColor(s.color, idx);
                  return (
                    <linearGradient
                      key={s.key}
                      id={`ai-area-${reactId}-${gradientSuffix}-${idx}`}
                      x1="0"
                      y1="0"
                      x2="0"
                      y2="1"
                    >
                      <stop offset="5%" stopColor={strokeColor} stopOpacity={idx === 0 ? 0.24 : 0.12} />
                      <stop offset="95%" stopColor={strokeColor} stopOpacity={0.01} />
                    </linearGradient>
                  );
                })}
              </defs>
              <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="rgba(15, 23, 42, 0.08)" />
              <XAxis
                dataKey="label"
                tick={{ fontSize: 10.5, fill: "#5a626b" }}
                axisLine={{ stroke: "rgba(15, 23, 42, 0.12)" }}
                tickLine={false}
              />
              <YAxis
                yAxisId="left"
                width={48}
                tick={{ fontSize: 10, fill: "#5a626b" }}
                axisLine={false}
                tickLine={false}
                tickFormatter={(val: number) => formatCompactAxisNumber(val)}
              />
              {dualAxis && (
                <YAxis
                  yAxisId="right"
                  orientation="right"
                  width={46}
                  tick={{ fontSize: 10, fill: resolveToneColor(block.series[1]?.color, 1) }}
                  axisLine={false}
                  tickLine={false}
                  tickFormatter={(val: number) => formatCompactAxisNumber(val)}
                />
              )}
              <Tooltip
                contentStyle={CHART_TOOLTIP_STYLE}
                formatter={(value, name) => {
                  const matched = block.series.find((s) => s.label === name);
                  return [formatChartNumber(Number(value), matched?.unit), String(name)];
                }}
              />
              {block.series.map((s, idx) => {
                const strokeColor = resolveToneColor(s.color, idx);
                return (
                  <Area
                    key={s.key}
                    yAxisId={dualAxis && idx === 1 ? "right" : "left"}
                    type="monotone"
                    dataKey={s.key}
                    name={s.label}
                    stroke={strokeColor}
                    strokeWidth={2.2}
                    fill={`url(#ai-area-${reactId}-${gradientSuffix}-${idx})`}
                    dot={{ r: 3, fill: strokeColor, strokeWidth: 0 }}
                    activeDot={{ r: 5 }}
                    isAnimationActive={false}
                  />
                );
              })}
            </AreaChart>
          </ResponsiveContainer>
        </div>
      </div>
    );
  }

  return (
    <>
      <section className="gis-ai-visual-card" aria-label={block.title}>
        <div className="gis-ai-visual-head">
          <div className="gis-ai-visual-titles">
            <h4>
              <TrendingUpIcon size={13} className="gis-ai-visual-icon" />
              <span>{block.title}</span>
            </h4>
            {block.subtitle && <small>{block.subtitle}</small>}
          </div>

          <div className="gis-ai-visual-toolbar">
            <div className="gis-ai-mini-seg" role="group" aria-label="Chuyển đổi đồ thị hoặc bảng số">
              <button
                type="button"
                aria-pressed={mode === "chart"}
                title="Xem đồ thị xu hướng"
                onClick={() => setMode("chart")}
              >
                <TrendingUpIcon size={12} />
              </button>
              <button
                type="button"
                aria-pressed={mode === "table"}
                title="Xem bảng số liệu"
                onClick={() => setMode("table")}
              >
                <TableIcon size={12} />
              </button>
            </div>
            <button
              type="button"
              className="gis-ai-tool-btn"
              title="Tải xuống CSV"
              aria-label="Tải xuống CSV"
              onClick={() =>
                downloadCsvFile(
                  block.title,
                  fallbackTable.columns.map((c) => c.label),
                  fallbackTable.rows.map((r) => r.cells),
                )
              }
            >
              <DownloadIcon size={12} />
            </button>
            <button
              type="button"
              className="gis-ai-tool-btn"
              title="Phóng to biểu đồ"
              aria-label="Phóng to biểu đồ"
              onClick={() => setExpanded(true)}
            >
              <MaximizeIcon size={12} />
            </button>
          </div>
        </div>

        {renderLineBody(false)}
      </section>

      {expanded && (
        <VisualLightbox title={block.title} subtitle={block.subtitle} onClose={() => setExpanded(false)}>
          {renderLineBody(true)}
        </VisualLightbox>
      )}
    </>
  );
}

function DonutChartCard({
  block,
  onTriggerMapAction,
}: {
  block: Extract<AiVisualBlock, { type: "donut_chart" }>;
  onTriggerMapAction?: (action: VisualMapAction) => void;
}) {
  const [mode, setMode] = useState<"chart" | "table">("chart");
  const [expanded, setExpanded] = useState(false);

  const positiveData = useMemo(() => block.data.filter((d) => d.value > 0), [block.data]);
  const total = useMemo(() => positiveData.reduce((sum, item) => sum + item.value, 0), [positiveData]);
  const unit = block.series[0]?.unit;
  const fallbackTable = useMemo(() => chartDataToTable(block.series, block.data), [block.data, block.series]);

  function renderDonutBody(isModal: boolean) {
    if (mode === "table" || positiveData.length === 0) {
      return (
        <InteractiveDataTable
          columns={fallbackTable.columns}
          rows={fallbackTable.rows}
          onTriggerMapAction={onTriggerMapAction}
          embedded
        />
      );
    }

    const donutSize = isModal ? 170 : 114;

    return (
      <div className="gis-ai-donut-layout" data-modal={isModal}>
        <div className="gis-ai-donut-figure" style={{ width: donutSize, height: donutSize }}>
          <ResponsiveContainer
            width="100%"
            height="100%"
            minWidth={0}
            initialDimension={{ width: donutSize, height: donutSize }}
          >
            <PieChart>
              <Pie
                data={positiveData}
                dataKey="value"
                nameKey="label"
                innerRadius="64%"
                outerRadius="95%"
                cornerRadius={5}
                paddingAngle={positiveData.length > 1 ? 2.5 : 0}
                stroke="none"
                isAnimationActive={false}
              >
                {positiveData.map((entry, idx) => (
                  <Cell key={`${entry.label}-${idx}`} fill={PALETTE_HEX[idx % PALETTE_HEX.length]} />
                ))}
              </Pie>
              <Tooltip
                contentStyle={CHART_TOOLTIP_STYLE}
                formatter={(value, name) => {
                  const num = Number(value);
                  const pct = total > 0 ? Math.round((num / total) * 1000) / 10 : 0;
                  return [`${formatChartNumber(num, unit)} (${VI_DEC1.format(pct)}%)`, String(name)];
                }}
              />
            </PieChart>
          </ResponsiveContainer>
          <div className="gis-ai-donut-center" aria-hidden="true">
            <strong>{formatCompactAxisNumber(total)}</strong>
            <small>{unit ?? "Tổng"}</small>
          </div>
        </div>

        <ul className="gis-ai-donut-legend">
          {positiveData.map((item, idx) => {
            const pct = total > 0 ? Math.round((item.value / total) * 1000) / 10 : 0;
            const locAction = resolveLocationAction(item);
            const clickable = Boolean(locAction && onTriggerMapAction);
            return (
              <li
                key={`${item.label}-${idx}`}
                data-clickable={clickable}
                onClick={() => {
                  if (locAction && onTriggerMapAction) onTriggerMapAction(locAction);
                }}
              >
                <i style={{ backgroundColor: PALETTE_HEX[idx % PALETTE_HEX.length] }} />
                <span className="gis-ai-donut-name" title={item.label}>
                  {item.label}
                </span>
                <b>{formatChartNumber(item.value)}</b>
                <em>{VI_DEC1.format(pct)}%</em>
              </li>
            );
          })}
        </ul>
      </div>
    );
  }

  return (
    <>
      <section className="gis-ai-visual-card" aria-label={block.title}>
        <div className="gis-ai-visual-head">
          <div className="gis-ai-visual-titles">
            <h4>
              <ChartDonutIcon size={13} className="gis-ai-visual-icon" />
              <span>{block.title}</span>
            </h4>
            {block.subtitle && <small>{block.subtitle}</small>}
          </div>

          <div className="gis-ai-visual-toolbar">
            <div className="gis-ai-mini-seg" role="group" aria-label="Chuyển đổi biểu đồ hoặc bảng số">
              <button
                type="button"
                aria-pressed={mode === "chart"}
                title="Xem biểu đồ cơ cấu"
                onClick={() => setMode("chart")}
              >
                <ChartDonutIcon size={12} />
              </button>
              <button
                type="button"
                aria-pressed={mode === "table"}
                title="Xem bảng số liệu"
                onClick={() => setMode("table")}
              >
                <TableIcon size={12} />
              </button>
            </div>
            <button
              type="button"
              className="gis-ai-tool-btn"
              title="Tải xuống CSV"
              aria-label="Tải xuống CSV"
              onClick={() =>
                downloadCsvFile(
                  block.title,
                  fallbackTable.columns.map((c) => c.label),
                  fallbackTable.rows.map((r) => r.cells),
                )
              }
            >
              <DownloadIcon size={12} />
            </button>
            <button
              type="button"
              className="gis-ai-tool-btn"
              title="Phóng to biểu đồ"
              aria-label="Phóng to biểu đồ"
              onClick={() => setExpanded(true)}
            >
              <MaximizeIcon size={12} />
            </button>
          </div>
        </div>

        {renderDonutBody(false)}
      </section>

      {expanded && (
        <VisualLightbox title={block.title} subtitle={block.subtitle} onClose={() => setExpanded(false)}>
          {renderDonutBody(true)}
        </VisualLightbox>
      )}
    </>
  );
}

export function AiVisualsList({
  visuals,
  onTriggerMapAction,
}: {
  visuals: AiVisualBlock[];
  onTriggerMapAction?: (action: VisualMapAction) => void;
}) {
  if (!visuals.length) return null;

  return (
    <div className="gis-ai-visuals-stack">
      {visuals.map((block, index) => {
        const key = `${block.type}-${block.title}-${index}`;
        if (block.type === "kpi_grid") {
          return (
            <KpiGridCard
              key={key}
              title={block.title}
              subtitle={block.subtitle}
              metrics={block.metrics}
            />
          );
        }
        if (block.type === "bar_chart") {
          return <BarChartCard key={key} block={block} onTriggerMapAction={onTriggerMapAction} />;
        }
        if (block.type === "line_chart") {
          return <LineChartCard key={key} block={block} onTriggerMapAction={onTriggerMapAction} />;
        }
        if (block.type === "donut_chart") {
          return <DonutChartCard key={key} block={block} onTriggerMapAction={onTriggerMapAction} />;
        }
        return (
          <InteractiveDataTable
            key={key}
            title={block.title}
            subtitle={block.subtitle}
            columns={block.columns}
            rows={block.rows}
            onTriggerMapAction={onTriggerMapAction}
            allowChartToggle
          />
        );
      })}
    </div>
  );
}
