"use client";

import { useQuery } from "@tanstack/react-query";
import { useEffect, useMemo, useRef } from "react";
import {
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { DemographicsIcon, LineageIcon, WebgisAiIcon } from "@/components/icons";
import { formatViDate, type SelectedAdminUnit } from "@/features/map/types/workspace-contracts";
import { useFilterStore } from "@/stores/filter-store";
import { useMapStore } from "@/stores/map-store";
import { demographicsBundleQueryKey, getUnitDemographicsBundle } from "./repository";
import type { DemographicRecord } from "./types";

const numberFmt = new Intl.NumberFormat("vi-VN");
const compactDecFmt = new Intl.NumberFormat("vi-VN", { maximumFractionDigits: 2 });

const metrics = {
  population: { label: "Dân số", field: "population", unit: "người" },
  households: { label: "Số hộ", field: "households", unit: "hộ" },
  income: { label: "Thu nhập bình quân", field: "incomePerCapitaMonthlyVnd", unit: "VND/người/tháng" },
} as const;

type Metric = keyof typeof metrics;
const emptyRecords: DemographicRecord[] = [];

const SERIES_COLORS = ["#b56b22", "#1d7484", "#2e7d5b", "#6b4c9a", "#c04d3e"];

export function shortDemographicSourceLabel(source: string): string {
  if (source.includes("chuỗi chuẩn hóa TP. Hà Nội")) return "Cục Thống kê (chuỗi chuẩn hóa)";
  if (source.startsWith("WorldPop Global")) return "WorldPop R2025A (không gian)";
  if (source.startsWith("Mô hình ước lượng khu vực nhỏ (SAE)")) return "Mô hình SAE (hiệu chuẩn Cục TK)";
  if (source.includes("Tư liệu kinh tế")) return "Cục Thống kê — Tư liệu KT-XH";
  if (source.includes("Niên giám thống kê 2025")) return "Cục Thống kê — Niên giám 2025";
  if (source.includes("Điều tra dân số và nhà ở giữa kỳ 2024")) return "Cục Thống kê — Điều tra giữa kỳ 2024";
  if (source.startsWith("Địa Chỉ Việt")) return "Đề án sắp xếp 2025 (NQ 1656)";
  if (source.startsWith("Tổng hợp từ quy mô dân số")) return "Tổng hợp xã/phường (Đề án 2025)";
  return source.length > 44 ? `${source.slice(0, 42)}…` : source;
}

function formatAxisPeriod(periodStart: string): string {
  if (periodStart.endsWith("-01-01")) return periodStart.slice(0, 4);
  if (periodStart.length >= 7) return `${periodStart.slice(5, 7)}/${periodStart.slice(0, 4)}`;
  return periodStart;
}

function formatCompactAxisNumber(value: number): string {
  const abs = Math.abs(value);
  if (abs >= 1_000_000) return `${compactDecFmt.format(value / 1_000_000)} tr`;
  if (abs >= 1_000) return `${compactDecFmt.format(value / 1_000)} N`;
  return numberFmt.format(value);
}

function formatValue(value: number | null, unit: string): string {
  return value === null ? "Chưa có số liệu" : `${numberFmt.format(value)} ${unit}`;
}

export function DemographicsPanel({
  userId,
  configured,
  selectedAdminUnit,
  flush = false,
  hideAiCta = false,
}: {
  userId: string | null;
  configured: boolean;
  selectedAdminUnit: SelectedAdminUnit | null;
  flush?: boolean;
  hideAiCta?: boolean;
}) {
  const filter = useFilterStore((state) => state.demographics);
  const setFilter = useFilterStore((state) => state.setDemographicsFilter);
  const setLeftPanelOpen = useMapStore((state) => state.setLeftPanelOpen);
  const setLeftTab = useMapStore((state) => state.setLeftTab);
  const setAiPendingPrompt = useMapStore((state) => state.setAiPendingPrompt);

  const unitId = selectedAdminUnit?.id;
  const canQuery = Boolean(userId && configured && unitId);
  const lastAutoUnitRef = useRef<string | undefined>(undefined);

  const bundleQuery = useQuery({
    queryKey: demographicsBundleQueryKey(userId, unitId),
    queryFn: ({ signal }) => getUnitDemographicsBundle(unitId!, signal),
    enabled: canQuery,
  });

  const records = bundleQuery.data?.records ?? emptyRecords;
  const boundaryChange = bundleQuery.data?.boundaryChange ?? null;

  const periods = useMemo(
    () =>
      Array.from(new Set(records.map((record) => record.periodStart))).sort((a, b) =>
        b.localeCompare(a),
      ),
    [records],
  );
  const sources = useMemo(() => Array.from(new Set(records.map((record) => record.source))), [records]);

  const period = periods.includes(filter.periodStart ?? "") ? filter.periodStart : periods[0] ?? "";
  const source = sources.includes(filter.source ?? "") ? filter.source : null;

  // DEM-01: Default to the newest period whenever the user switches to a different administrative unit,
  // or when the previously selected period/source does not exist on this unit.
  useEffect(() => {
    if (!records.length || !unitId) return;
    const switchedUnit = lastAutoUnitRef.current !== unitId;
    const patch: { periodStart?: string | null; source?: string | null } = {};

    if (switchedUnit) {
      lastAutoUnitRef.current = unitId;
      if (filter.periodStart !== (periods[0] ?? null)) {
        patch.periodStart = periods[0] ?? null;
      }
      if (filter.source && !sources.includes(filter.source)) {
        patch.source = null;
      }
    } else {
      if (!periods.includes(filter.periodStart ?? "")) patch.periodStart = periods[0] ?? null;
      if (filter.source && !sources.includes(filter.source)) patch.source = null;
    }

    if (Object.keys(patch).length > 0) setFilter(patch);
  }, [filter.periodStart, filter.source, periods, records.length, setFilter, sources, unitId]);

  const sourceFilteredRecords = useMemo(
    () => records.filter((record) => !source || record.source === source),
    [records, source],
  );

  const periodRecords = useMemo(
    () => sourceFilteredRecords.filter((record) => record.periodStart === period),
    [period, sourceFilteredRecords],
  );

  const activeRecord = periodRecords[0] ?? sourceFilteredRecords[0];

  // Prefer the exact selected period; if a metric was published on a different schedule, fall back to
  // the latest non-null observation in the active source scope and label its exact period clearly.
  const populationRecord =
    periodRecords.find((record) => record.population !== null) ??
    sourceFilteredRecords.find((record) => record.population !== null);
  const householdsRecord =
    periodRecords.find((record) => record.households !== null) ??
    sourceFilteredRecords.find((record) => record.households !== null);
  const incomeRecord =
    periodRecords.find((record) => record.incomePerCapitaMonthlyVnd !== null) ??
    sourceFilteredRecords.find((record) => record.incomePerCapitaMonthlyVnd !== null);

  const metric = (filter.metric in metrics ? filter.metric : "population") as Metric;
  const metricField = metrics[metric].field;

  const activeChartSources = useMemo(() => {
    const candidateSources = source ? [source] : sources;
    return candidateSources.filter((src) =>
      records.some((r) => r.source === src && r[metricField] !== null),
    );
  }, [metricField, records, source, sources]);

  const chartData = useMemo(() => {
    const rows = new Map<string, Record<string, string | number | null>>();
    for (const record of sourceFilteredRecords) {
      const value = record[metricField];
      if (value === null && !activeChartSources.includes(record.source)) continue;
      const row = rows.get(record.periodStart) ?? {
        period: record.periodStart,
        periodLabel: formatAxisPeriod(record.periodStart),
      };
      row[record.source] = value;
      rows.set(record.periodStart, row);
    }
    return Array.from(rows.values()).sort((a, b) => String(a.period).localeCompare(String(b.period)));
  }, [activeChartSources, metricField, sourceFilteredRecords]);

  const hasPredecessorPoints = useMemo(
    () => sourceFilteredRecords.some((r) => r.isHistoricalPredecessor),
    [sourceFilteredRecords],
  );

  const boundaryMarkerPeriod = useMemo(() => {
    if (!boundaryChange?.effectiveOn || !hasPredecessorPoints) return null;
    const match = chartData.find((item) => String(item.period) >= boundaryChange.effectiveOn);
    return match ? String(match.period) : null;
  }, [boundaryChange, chartData, hasPredecessorPoints]);

  function handleAskAi() {
    if (!selectedAdminUnit) return;
    setLeftPanelOpen(true);
    setLeftTab("ai");
    setAiPendingPrompt(
      `Phân tích xu hướng dân số, số hộ, thu nhập bình quân qua các năm và đánh giá tiềm năng thị trường tại ${selectedAdminUnit.name}`,
    );
  }

  return (
    <div className={flush ? "gis-detail-domain" : "gis-module-content"}>
      {!configured ? (
        <div className="gis-empty">
          <DemographicsIcon size={20} />
          <p>Dịch vụ dữ liệu hiện chưa kết nối.</p>
        </div>
      ) : !userId ? (
        <div className="gis-empty">
          <DemographicsIcon size={20} />
          <p>Đăng nhập để xem chuỗi số liệu nhân khẩu học theo địa bàn và kỳ.</p>
        </div>
      ) : !selectedAdminUnit ? (
        <div className="gis-empty">
          <DemographicsIcon size={20} />
          <p>Chọn Hà Nội hoặc một phường, xã trên bản đồ để xem dân số, số hộ và thu nhập.</p>
        </div>
      ) : bundleQuery.isPending ? (
        <div role="status" aria-label="Đang tải dữ liệu dân số và thu nhập" className="gis-skeleton-stack">
          <div className="gis-skeleton gis-skeleton-row" />
          <div className="gis-skeleton gis-skeleton-row" />
        </div>
      ) : bundleQuery.isError ? (
        <div role="alert" className="gis-layer-alert">
          <span>Không thể tải số liệu nhân khẩu học.</span>
          <button type="button" className="gis-text-button" onClick={() => void bundleQuery.refetch()}>
            Thử lại
          </button>
        </div>
      ) : records.length === 0 ? (
        <div className="gis-empty">
          <DemographicsIcon size={20} />
          <p>Chưa có bản ghi dân số và thu nhập cho phiên bản địa bàn này.</p>
        </div>
      ) : (
        <>
          {!flush && !hideAiCta && (
            <div className="gis-quick-actions" style={{ marginBottom: 8 }}>
              <button type="button" className="gis-neutral-button" onClick={handleAskAi}>
                <WebgisAiIcon size={14} /> Phân tích xu hướng với WebGIS AI
              </button>
            </div>
          )}

          <div className="gis-field-row">
            <label>
              <span>Kỳ quan sát</span>
              <span className="gis-field">
                <select
                  aria-label="Kỳ quan sát"
                  value={period ?? ""}
                  onChange={(event) => setFilter({ periodStart: event.target.value || null })}
                >
                  {periods.map((item) => (
                    <option key={item} value={item}>
                      Kỳ {formatAxisPeriod(item)} ({formatViDate(item)})
                    </option>
                  ))}
                </select>
              </span>
            </label>

            <label>
              <span>Nguồn số liệu</span>
              <span className="gis-field">
                <select
                  aria-label="Nguồn số liệu"
                  value={source ?? ""}
                  onChange={(event) => setFilter({ source: event.target.value || null })}
                >
                  <option value="">Tất cả nguồn ({sources.length})</option>
                  {sources.map((value) => (
                    <option key={value} value={value} title={value}>
                      {shortDemographicSourceLabel(value)}
                    </option>
                  ))}
                </select>
              </span>
            </label>
          </div>

          {boundaryChange && (
            <div className="gis-lineage-note">
              <LineageIcon size={14} style={{ flexShrink: 0, marginTop: 2 }} />
              <span>
                {boundaryChange.isOneToOne ? (
                  <>
                    Mốc <strong>{formatViDate(boundaryChange.effectiveOn)}</strong>: sắp xếp đơn vị hành chính nội bộ
                    (giữ nguyên phạm vi cấp tỉnh từ <em>{boundaryChange.predecessorName ?? "phiên bản trước"}</em>),
                    chuỗi lịch sử trước {formatViDate(boundaryChange.effectiveOn)} được nối liên tục để đối chiếu.
                  </>
                ) : boundaryChange.predecessorCount > 1 ? (
                  <>
                    Mốc <strong>{formatViDate(boundaryChange.effectiveOn)}</strong>: địa bàn được hợp nhất từ{" "}
                    <strong>{boundaryChange.predecessorCount}</strong> đơn vị tiền thân; không tự động gộp chuỗi lịch sử
                    trước sáp nhập.
                  </>
                ) : (
                  <>
                    Mốc biến động địa giới: <strong>{formatViDate(boundaryChange.effectiveOn)}</strong>.
                  </>
                )}
              </span>
            </div>
          )}

          {activeRecord && (
            <dl className="gis-attributes">
              <div>
                <dt>Kỳ đang chọn</dt>
                <dd>
                  {formatViDate(activeRecord.periodStart)} → {formatViDate(activeRecord.periodEnd)}
                  {activeRecord.isHistoricalPredecessor && (
                    <small style={{ display: "block" }}>
                      Phiên bản địa giới trước {boundaryChange?.effectiveOn ? formatViDate(boundaryChange.effectiveOn) : "01/07/2025"}
                    </small>
                  )}
                </dd>
              </div>
              <div>
                <dt>Dân số</dt>
                <dd>
                  {formatValue(populationRecord?.population ?? null, "người")}
                  {populationRecord && (
                    <small style={{ display: "block" }} title={populationRecord.source}>
                      {populationRecord.periodStart !== period
                        ? `Kỳ gần nhất: ${formatAxisPeriod(populationRecord.periodStart)} · `
                        : ""}
                      {shortDemographicSourceLabel(populationRecord.source)}
                    </small>
                  )}
                </dd>
              </div>
              <div>
                <dt>Số hộ</dt>
                <dd>
                  {formatValue(householdsRecord?.households ?? null, "hộ")}
                  {householdsRecord && (
                    <small style={{ display: "block" }} title={householdsRecord.source}>
                      {householdsRecord.periodStart !== period
                        ? `Kỳ gần nhất: ${formatAxisPeriod(householdsRecord.periodStart)} · `
                        : ""}
                      {shortDemographicSourceLabel(householdsRecord.source)}
                    </small>
                  )}
                </dd>
              </div>
              <div>
                <dt>Thu nhập BQ</dt>
                <dd>
                  {formatValue(incomeRecord?.incomePerCapitaMonthlyVnd ?? null, "VND/người/tháng")}
                  {incomeRecord && (
                    <small style={{ display: "block" }} title={incomeRecord.source}>
                      {incomeRecord.periodStart !== period
                        ? `Kỳ gần nhất: ${formatAxisPeriod(incomeRecord.periodStart)} · `
                        : ""}
                      {shortDemographicSourceLabel(incomeRecord.source)}
                    </small>
                  )}
                </dd>
              </div>
            </dl>
          )}

          <div className="gis-chart-card gis-demographics-chart-card">
            <div className="gis-chart-header">
              <h3>Xu hướng theo thời kỳ</h3>
              <label className="gis-inline-metric-select">
                <span className="sr-only">Chỉ tiêu biểu đồ</span>
                <select
                  aria-label="Chỉ tiêu biểu đồ"
                  value={metric}
                  onChange={(event) => setFilter({ metric: event.target.value as Metric })}
                >
                  {Object.entries(metrics).map(([key, item]) => (
                    <option key={key} value={key}>
                      {item.label}
                    </option>
                  ))}
                </select>
              </label>
            </div>

            {activeChartSources.length === 0 ? (
              <div className="gis-layer-alert" role="status">
                <span>Nguồn đang lọc không công bố chỉ tiêu {metrics[metric].label.toLowerCase()}.</span>
                {source && (
                  <button type="button" className="gis-text-button" onClick={() => setFilter({ source: null })}>
                    Xem tất cả nguồn
                  </button>
                )}
              </div>
            ) : (
              <div
                role="img"
                aria-label={`Biểu đồ ${metrics[metric].label} theo kỳ`}
                style={{ width: "100%", height: 236, minWidth: 0 }}
              >
                {chartData.length > 0 && (
                  <ResponsiveContainer width="100%" height="100%" minWidth={0} initialDimension={{ width: 280, height: 236 }}>
                    <LineChart data={chartData} margin={{ top: 8, right: 10, bottom: 4, left: 0 }}>
                      <CartesianGrid strokeDasharray="3 3" strokeOpacity={0.45} />
                      <XAxis dataKey="period" tick={{ fontSize: 11 }} tickFormatter={formatAxisPeriod} />
                      <YAxis
                        width={60}
                        tick={{ fontSize: 11 }}
                        tickFormatter={(value: number) => formatCompactAxisNumber(value)}
                        domain={["auto", "auto"]}
                      />
                      <Tooltip
                        formatter={(value, name) => [
                          `${numberFmt.format(Number(value))} ${metrics[metric].unit}`,
                          shortDemographicSourceLabel(String(name)),
                        ]}
                        labelFormatter={(label) => `Kỳ bắt đầu: ${formatViDate(String(label))}`}
                      />
                      <Legend
                        wrapperStyle={{ fontSize: 11 }}
                        formatter={(value) => shortDemographicSourceLabel(String(value))}
                      />
                      {boundaryMarkerPeriod && (
                        <ReferenceLine
                          x={boundaryMarkerPeriod}
                          stroke="#b56b22"
                          strokeDasharray="4 4"
                          label={{ value: "Mốc 07/2025", position: "insideTopRight", fontSize: 10, fill: "#b56b22" }}
                        />
                      )}
                      {activeChartSources.map((item, index) => (
                        <Line
                          key={item}
                          type="monotone"
                          dataKey={item}
                          name={item}
                          stroke={SERIES_COLORS[index % SERIES_COLORS.length]}
                          strokeWidth={2}
                          connectNulls={false}
                          dot={{ r: 3.5 }}
                          activeDot={{ r: 5.5 }}
                        />
                      ))}
                    </LineChart>
                  </ResponsiveContainer>
                )}
              </div>
            )}

            <p className="gis-small-note" style={{ marginTop: 8 }}>
              Đơn vị: <strong>{metrics[metric].unit}</strong>. Mỗi nguồn và phiên bản địa giới được tách bạch rõ; khoảng
              đứt trên biểu đồ thể hiện kỳ chưa có số liệu từ nguồn đó.
            </p>
          </div>
        </>
      )}
    </div>
  );
}
