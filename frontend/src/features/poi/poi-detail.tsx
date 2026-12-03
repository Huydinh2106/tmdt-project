"use client";

import type { FeatureDetailProps } from "@/features/map/types/workspace-contracts";

export function PoiDetail({ selection }: FeatureDetailProps) {
  const props = selection.feature.properties ?? {};

  return (
    <div className="gis-detail-domain">
      <dl className="gis-attributes">
        <div>
          <dt>Nhóm POI</dt>
          <dd>{typeof props.category === "string" ? props.category : "—"}</dd>
        </div>
        <div>
          <dt>Địa bàn</dt>
          <dd>{typeof props.adminUnitName === "string" ? props.adminUnitName : "Chưa gắn địa bàn"}</dd>
        </div>
        <div>
          <dt>Nguồn</dt>
          <dd>{typeof props.source === "string" ? props.source : "—"}</dd>
        </div>
        {typeof props.externalId === "string" && (
          <div>
            <dt>Mã nguồn ngoài</dt>
            <dd>
              <code>{props.externalId}</code>
            </dd>
          </div>
        )}
      </dl>
    </div>
  );
}
