"use client";

import { formatViDate, type FeatureDetailProps } from "@/features/map/types/workspace-contracts";
import { defaultH3Metrics, formatH3ResolutionLabel, formatH3SourceLabel } from "./types";

const number = new Intl.NumberFormat("vi-VN");

export function H3Detail({ selection }: FeatureDetailProps) {
  const props = selection.feature.properties ?? {};
  const metricKey = typeof props.metricKey === "string" && props.metricKey ? props.metricKey : "poiCount";
  const metricDef = defaultH3Metrics.find(({ key }) => key === metricKey) ?? defaultH3Metrics[0];
  const metricValue =
    typeof props.metricValue === "number" && Number.isFinite(props.metricValue) ? props.metricValue : null;

  let valueLabel = metricDef?.missingLabel ?? "Chưa có dữ liệu";
  if (metricValue === 0 && metricDef) {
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
      {metricDef && <p className="gis-small-note">{metricDef.scopeDescription}</p>}
    </div>
  );
}
