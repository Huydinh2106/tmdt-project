"use client";

import type { FeatureDetailProps } from "@/features/map/types/workspace-contracts";

function safeText(value: unknown): string {
  if (typeof value === "string") return value;
  if (typeof value === "number" || typeof value === "boolean") return String(value);
  if (value && typeof value === "object") return JSON.stringify(value);
  return "—";
}

export function CustomLayerDetail({ selection }: FeatureDetailProps) {
  const entries = Object.entries(selection.feature.properties ?? {}).filter(
    ([key, value]) => key !== "name" && key !== "_layerId" && value !== null && value !== "",
  );

  if (entries.length === 0) {
    return <p className="gis-small-note">Đối tượng trong lớp cá nhân này không có thuộc tính bổ sung.</p>;
  }

  return (
    <div className="gis-detail-domain">
      <dl className="gis-attributes">
        {entries.map(([key, value]) => (
          <div key={key}>
            <dt>{key}</dt>
            <dd>{safeText(value)}</dd>
          </div>
        ))}
      </dl>
    </div>
  );
}
