"use client";

import type { FeatureDetailProps } from "@/features/map/types/workspace-contracts";
import { defaultH3Metrics } from "./types";

const number = new Intl.NumberFormat("vi-VN");

export function H3Detail({ selection }: FeatureDetailProps) {
  const props = selection.feature.properties ?? {};
  const metricKey = typeof props.metricKey === "string" ? props.metricKey : "poiCount";
  const metricDef = defaultH3Metrics.find(({ key }) => key === metricKey);
  const metricValue = typeof props.metricValue === "number" && Number.isFinite(props.metricValue) ? props.metricValue : null;

  return (
    <div className="gis-detail-domain">
      <dl className="gis-attributes">
        <div>
          <dt>Mã ô H3</dt>
          <dd>
            <code>{typeof props.h3Index === "string" ? props.h3Index : "—"}</code>
          </dd>
        </div>
        <div>
          <dt>{metricDef?.label ?? metricKey}</dt>
          <dd>
            {metricValue !== null
              ? `${number.format(metricValue)}${metricDef?.unit ? ` ${metricDef.unit}` : ""}`
              : "Chưa có dữ liệu"}
          </dd>
        </div>
        <div>
          <dt>Độ phân giải</dt>
          <dd>{typeof props.resolution === "number" ? `Cấp ${props.resolution}` : "—"}</dd>
        </div>
        <div>
          <dt>Kỳ dữ liệu</dt>
          <dd>{typeof props.periodStart === "string" ? props.periodStart : "—"}</dd>
        </div>
        <div>
          <dt>Nguồn</dt>
          <dd>{typeof props.source === "string" ? props.source : "—"}</dd>
        </div>
      </dl>
    </div>
  );
}
