"use client";

import { useQuery } from "@tanstack/react-query";
import { DemographicsIcon } from "@/components/icons";
import { selectedAdminUnitFromFeature } from "@/features/admin-units/repository";
import type { FeatureDetailProps } from "@/features/map/types/workspace-contracts";
import { useFilterStore } from "@/stores/filter-store";
import { listDemographicsForUnit } from "./repository";

const number = new Intl.NumberFormat("vi-VN");

function formatMetric(value: unknown, unit: string): string {
  if (typeof value === "number" && Number.isFinite(value)) {
    return `${number.format(value)} ${unit}`;
  }
  return "Chưa có số liệu";
}

export function DemographicsDetail({
  selection,
  selectedAdminUnit,
  onSelectAdminUnit,
  onNavigateTab,
  userId,
}: FeatureDetailProps) {
  const props = selection.feature.properties ?? {};
  const filter = useFilterStore((state) => state.demographics);
  const unitId = typeof props.adminUnitId === "string" ? props.adminUnitId : null;
  const recordsQuery = useQuery({
    queryKey: ["demographics-map-detail", userId, unitId],
    queryFn: ({ signal }) => listDemographicsForUnit(unitId!, signal),
    enabled: Boolean(userId && unitId),
  });
  const periodStart = filter.periodStart ?? (typeof props.periodStart === "string" ? props.periodStart : null);
  const records = (recordsQuery.data ?? []).filter(
    (record) => record.periodStart === periodStart && (!filter.source || record.source === filter.source),
  );
  const population = records.find((record) => record.population !== null);
  const households = records.find((record) => record.households !== null);
  const income = records.find((record) => record.incomePerCapitaMonthlyVnd !== null);

  function metric(value: number | null | undefined, fallback: unknown, unit: string) {
    return value !== undefined ? formatMetric(value, unit) : formatMetric(fallback, unit);
  }

  function openTimeSeries() {
    const parsedUnit = selectedAdminUnitFromFeature(selection.feature);
    if (parsedUnit && selectedAdminUnit?.id !== parsedUnit.id) {
      onSelectAdminUnit(parsedUnit);
    }
    onNavigateTab("demographics");
  }

  return (
    <div className="gis-detail-domain">
      <div className="gis-quick-actions">
        <button type="button" className="gis-primary-button" onClick={openTimeSeries}>
          <DemographicsIcon size={14} /> Mở chuỗi thời gian dân số
        </button>
      </div>

      <dl className="gis-attributes">
        <div>
          <dt>Dân số</dt>
          <dd>{metric(population?.population, props.population, "người")}{population && <small style={{ display: "block" }}>Nguồn: {population.source} · Kỳ: {population.periodStart} – {population.periodEnd}</small>}</dd>
        </div>
        <div>
          <dt>Số hộ</dt>
          <dd>{metric(households?.households, props.households, "hộ")}{households && <small style={{ display: "block" }}>Nguồn: {households.source} · Kỳ: {households.periodStart} – {households.periodEnd}</small>}</dd>
        </div>
        <div>
          <dt>Thu nhập bình quân</dt>
          <dd>{metric(income?.incomePerCapitaMonthlyVnd, props.incomePerCapitaMonthlyVnd, "VND/người/tháng")}{income && <small style={{ display: "block" }}>Nguồn: {income.source} · Kỳ: {income.periodStart} – {income.periodEnd}</small>}</dd>
        </div>
        <div>
          <dt>Kỳ quan sát</dt>
          <dd>
            {typeof props.periodStart === "string" || typeof props.periodEnd === "string"
              ? `${String(props.periodStart ?? "—")} → ${String(props.periodEnd ?? "—")}`
              : "—"}
          </dd>
        </div>
        <div>
          <dt>Nguồn</dt>
          <dd>{typeof props.source === "string" ? props.source : "—"}</dd>
        </div>
      </dl>
      {recordsQuery.isError && <p role="alert" className="gis-small-note">Không tải thêm được chỉ tiêu theo nguồn. Đang hiển thị dữ liệu của lớp bản đồ.</p>}
      <p className="gis-small-note">Dữ liệu snapshot phục vụ minh họa. Một số chỉ tiêu là số liệu ước tính hoặc tổng hợp, không phải số liệu thống kê chính thức hiện hành.</p>
    </div>
  );
}
