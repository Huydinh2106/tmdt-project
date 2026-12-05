"use client";

import { DemographicsIcon } from "@/components/icons";
import { selectedAdminUnitFromFeature } from "@/features/admin-units/repository";
import type { FeatureDetailProps } from "@/features/map/types/workspace-contracts";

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
}: FeatureDetailProps) {
  const props = selection.feature.properties ?? {};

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
          <dd>{formatMetric(props.population, "người")}</dd>
        </div>
        <div>
          <dt>Số hộ</dt>
          <dd>{formatMetric(props.households, "hộ")}</dd>
        </div>
        <div>
          <dt>Thu nhập bình quân</dt>
          <dd>{formatMetric(props.incomePerCapitaMonthlyVnd, "VND/người/tháng")}</dd>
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
    </div>
  );
}
