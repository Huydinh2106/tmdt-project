"use client";

import { useQuery } from "@tanstack/react-query";
import Link from "next/link";
import { useEffect, useMemo } from "react";
import { CartesianGrid, Legend, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { AdminBoundaryIcon, DemographicsIcon, EyeIcon, EyeOffIcon, LoginIcon } from "@/components/icons";
import { adminLevelLabel, type FeaturePanelProps } from "@/features/map/types/workspace-contracts";
import { getAdminUnitDetail } from "@/features/admin-units/repository";
import { useFilterStore } from "@/stores/filter-store";
import { defaultLayerSetting, useMapStore } from "@/stores/map-store";
import { listDemographicsForUnit } from "./repository";
import type { DemographicRecord } from "./types";

const number = new Intl.NumberFormat("vi-VN");
const metrics = {
  population: { label: "Dân số", field: "population", unit: "người" },
  households: { label: "Số hộ", field: "households", unit: "hộ" },
  income: { label: "Thu nhập bình quân", field: "incomePerCapitaMonthlyVnd", unit: "VND/người/tháng" },
} as const;
type Metric = keyof typeof metrics;
const emptyRecords: DemographicRecord[] = [];

function chartSourceLabel(source: string): string {
  if (source.includes("Tư liệu kinh tế")) return "Tư liệu KT-XH 2020–2024";
  if (source.includes("Niên giám thống kê 2025")) return "Niên giám 2025";
  if (source.includes("Điều tra dân số và nhà ở giữa kỳ 2024")) return "Điều tra giữa kỳ 2024";
  if (source.startsWith("Địa Chỉ Việt")) return "Địa Chỉ Việt (ước tính)";
  if (source.startsWith("Tổng hợp từ quy mô dân số")) return "Tổng hợp từ xã/phường";
  return source;
}

function formatValue(value: number | null, unit: string): string {
  return value === null ? "Chưa có số liệu" : `${number.format(value)} ${unit}`;
}

export function DemographicsPanel({
  userId,
  configured,
  selectedAdminUnit,
  onNavigateTab,
  embedded = false,
}: FeaturePanelProps & { embedded?: boolean }) {
  const filter = useFilterStore((state) => state.demographics);
  const setFilter = useFilterStore((state) => state.setDemographicsFilter);
  const layerVisible = useMapStore((state) => (state.layerSettings["dan-so"] ?? defaultLayerSetting("dan-so")).visible);
  const setLayerSetting = useMapStore((state) => state.setLayerSetting);
  const unitId = selectedAdminUnit?.id;
  const canQuery = Boolean(userId && configured && unitId);
  const seriesQuery = useQuery({
    queryKey: ["demographics-series", userId, unitId],
    queryFn: ({ signal }) => listDemographicsForUnit(unitId!, signal),
    enabled: canQuery,
  });
  const detailQuery = useQuery({
    queryKey: ["admin-unit-detail", unitId],
    queryFn: ({ signal }) => getAdminUnitDetail(unitId!, signal),
    enabled: canQuery,
  });

  const records = seriesQuery.data ?? emptyRecords;
  const periods = useMemo(() => Array.from(new Set(records.map((record) => record.periodStart))), [records]);
  const sources = useMemo(() => Array.from(new Set(records.map((record) => record.source))), [records]);
  const period = periods.includes(filter.periodStart ?? "") ? filter.periodStart : periods[0] ?? "";
  const source = sources.includes(filter.source ?? "") ? filter.source : null;
  useEffect(() => {
    if (!records.length) return;
    const patch: { periodStart?: string | null; source?: string | null } = {};
    if (!periods.includes(filter.periodStart ?? "")) patch.periodStart = periods[0] ?? null;
    if (filter.source && !sources.includes(filter.source)) patch.source = null;
    if (Object.keys(patch).length) setFilter(patch);
  }, [filter.periodStart, filter.source, periods, records.length, setFilter, sources]);
  const periodRecords = records.filter((record) => record.periodStart === period && (!source || record.source === source));
  const activeRecord = periodRecords[0];
  const populationRecord = periodRecords.find((record) => record.population !== null);
  const householdsRecord = periodRecords.find((record) => record.households !== null);
  const incomeRecord = periodRecords.find((record) => record.incomePerCapitaMonthlyVnd !== null);
  const metric = (filter.metric in metrics ? filter.metric : "population") as Metric;
  const chartData = useMemo(() => {
    const rows = new Map<string, Record<string, string | number | null>>();
    for (const record of records.filter((item) => !source || item.source === source)) {
      const row = rows.get(record.periodStart) ?? { period: record.periodStart };
      row[record.source] = record[metrics[metric].field];
      rows.set(record.periodStart, row);
    }
    return Array.from(rows.values()).sort((a, b) => String(a.period).localeCompare(String(b.period)));
  }, [metric, records, source]);

  return (
    <div className="gis-module-content">
      {!embedded && <div className="gis-chart-scope"><DemographicsIcon size={14} /> Dân số, số hộ và thu nhập theo phiên bản địa bàn</div>}
      {!configured ? (
        <div className="gis-empty">
          <DemographicsIcon size={20} />
          <p>Dịch vụ dữ liệu hiện chưa kết nối.</p>
        </div>
      ) : !userId ? (
        <div className="gis-empty">
          <DemographicsIcon size={20} />
          <p>Đăng nhập để xem chuỗi số liệu nhân khẩu học theo địa bàn và kỳ.</p>
          <Link href="/login" className="gis-neutral-button gis-inline-cta">
            <LoginIcon size={14} /> Đăng nhập
          </Link>
        </div>
      ) : !selectedAdminUnit ? (
        <div className="gis-empty"><AdminBoundaryIcon size={20} /><p>Chọn một tỉnh hoặc xã trên bản đồ hoặc tab Địa bàn để xem dân số, số hộ và thu nhập.</p><button type="button" className="gis-neutral-button gis-inline-cta" onClick={() => onNavigateTab("admin")}>Mở tra cứu địa bàn</button></div>
      ) : (
        <>
          {!embedded ? (
            <section className="gis-selected-card">
              <div className="gis-selected-header">
                <div>
                  <span className="gis-badge">{adminLevelLabel(selectedAdminUnit.level)}</span>
                  <strong>{selectedAdminUnit.name}</strong>
                  <small>Mã {selectedAdminUnit.code}</small>
                </div>
                <button
                  type="button"
                  className="gis-neutral-button gis-compact-button"
                  aria-pressed={layerVisible}
                  onClick={() => setLayerSetting("dan-so", { visible: !layerVisible })}
                >
                  {layerVisible ? <EyeOffIcon size={14} /> : <EyeIcon size={14} />}
                  {layerVisible ? "Ẩn lớp" : "Hiện lớp"}
                </button>
              </div>
            </section>
          ) : (
            <div className="gis-scope-row">
              <span className="gis-small-note">Theo phiên bản địa bàn đang chọn</span>
              <button
                type="button"
                className="gis-neutral-button gis-compact-button"
                aria-pressed={layerVisible}
                onClick={() => setLayerSetting("dan-so", { visible: !layerVisible })}
              >
                {layerVisible ? <EyeOffIcon size={14} /> : <EyeIcon size={14} />}
                {layerVisible ? "Đang bật lớp" : "Hiện trên bản đồ"}
              </button>
            </div>
          )}

          {seriesQuery.isPending ? (
            <div role="status" aria-label="Đang tải dữ liệu dân số và thu nhập" className="gis-skeleton-stack">
              <div className="gis-skeleton gis-skeleton-row" />
              <div className="gis-skeleton gis-skeleton-row" />
            </div>
          ) : seriesQuery.isError ? (
            <div role="alert" className="gis-layer-alert">
              <span>Không thể tải số liệu nhân khẩu học.</span>
              <button type="button" className="gis-text-button" onClick={() => void seriesQuery.refetch()}>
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
              <div className="gis-field-row">
                <label>
                  <span>Kỳ quan sát</span>
                  <span className="gis-field">
                    <select
                      aria-label="Kỳ quan sát"
                      value={period ?? ""}
                      onChange={(event) => setFilter({ periodStart: event.target.value || null })}
                    >
                      {periods.map((period) => (
                        <option key={period} value={period}>
                          {period}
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
                      <option value="">Tất cả nguồn</option>
                      {sources.map((value) => (
                        <option key={value} value={value}>{value}</option>
                      ))}
                    </select>
                  </span>
                </label>
              </div>

                  {activeRecord && <dl className="gis-attributes">
                    <div><dt>Kỳ thống kê</dt><dd>{activeRecord.periodStart} → {activeRecord.periodEnd}</dd></div>
                    <div><dt>Dân số</dt><dd>{formatValue(populationRecord?.population ?? null, "người")}{populationRecord && <small style={{ display: "block" }}>Nguồn: {populationRecord.source} · Kỳ: {populationRecord.periodStart} – {populationRecord.periodEnd}</small>}</dd></div>
                    <div><dt>Số hộ</dt><dd>{formatValue(householdsRecord?.households ?? null, "hộ")}{householdsRecord && <small style={{ display: "block" }}>Nguồn: {householdsRecord.source} · Kỳ: {householdsRecord.periodStart} – {householdsRecord.periodEnd}</small>}</dd></div>
                    <div><dt>Thu nhập bình quân</dt><dd>{formatValue(incomeRecord?.incomePerCapitaMonthlyVnd ?? null, "VND/người/tháng")}{incomeRecord && <small style={{ display: "block" }}>Nguồn: {incomeRecord.source} · Kỳ: {incomeRecord.periodStart} – {incomeRecord.periodEnd}</small>}</dd></div>
                  </dl>}

                  <label className="gis-field-row"><span>Chỉ tiêu biểu đồ</span><span className="gis-field"><select aria-label="Chỉ tiêu biểu đồ" value={metric} onChange={(event) => setFilter({ metric: event.target.value as Metric })}>{Object.entries(metrics).map(([key, item]) => <option key={key} value={key}>{item.label}</option>)}</select></span></label>
                  <div role="img" aria-label={`Biểu đồ ${metrics[metric].label} theo kỳ`} style={{ width: "100%", height: 250, marginTop: 12 }}>
                    {chartData.length > 0 && <ResponsiveContainer width="100%" height="100%"><LineChart data={chartData} margin={{ top: 8, right: 12, bottom: 8, left: 8 }}><CartesianGrid strokeDasharray="3 3" /><XAxis dataKey="period" tick={{ fontSize: 11 }} /><YAxis width={72} tick={{ fontSize: 11 }} tickFormatter={(value: number) => number.format(value)} /><Tooltip formatter={(value, name) => [`${number.format(Number(value))} ${metrics[metric].unit}`, String(name)]} labelFormatter={(label) => `Kỳ ${label}`} /><Legend formatter={(value) => chartSourceLabel(String(value))} />{(source ? [source] : sources).map((item, index) => <Line key={item} type="linear" dataKey={item} name={item} stroke={index === 0 ? "#b56b22" : `hsl(${index * 67 + 195} 48% 43%)`} connectNulls={false} dot={{ r: 3 }} activeDot={{ r: 5 }} />)}</LineChart></ResponsiveContainer>}
                  </div>

                  <section aria-label="Lịch sử địa giới" className="gis-small-note" style={{ marginTop: 14 }}>
                    <strong>Địa giới</strong> · Phiên bản hiệu lực {selectedAdminUnit.validFrom ?? "chưa rõ"}{selectedAdminUnit.validTo ? ` đến ${selectedAdminUnit.validTo}` : " trở đi"}.
                    {detailQuery.isPending ? " Đang tải lịch sử…" : detailQuery.isError ? <> Không tải được lịch sử. <button type="button" className="gis-text-button" onClick={() => void detailQuery.refetch()}>Thử lại</button></> : <>
                      {detailQuery.data?.predecessors.length ? <> Tiền nhiệm: {detailQuery.data.predecessors.map((unit) => `${unit.name} (${unit.effectiveOn}; ${unit.changeType}; ${unit.source})`).join("; ")}.</> : null}
                      {detailQuery.data?.successors.length ? <> Kế nhiệm: {detailQuery.data.successors.map((unit) => `${unit.name} (${unit.effectiveOn}; ${unit.changeType}; ${unit.source})`).join("; ")}.</> : null}
                      {!detailQuery.data?.predecessors.length && !detailQuery.data?.successors.length ? " Chưa có mốc sáp nhập được ghi nhận." : null}
                    </>}
                  </section>
                  <p className="gis-small-note">Dữ liệu snapshot phục vụ minh họa. Một số chỉ tiêu là số liệu ước tính hoặc tổng hợp, không phải số liệu thống kê chính thức hiện hành. Mỗi nguồn và phiên bản địa giới được giữ riêng; khoảng trống biểu đồ thể hiện giá trị chưa có.</p>
            </>
          )}
        </>
      )}
    </div>
  );
}
