"use client";

import { AlertIcon } from "@/components/icons";
import { selectedAdminUnitFromFeature } from "@/features/admin-units/repository";
import {
  formatViDate,
  isUnitValidOnDate,
  type FeatureDetailProps,
} from "@/features/map/types/workspace-contracts";
import { useMapStore } from "@/stores/map-store";
import { DemographicsPanel } from "./demographics-panel";

export function DemographicsDetail({
  selection,
  userId,
  configured,
  selectedAdminUnit,
  referenceDate,
}: FeatureDetailProps) {
  const setReferenceDate = useMapStore((state) => state.setReferenceDate);

  const fromFeature = selectedAdminUnitFromFeature(selection.feature);
  const targetUnit =
    fromFeature && selectedAdminUnit && selectedAdminUnit.id === fromFeature.id
      ? selectedAdminUnit
      : fromFeature ?? selectedAdminUnit;

  const validOnReferenceDate = targetUnit
    ? isUnitValidOnDate(targetUnit.validFrom, targetUnit.validTo, referenceDate)
    : true;

  return (
    <div className="gis-detail-domain">
      {targetUnit && !validOnReferenceDate && (
        <div className="gis-layer-alert" role="status">
          <span>
            <AlertIcon size={14} style={{ display: "inline", marginRight: 4, verticalAlign: "-2px" }} />
            Không có hiệu lực vào ngày <strong>{formatViDate(referenceDate)}</strong>.
          </span>
          {targetUnit.validFrom && (
            <button
              type="button"
              className="gis-text-button"
              onClick={() => setReferenceDate(targetUnit.validFrom!)}
            >
              Chuyển ngày
            </button>
          )}
        </div>
      )}

      <DemographicsPanel
        userId={userId}
        configured={configured}
        selectedAdminUnit={targetUnit}
        flush
        hideAiCta
      />
    </div>
  );
}
