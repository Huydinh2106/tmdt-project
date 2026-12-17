"use client";

import { formatViDate, type FeatureDetailProps } from "@/features/map/types/workspace-contracts";
import { ContextualAiCta } from "@/components/workspace-panel/panel-primitives";
import { defaultH3Metrics, formatH3ResolutionLabel, formatH3SourceLabel, h3Sectors } from "./types";

const number = new Intl.NumberFormat("vi-VN");

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value && typeof value === "object" && !Array.isArray(value));
}

function asFiniteNumber(value: unknown): number | null {
  if (typeof value === "number" && Number.isFinite(value)) return value;
  if (typeof value === "string" && value.trim() && Number.isFinite(Number(value))) return Number(value);
  return null;
}

export function H3Detail({ selection, onNavigateTab }: FeatureDetailProps) {
  const props = selection.feature.properties ?? {};
  const metricKey = typeof props.metricKey === "string" && props.metricKey ? props.metricKey : "poiCount";
  const metricDef = defaultH3Metrics.find(({ key }) => key === metricKey) ?? defaultH3Metrics[0];
  const metricValue = asFiniteNumber(props.metricValue);

  const metricsObj = isRecord(props.metrics) ? props.metrics : null;
  const sectorsObj = metricsObj && isRecord(metricsObj.sectors) ? metricsObj.sectors : null;
  const popEst = metricsObj ? asFiniteNumber(metricsObj.populationEst) : null;
  const incomeEst = metricsObj ? asFiniteNumber(metricsObj.incomeEst) : null;

  const potential = metricKey.startsWith("potential.");
  const sector = metricKey.split(".")[1];
  const competitors = sectorsObj && sector
    ? asFiniteNumber(sectorsObj[sector]) ??
      (!(sector in sectorsObj) && asFiniteNumber(metricsObj?.poiCount) !== null ? 0 : null)
    : null;
  const sectorEntries = sectorsObj
    ? h3Sectors.map((row) => ({
        ...row,
        count: asFiniteNumber(sectorsObj[row.key]) ?? 0,
      })).filter((row) => row.count > 0)
    : [];

  let valueLabel = metricDef?.missingLabel ?? "Chưa có dữ liệu";
  if (potential && competitors === 0) {
    valueLabel = "Chưa tính được tỷ lệ vì ô này có 0 điểm cùng ngành.";
  } else if (metricValue === 0 && metricDef) {
    valueLabel = metricDef.zeroLabel;
  } else if (metricValue !== null) {
    valueLabel = [number.format(metricValue), metricDef?.unit].filter(Boolean).join(" ");
  }

  return (
    <div className="gis-detail-domain">
      <dl className="gis-attributes">
        <div>
          <dt>{metricDef?.label ?? metricKey}</dt>
          <dd>
            <strong>{valueLabel}</strong>
          </dd>
        </div>
        {potential && competitors !== null && (
          <div>
            <dt>Điểm cạnh tranh cùng ngành</dt>
            <dd>{number.format(competitors)} điểm</dd>
          </div>
        )}
        {popEst !== null && metricKey !== "populationEst" && (
          <div>
            <dt>Dân số ước tính</dt>
            <dd>{number.format(popEst)} người</dd>
          </div>
        )}
        {incomeEst !== null && metricKey !== "incomeEst" && (
          <div>
            <dt>Thu nhập BQ ước tính</dt>
            <dd>{number.format(incomeEst)} VND/tháng</dd>
          </div>
        )}
        <div>
          <dt>Quy mô ô</dt>
          <dd>{typeof props.resolution === "number" ? formatH3ResolutionLabel(props.resolution) : "—"}</dd>
        </div>
        <div>
          <dt>Kỳ dữ liệu</dt>
          <dd>{typeof props.periodStart === "string" ? formatViDate(props.periodStart) : "—"}</dd>
        </div>
        <div>
          <dt>Bộ dữ liệu</dt>
          <dd>{typeof props.source === "string" ? formatH3SourceLabel(props.source) : "—"}</dd>
        </div>
        <div>
          <dt>Mã định danh H3</dt>
          <dd>
            <code>{typeof props.h3Index === "string" ? props.h3Index : "—"}</code>
          </dd>
        </div>
      </dl>

      {sectorEntries.length > 0 && (
        <dl className="gis-attributes" aria-label="Cơ cấu ngành trong ô H3">
          {sectorEntries.map((item) => (
            <div key={item.key}>
              <dt>{item.label}</dt>
              <dd>{number.format(item.count)} điểm</dd>
            </div>
          ))}
        </dl>
      )}

      {metricDef && <p className="gis-small-note">{metricDef.scopeDescription}</p>}
      {potential && (
        <ContextualAiCta
          label="Hỏi WebGIS AI về tiềm năng ô này"
          onNavigateTab={onNavigateTab}
          prompt={`Phân tích ${metricDef.label} ở ô ${props.h3Index}, cấp ${props.resolution}, kỳ ${props.periodStart}, nguồn ${props.source}. Dân số ước tính: ${popEst ?? "chưa rõ"}, số điểm cạnh tranh: ${competitors ?? "chưa rõ"}. Kết quả: ${valueLabel}. Nêu các hạn chế cần kiểm chứng.`}
        />
      )}
    </div>
  );
}
